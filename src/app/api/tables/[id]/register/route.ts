// src/app/api/tables/[id]/register/route.ts
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'
import {
  checkUserOverlaps,
  resolveRegistrationStatut,
  syncTableStatut,
} from '@/lib/business/registrations'
import { RegistrationStatut } from "@prisma/client";

export const dynamic = 'force-dynamic'

// POST — s'inscrire à une table
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const { id } = await params
  const tableId = parseInt(id)

  const body = await req.json().catch(() => ({}))
  const targetPseudo: string | undefined = body.pseudo

  const table = await prisma.table.findUnique({
    where: { id: tableId },
    include: {
      _count: {
        select: {
          registrations: { where: { statut: 'confirmed' } },
        },
      },
    },
  })

  if (!table) return NextResponse.json({ error: 'Table introuvable' }, { status: 404 })
  if (table.statut === 'canceled' || table.statut === 'finished') {
    return NextResponse.json({ error: 'Cette table n\'est plus disponible' }, { status: 400 })
  }

  const isAdmin = session.isAdmin
  const isOwner = table.ownerId === session.userId

  let targetUserId = session.userId

  if (targetPseudo && (isOwner || isAdmin)) {
    const targetUser = await prisma.user.findUnique({ where: { pseudo: targetPseudo } })
    if (!targetUser) return NextResponse.json({ error: 'Joueur introuvable' }, { status: 404 })
    if (targetUser.id === table.ownerId) return NextResponse.json({ error: 'Le Joueur est le MJ' }, { status: 403 })
    if (targetUser.isBanned) return NextResponse.json({ error: 'Ce joueur est banni' }, { status: 403 })
    targetUserId = targetUser.id
  } else {
    if (session.isBanned) return NextResponse.json({ error: 'Compte suspendu' }, { status: 403 })
  }

  const existing = await prisma.registration.findUnique({
    where: { userId_tableId: { userId: targetUserId, tableId } },
  })
  if (existing && existing.statut !== 'canceled') {
    return NextResponse.json({ error: 'Déjà inscrit à cette table' }, { status: 409 })
  }

  const conflictingTable = await checkUserOverlaps(
    targetUserId,
    table.startDatetime,
    table.endDatetime,
    tableId
  )

  if (conflictingTable && !isAdmin) {
    if (conflictingTable.playerOrOwner === 'player')
      return NextResponse.json({ error: `Tu es déjà joueur/joueuse sur "${conflictingTable.titre}" qui est aussi sur ce créneau horaire` }, { status: 409 })
    if (conflictingTable.playerOrOwner === 'owner')
      return NextResponse.json({ error: `Tu es déjà MJ sur "${conflictingTable.titre}" qui est aussi sur ce créneau horaire` }, { status: 409 })
  }

  if (conflictingTable && isAdmin) {
    const forceOverlap = req.headers.get('x-force-overlap') === 'true'
    if (!forceOverlap) {
      if (conflictingTable.playerOrOwner === 'player')
        return NextResponse.json({ overlapWarning: true, message: `Cet utilisateur est PJ sur "${conflictingTable.titre}" qui chevauche ce créneau` }, { status: 409 })
      if (conflictingTable.playerOrOwner === 'owner')
        return NextResponse.json({ overlapWarning: true, message: `Cet utilisateur est MJ sur "${conflictingTable.titre}" qui chevauche ce créneau` }, { status: 409 })
    }
  }

  // ── Cas admin : toujours confirmé, pas de vérification de places ────────────
  if (isAdmin) {
    const registration = existing
      ? await prisma.registration.update({ where: { id: existing.id }, data: { statut: 'confirmed' } })
      : await prisma.registration.create({ data: { userId: targetUserId, tableId, statut: 'confirmed' } })
    await syncTableStatut(tableId)
    return NextResponse.json(registration, { status: 201 })
  }

  // ── Cas owner inscrit un ami : confirmé si de la place ──────────────────────
  if (isOwner && targetPseudo) {
    const confirmedCount = table._count.registrations
    if (confirmedCount >= table.maxPlayers) {
      return NextResponse.json({ error: 'Table complète' }, { status: 409 })
    }
    const registration = existing
      ? await prisma.registration.update({ where: { id: existing.id }, data: { statut: 'confirmed' } })
      : await prisma.registration.create({ data: { userId: targetUserId, tableId, statut: 'confirmed' } })
    await syncTableStatut(tableId)
    return NextResponse.json(registration, { status: 201 })
  }

  // ── Cas joueur normal : transaction avec verrou pour éviter la race condition
  try {
    const registration = await prisma.$transaction(async (tx) => {
      // Verrouille la ligne Table : les inscriptions concurrentes sur LA MÊME
      // tablée font la queue ici plutôt que de risquer un comptage incohérent.
      await tx.$executeRaw`SELECT id FROM tables WHERE id = ${tableId} FOR UPDATE`

      const newReg = existing
        ? await tx.registration.update({
          where: { id: existing.id },
          data: { statut: 'waiting' } // statut temporaire
        })
        : await tx.registration.create({
          data: { userId: targetUserId, tableId, statut: 'waiting' }
        })

      // Recompte APRÈS insertion — si on est au-dessus de la limite, on rollback
      const confirmedAndWaiting = await tx.registration.count({
        where: { tableId, statut: { in: ['confirmed', 'waiting'] } },
      })
      const adminCount = await tx.registration.count({
        where: { tableId, statut: { in: ['confirmed', 'waiting'] }, user: { isAdmin: true } },
      })
      const publicCount = confirmedAndWaiting - adminCount
      const resolved = resolveRegistrationStatut(
        publicCount - 1, // -1 car on a déjà compté notre propre inscription
        table.maxPlayers,
        table.reservedByAdmin,
        table.adminPlaces,
        table.startDatetime
      )
      if (!resolved) {
        throw new Error('FULL') // rollback automatique
      }

      // Met à jour avec le vrai statut
      const updatedReg = await tx.registration.update({
        where: { id: newReg.id },
        data: { statut: resolved },
      })

      // On recompte les seules 'confirmed'
      if (table.statut !== 'urgent') {
        const confirmedOnly = await tx.registration.count({
          where: { tableId, statut: 'confirmed' },
        })
        const newStatut = confirmedOnly >= table.maxPlayers ? 'full' : 'open'
        if (newStatut !== table.statut) {
          await tx.table.update({ where: { id: tableId }, data: { statut: newStatut } })
        }
      }

      return updatedReg
    }, { timeout: 8000 })
    return NextResponse.json(registration, { status: 201 })
  } catch (e) {
    if (e instanceof Error && e.message === 'FULL') {
      return NextResponse.json({ error: 'Plus de place disponible' }, { status: 409 })
    }
    throw e
  }
}

// DELETE — se désinscrire
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const { id } = await params
  const tableId = parseInt(id)

  const body = await req.json().catch(() => ({}))
  const targetUserId: number = body.userId ?? session.userId

  if (targetUserId !== session.userId && !session.isAdmin) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }

  const registration = await prisma.registration.findUnique({
    where: { userId_tableId: { userId: targetUserId, tableId } },
    include: { table: true },
  })

  if (!registration || registration.statut === 'canceled') {
    return NextResponse.json({ error: 'Inscription introuvable' }, { status: 404 })
  }

  if (!session.isAdmin) {
    const oneHourBefore = new Date(registration.table.startDatetime.getTime() - 60 * 60 * 1000)
    if (new Date() > oneHourBefore) {
      return NextResponse.json(
        { error: 'Impossible de se désinscrire moins d\'1h avant la partie' },
        { status: 400 }
      )
    }
  }

  await prisma.registration.update({
    where: { id: registration.id },
    data: { statut: 'canceled' },
  })

  if (registration.table.statut === 'full')
    await prisma.table.update({ where: { id: tableId }, data: { statut: 'open' } })

  await syncTableStatut(tableId)
  return NextResponse.json({ success: true })
}