// src/lib/business/salles.ts
// Attribution automatique de salle avec préférence de continuité pour un même MJ.

import prisma from '@/lib/db/prisma'
import { overlaps } from './registrations'

/**
 * Vérifie si une salle est disponible sur un créneau.
 * Tient compte des plages bloquées et des tables déjà assignées.
 */
export async function isSalleDisponible(
  salleId: number,
  start: Date,
  end: Date,
  excludeTableId?: number
): Promise<boolean> {
  // Check plages bloquées
  const plages = await prisma.plageBloquee.findMany({ where: { salleId } })
  for (const p of plages) {
    if (overlaps(start, end, p.debut, p.fin)) return false
  }

  // Check tables existantes dans cette salle
  const tables = await prisma.table.findMany({
    where: {
      salleId,
      statut: { not: 'canceled' },
      NOT: { id: excludeTableId },
    },
    select: { startDatetime: true, endDatetime: true },
  })
  for (const t of tables) {
    if (overlaps(start, end, t.startDatetime, t.endDatetime)) return false
  }

  return true
}

/**
 * Attribue automatiquement une salle disponible pour un créneau.
 * Préfère la même salle qu'une table contiguë du même MJ.
 *
 * Retourne l'id de la salle ou null si aucune n'est disponible.
 */
export async function assignerSalleAuto(
  start: Date,
  end: Date,
  ownerId: number,
  maxPlayer: number,
  excludeTableId?: number
): Promise<{ salleId: number | null; reason?: 'no_room_large_enough' | 'all_occupied' }> {
  const sallesAssezGrandes = await prisma.salle.findMany({
    where: { capacite: { gte: maxPlayer } },
    orderBy: { capacite: 'asc' },
  })

  if (sallesAssezGrandes.length === 0) {
    return { salleId: null, reason: 'no_room_large_enough' }
  }

  // 1. Cherche une table contiguë du même MJ pour la continuité de salle
  const tableContigueAvant = await prisma.table.findFirst({
    where: {
      ownerId,
      salleId: { not: null },
      endDatetime: start,
      statut: { not: 'canceled' },
    },
    select: { salleId: true },
  })

  const tableContigueApres = await prisma.table.findFirst({
    where: {
      ownerId,
      salleId: { not: null },
      startDatetime: end,
      statut: { not: 'canceled' },
    },
    select: { salleId: true },
  })

  const sallePreferee =
    tableContigueAvant?.salleId ?? tableContigueApres?.salleId ?? null

  // 2. Essaie la salle préférée si elle est assez grande
  if (sallePreferee) {
    const assezGrande = sallesAssezGrandes.some(s => s.id === sallePreferee)
    if (assezGrande) {
      const dispo = await isSalleDisponible(sallePreferee, start, end, excludeTableId)
      if (dispo) return { salleId: sallePreferee }
    }
  }

  // 3. Cherche la première salle dispo (la plus petite capacité suffisante d'abord)
  for (const salle of sallesAssezGrandes) {
    if (salle.id === sallePreferee) continue
    const dispo = await isSalleDisponible(salle.id, start, end, excludeTableId)
    if (dispo) return { salleId: salle.id }
  }

  return { salleId: null, reason: 'all_occupied' }
}
