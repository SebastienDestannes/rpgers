// src/lib/business/registrations.ts
// Toutes les règles métier liées aux inscriptions.

import prisma from '@/lib/db/prisma'
import { RegistrationStatut } from '@prisma/client'

/**
 * Vérifie si deux créneaux se chevauchent (overlap strict).
 */
export function overlaps(
  aStart: Date, aEnd: Date,
  bStart: Date, bEnd: Date
): boolean {
  return aStart < bEnd && aEnd > bStart
}

export type OverlapCheck = {
  hasConfirmedOverlap: boolean
  waitingOverlaps: Array<{ registrationId: number; tableId: number; tableTitre: string }>
}

/**
 * Vérifie les chevauchements pour un utilisateur sur un créneau donné.
 * Retourne les conflits confirmed (bloquants) et waiting (avertissement).
 */
export async function checkUserOverlaps(
  userId: number,
  startDatetime: Date,
  endDatetime: Date,
  excludeTableId?: number
): Promise<OverlapCheck> {
  // Toutes les inscriptions actives de l'utilisateur
  const registrations = await prisma.registration.findMany({
    where: {
      userId,
      statut: { in: ['confirmed', 'waiting'] },
      table: { NOT: { id: excludeTableId } },
    },
    include: { table: { select: { id: true, titre: true, startDatetime: true, endDatetime: true } } },
  })

  // Tables dont il est owner
  const ownedTables = await prisma.table.findMany({
    where: {
      ownerId: userId,
      statut: { not: 'canceled' },
      NOT: { id: excludeTableId },
    },
    select: { id: true, titre: true, startDatetime: true, endDatetime: true },
  })

  let hasConfirmedOverlap = false
  const waitingOverlaps: OverlapCheck['waitingOverlaps'] = []

  // Check inscriptions
  for (const reg of registrations) {
    if (!overlaps(startDatetime, endDatetime, reg.table.startDatetime, reg.table.endDatetime)) continue
    if (reg.statut === 'confirmed') {
      hasConfirmedOverlap = true
    } else {
      waitingOverlaps.push({
        registrationId: reg.id,
        tableId: reg.table.id,
        tableTitre: reg.table.titre,
      })
    }
  }

  // Check tables en owner (toujours bloquant)
  for (const t of ownedTables) {
    if (overlaps(startDatetime, endDatetime, t.startDatetime, t.endDatetime)) {
      hasConfirmedOverlap = true
    }
  }

  return { hasConfirmedOverlap, waitingOverlaps }
}

/**
 * Détermine le statut d'inscription pour un utilisateur normal (pas admin, pas owner).
 * Retourne null si l'inscription est impossible (pas de place ouverte).
 */
export function resolveRegistrationStatut(
  confirmedCount: number,
  waitingCount: number,
  maxPlayers: number,
  reservedByHost: number,
  adminPlaces: number,
  startDatetime: Date
): RegistrationStatut | null {
  const now = new Date()
  const oneHourBefore = new Date(startDatetime.getTime() - 60 * 60 * 1000)
  const adminSlotsOpen = now >= oneHourBefore

  const availableSlots = adminSlotsOpen
    ? maxPlayers - reservedByHost
    : maxPlayers - reservedByHost - adminPlaces

  if (confirmedCount < availableSlots) return 'confirmed'
  if (waitingCount < 3) return 'waiting'
  return null
}

/**
 * Promeut le premier joueur en waiting vers confirmed si une place se libère.
 */
export async function promoteFirstWaiting(tableId: number) {
  const nextWaiting = await prisma.registration.findFirst({
    where: { tableId, statut: 'waiting' },
    orderBy: { registeredAt: 'asc' },
  })

  if (!nextWaiting) return null

  const updated = await prisma.registration.update({
    where: { id: nextWaiting.id },
    data: { statut: 'confirmed' },
    include: { user: { select: { pseudo: true } } },
  })

  // Recalcule le statut de la table
  await syncTableStatut(tableId)

  return updated
}

/**
 * Recalcule et met à jour le statut d'une table (open/full/urgent).
 */
export async function syncTableStatut(tableId: number) {
  const table = await prisma.table.findUnique({
    where: { id: tableId },
    include: { _count: { select: { registrations: { where: { statut: 'confirmed' } } } } },
  })
  if (!table || table.statut === 'canceled' || table.statut === 'finished') return

  const confirmedCount = table._count.registrations
  let newStatut = table.statut

  if (table.statut !== 'urgent') {
    newStatut = confirmedCount >= table.maxPlayers ? 'full' : 'open'
  }

  await prisma.table.update({ where: { id: tableId }, data: { statut: newStatut } })
}
