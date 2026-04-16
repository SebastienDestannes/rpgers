// src/lib/business/urgent.ts
// Gestion des alertes urgence (place libérée, table urgente).

import prisma from '@/lib/db/prisma'
import { overlaps } from './registrations'

/**
 * Déclenche une alerte urgence sur une table.
 * Notifie en priorité les joueurs en waiting, puis les joueurs sans table sur ce créneau.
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

  // Priorité 1 : joueurs en waiting sur cette table
  const waitings = await prisma.registration.findMany({
    where: { tableId, statut: 'waiting' },
    select: { userId: true },
  })

  // Priorité 2 : joueurs sans inscription qui chevauchent ce créneau
  // (ils n'ont aucune inscription confirmed ou waiting sur ce créneau)
  const tousUsers = await prisma.user.findMany({
    where: { isBanned: false, isAdmin: false },
    select: {
      id: true,
      registrations: {
        where: { statut: { in: ['confirmed', 'waiting'] } },
        include: { table: { select: { startDatetime: true, endDatetime: true } } },
      },
    },
  })

  const usersLibres = tousUsers.filter((u) => {
    if (inscritsIds.has(u.id)) return false
    const dejaPrioritaire = waitings.some((w) => w.userId === u.id)
    if (dejaPrioritaire) return false
    // Vérifie qu'il n'a pas d'inscription chevauchante
    return !u.registrations.some((r) =>
      overlaps(table.startDatetime, table.endDatetime, r.table.startDatetime, r.table.endDatetime)
    )
  })

  // Crée les UrgentResponse pour notifier
  const toNotify = [
    ...waitings.map((w) => w.userId),
    ...usersLibres.map((u) => u.id),
  ]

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

  if (reponse === 'yes') {
    // Inscrit directement en confirmed (bypass des règles habituelles)
    const existing = await prisma.registration.findUnique({
      where: { userId_tableId: { userId, tableId: urgentResp.tableId } },
    })

    if (existing && existing.statut === 'waiting') {
      await prisma.registration.update({
        where: { id: existing.id },
        data: { statut: 'confirmed' },
      })
    } else if (!existing) {
      await prisma.registration.create({
        data: { userId, tableId: urgentResp.tableId, statut: 'confirmed' },
      })
    }
  }

  return { success: true }
}
