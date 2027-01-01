// src/lib/business/urgent.ts
// Gestion des alertes urgence (place libérée, table urgente).

import prisma from '@/lib/db/prisma'
import { checkUserOverlaps, overlaps, syncTableStatut } from './registrations'

/**
 * Déclenche une alerte urgence sur une table.
 * Notifie les joueurs sans table sur ce créneau.
 */
export async function declencherUrgence(tableId: number) {
  const table = await prisma.table.findUnique({
    where: { id: tableId },
    include: {
      registrations: {
        where: { statut: 'confirmed' },
        select: { userId: true },
      },
    },
  })
  if (!table) throw new Error('Table introuvable')

  // Passe la table en urgent
  await prisma.table.update({
    where: { id: tableId },
    data: { statut: 'urgent' },
  })

  // Ajoute le label système "Urgent" si pas déjà là
  const labelUrgent = await prisma.label.findFirst({ where: { nom: 'Urgent', isSystem: true } })
  if (labelUrgent) {
    await prisma.tableLabel.upsert({
      where: { tableId_labelId: { tableId, labelId: labelUrgent.id } },
      update: {},
      create: { tableId, labelId: labelUrgent.id },
    })
  }

  // Liste des users déjà inscrits (pour ne pas les re-notifier)
  const inscritsIds = new Set(table.registrations.map((r) => r.userId))

  // Joueurs sans inscription qui chevauchent ce créneau
  // (ils n'ont aucune inscription confirmed)
  const tousUsers = await prisma.user.findMany({
    where: { isBanned: false, isAdmin: false },
    select: {
      id: true,
      registrations: {
        where: { statut: 'confirmed' },
        include: { table: { select: { startDatetime: true, endDatetime: true } } },
      },
    },
  })

  const usersLibres = tousUsers.filter((u) => {
    if (inscritsIds.has(u.id)) return false
    // Vérifie qu'il n'a pas d'inscription chevauchante
    return !u.registrations.some((r) =>
      overlaps(table.startDatetime, table.endDatetime, r.table.startDatetime, r.table.endDatetime)
    )
  })

  // Crée les UrgentResponse pour notifier
  const toNotify = usersLibres.map((u) => u.id)

  await prisma.urgentResponse.createMany({
    data: toNotify.map((userId) => ({ tableId, userId })),
    skipDuplicates: true,
  })

  return { notified: toNotify.length }
}

/**
 * Récupère les alertes urgence en attente pour un utilisateur (pour la bannière).
 */
export async function getUrgentPendingForUser(userId: number) {
  return prisma.urgentResponse.findMany({
    where: { userId, reponse: 'pending' },
    include: {
      table: {
        select: {
          id: true,
          titre: true,
          systemeJeu: true,
          startDatetime: true,
          endDatetime: true,
          salle: { select: { nom: true } },
        },
      },
    },
    orderBy: { notifiedAt: 'asc' },
  })
}

/**
 * Réponse d'un joueur à une alerte urgence.
 * La place libérée est revérifiée : une tablée repartie complète refuse la réponse,
 * et un créneau déjà occupé par le joueur la refuse aussi.
 */
export async function respondToUrgent(
  urgentResponseId: number,
  userId: number,
  reponse: 'yes' | 'no'
) {
  const urgentResp = await prisma.urgentResponse.findFirst({
    where: { id: urgentResponseId, userId, reponse: 'pending' },
    include: { table: true },
  })
  if (!urgentResp) throw new Error('Alerte introuvable ou déjà répondue')

  await prisma.urgentResponse.update({
    where: { id: urgentResponseId },
    data: { reponse, respondedAt: new Date() },
  })

  if (reponse === 'no') return { success: true, registered: false }

  const table = await prisma.table.findUnique({
    where: { id: urgentResp.tableId },
    select: { maxPlayers: true, startDatetime: true, endDatetime: true, statut: true },
  })
  if (!table || table.statut === 'canceled' || table.statut === 'finished') {
    return { success: true, registered: false }
  }

  const existing = await prisma.registration.findUnique({
    where: { userId_tableId: { userId, tableId: urgentResp.tableId } },
  })
  if (existing && existing.statut !== 'canceled') {
    return { success: true, registered: false }
  }

  const conflit = await checkUserOverlaps(
    userId,
    table.startDatetime,
    table.endDatetime,
    urgentResp.tableId
  )
  if (conflit) return { success: true, registered: false, conflict: conflit.titre }

  // Le compte et l'écriture ne partagent pas de transaction : la place peut être
  // reprise entre les deux. Le contrôle reste un garde-fou, pas une réservation.
  const confirmedCount = await prisma.registration.count({
    where: { tableId: urgentResp.tableId, statut: 'confirmed' },
  })
  if (confirmedCount >= table.maxPlayers) return { success: true, registered: false }

  await prisma.registration.upsert({
    where: { userId_tableId: { userId, tableId: urgentResp.tableId } },
    update: { statut: 'confirmed' },
    create: { userId, tableId: urgentResp.tableId, statut: 'confirmed' },
  })
  await syncTableStatut(urgentResp.tableId)

  return { success: true, registered: true }
}
