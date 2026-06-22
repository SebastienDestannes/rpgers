// src/lib/business/registrations.ts
// Toutes les règles métier liées aux inscriptions.

import prisma from '@/lib/db/prisma'
import { RegistrationStatut } from '@prisma/client'

type ConflictingTable = {
  id: number
  titre: string
  startDatetime: Date,
  endDatetime: Date,
  playerOrOwner: string, // player = 0, owner = 1
}

/**
 * Vérifie si deux créneaux se chevauchent (overlap strict).
 */
export function overlaps(
  aStart: Date, aEnd: Date,
  bStart: Date, bEnd: Date
): boolean {
  return aStart < bEnd && aEnd > bStart
}

/**
 * Vérifie les chevauchements pour un utilisateur sur un créneau donné.
 * Retourne les conflits.
 */
export async function checkUserOverlaps(
  userId: number,
  startDatetime: Date,
  endDatetime: Date,
  excludeTableId?: number
): Promise<ConflictingTable | null> {
  // Toutes les inscriptions actives de l'utilisateur
  const registrations = await prisma.registration.findMany({
    where: {
      userId,
      statut: 'confirmed',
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

  // Pas d'inscriptions ni de tables en owner → pas de conflit possible
  if (registrations.length === 0 && ownedTables.length === 0) return null

  // Check inscriptions
  for (const reg of registrations) {
    if (overlaps(startDatetime, endDatetime, reg.table.startDatetime, reg.table.endDatetime)) {
      return { id: reg.table.id, titre: reg.table.titre, startDatetime: reg.table.startDatetime, endDatetime: reg.table.endDatetime, playerOrOwner: "player"}
    }
  }

  // Check tables en owner (toujours bloquant)
  for (const t of ownedTables) {
    if (overlaps(startDatetime, endDatetime, t.startDatetime, t.endDatetime)) {
      return { id: t.id, titre: t.titre, startDatetime: t.startDatetime, endDatetime: t.endDatetime, playerOrOwner: "owner"}
    }
  }
  return null;
}

/**
 * Détermine le statut d'inscription pour un utilisateur normal (pas admin, pas owner).
 * Retourne null si l'inscription est impossible (pas de place ouverte).
 */
export function resolveRegistrationStatut(
  confirmedCount: number,
  maxPlayers: number,
  reservedByAdmin: number,
  adminPlaces: number,
  startDatetime: Date
): RegistrationStatut | null {
  const now = new Date()
  const oneHourBefore = new Date(startDatetime.getTime() - 60 * 60 * 1000)
  const adminSlotsOpen = now >= oneHourBefore

  const availableSlots = adminSlotsOpen
    ? maxPlayers - reservedByAdmin
    : maxPlayers - reservedByAdmin - adminPlaces

  if (confirmedCount < availableSlots) return 'confirmed'
  return null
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

/**
 * Recherche toutes les tables d'un user et le désinscrit de toutes ces tables. (sert en cas de bannissement)
 * Il faut gérer les tables où iel est joueureuse et celles ou iel est MJ (owner).
 */
export async function cancelAllRegistrationsForUser(userId: number): Promise<void> {
  // On commence par le désisncrire des tables où iel est joueureuse :
  const registrations = await prisma.registration.findMany({
    where: { userId, statut: 'confirmed', table: { statut: { notIn: ['canceled', 'finished'] } } },
    select: { tableId: true }, // on n'a besoin que de l'id
  })

  const registrationTableIds = registrations.map(r => r.tableId)
  // si il est inscrit a des tables on le cancel
  if (registrationTableIds.length > 0) {
    // On update les inscriptions en canceled
    try {
      await prisma.registration.updateMany({
        where: { userId, statut: 'confirmed' },
        data: { statut: 'canceled' },
      })
    }
    catch {
      throw new Error ("cancelAllRegistrationsForUser - erreur de updateMany des tables ou le joueur ban est user")
    }

    // On synchronise les tablées pour les mettre à jour.
    try {
      for (const tableId of registrationTableIds) {
        await syncTableStatut(tableId)
      }
    } catch {
      throw new Error ("cancelAllRegistrationsForUser - erreur de synchronisation des tables")
    }
  }

  // Maintenant on annule les tables dont il est owner
  const ownedTables = await prisma.table.findMany({
    where: {
      ownerId: userId,
      statut: { not: 'canceled' },
    },
    select: { id: true },
  })
  const ownedTableIds = ownedTables.map(t => t.id)
  // on gere le cas ou il n'etait pas owner ou seulement sur des tablées termineés :
  if (ownedTableIds.length === 0) return

  // si il y a une length > 0 on annule ses tables.
  // on commence par annuler les inscriptions des joueureuses sur les tables concernées.
  try {
    await prisma.registration.updateMany({
      where: { tableId: { in: ownedTableIds }, statut: 'confirmed' },
      data: { statut: 'canceled' },
    })
  } catch {
    throw new Error ("cancelAllRegistrationsForUser - erreur de updateMany des registrations ou le joueur ban est owner")
  }

  // puis on annule ses tables.
  try {
    await prisma.table.updateMany({
      where: { id: { in: ownedTableIds } },
      data: { statut: 'canceled' },
    })
  } catch {
    throw new Error ("cancelAllRegistrationsForUser - erreur de updateMany des tables ou le joueur ban est owner")
  }
}

export async function unregisterFromTable(tableId: number, userId?: number) {
  let res: Response
  try {
    res = await fetch(`/api/tables/${tableId}/register`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userId ? { userId } : {}),
    })
  } catch (e) {
    throw new Error('Erreur réseau.', { cause: e })
  }
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.message || data.error || 'Erreur inconnue')
  }
  return data
}