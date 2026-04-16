// src/app/api/tables/[id]/register/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'
import {
  checkUserOverlaps,
  resolveRegistrationStatut,
  promoteFirstWaiting,
  syncTableStatut,
} from '@/lib/business/registrations'

export const dynamic = 'force-dynamic'

// POST — s'inscrire à une table
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const { id } = await params
  const tableId = parseInt(id)

  // Inscrit par le owner pour un autre joueur ?
  const body = await req.json().catch(() => ({}))
  const targetPseudo: string | undefined = body.pseudo // owner inscrit un joueur par pseudo

  const table = await prisma.table.findUnique({
    where: { id: tableId },
    include: {
      _count: {
        select: {
          registrations: { where: { statut: 'confirmed' } },
        },
      },
      registrations: { where: { statut: 'waiting' } },
    },
  })

  if (!table) return NextResponse.json({ error: 'Table introuvable' }, { status: 404 })
  if (table.statut === 'canceled' || table.statut === 'finished') {
    return NextResponse.json({ error: 'Cette table n\'est plus disponible' }, { status: 400 })
  }

  const isAdmin = session.isAdmin
  const isOwner = table.ownerId === session.userId

  // Détermine l'utilisateur cible
  let targetUserId = session.userId

  if (targetPseudo && (isOwner || isAdmin)) {
    // Owner / admin inscrit quelqu'un par pseudo
    const targetUser = await prisma.user.findUnique({ where: { pseudo: targetPseudo } })
    if (!targetUser) return NextResponse.json({ error: 'Joueur introuvable' }, { status: 404 })
    if (targetUser.isBanned) return NextResponse.json({ error: 'Ce joueur est banni' }, { status: 403 })
    targetUserId = targetUser.id
  } else {
    // Auto-inscription
    if (session.isBanned) return NextResponse.json({ error: 'Compte suspendu' }, { status: 403 })
  }

  // Vérifie qu'il n'est pas déjà inscrit
  const existing = await prisma.registration.findUnique({
    where: { userId_tableId: { userId: targetUserId, tableId } },
  })
  if (existing && existing.statut !== 'canceled') {
    return NextResponse.json({ error: 'Déjà inscrit à cette table' }, { status: 409 })
  }

  // Chevauchements
  const { hasConfirmedOverlap, waitingOverlaps } = await checkUserOverlaps(
    targetUserId,
    table.startDatetime,
    table.endDatetime,
    tableId
  )

  if (hasConfirmedOverlap && !isAdmin) {
    return NextResponse.json({ error: 'Conflit d\'inscription sur ce créneau' }, { status: 409 })
  }

  if (hasConfirmedOverlap && isAdmin) {
    const forceOverlap = req.headers.get('x-force-overlap') === 'true'
    if (!forceOverlap) {
      return NextResponse.json({ overlapWarning: true, message: 'Ce joueur a déjà une inscription qui chevauche ce créneau' }, { status: 409 })
    }
  }

  if (waitingOverlaps.length > 0) {
    const forceDropWaitings = req.headers.get('x-force-drop-waitings') === 'true'
    if (!forceDropWaitings) {
      return NextResponse.json({ waitingConflicts: waitingOverlaps }, { status: 409 })
    }
    await prisma.registration.deleteMany({
      where: { id: { in: waitingOverlaps.map((w) => w.registrationId) } },
    })
  }

  // Détermine le statut d'inscription
  let statut: 'confirmed' | 'waiting' | 'canceled'

  if (isAdmin) {
    // Admin : toujours confirmed, pas de limite
    statut = 'confirmed'
  } else if (isOwner && targetPseudo) {
    const confirmedCount = table._count.registrations
    if (confirmedCount >= table.maxPlayers) {
      return NextResponse.json({ error: 'Table complète' }, { status: 409 })
    }
    statut = 'confirmed'
} else {
    // Joueur normal
    const confirmedCount = table._count.registrations
    const adminConfirmedCount = await prisma.registration.count({
      where: { tableId, statut: 'confirmed', user: { isAdmin: true } },
    })
    const publicConfirmedCount = confirmedCount - adminConfirmedCount
    const waitingCount = table.registrations.length
    const resolved = resolveRegistrationStatut(
      publicConfirmedCount,
      waitingCount,
      table.maxPlayers,
      table.reservedByHost,
      table.adminPlaces,
      table.startDatetime
    )
    if (!resolved) {
      const now = new Date()
      const oneHourBefore = new Date(table.startDatetime.getTime() - 60 * 60 * 1000)
      const sameDay =
        now.getFullYear() === table.startDatetime.getFullYear() &&
        now.getMonth() === table.startDatetime.getMonth() &&
        now.getDate() === table.startDatetime.getDate()
      if (!sameDay && now < oneHourBefore) {
        return NextResponse.json(
          { error: 'Les places admin s\'ouvrent le jour de la partie' },
          { status: 400 }
        )
      }
      return NextResponse.json({ error: 'Plus de place disponible' }, { status: 409 })
    }
    statut = resolved
  }

  // Crée ou réactive l'inscription
  const registration = existing
    ? await prisma.registration.update({ where: { id: existing.id }, data: { statut } })
    : await prisma.registration.create({ data: { userId: targetUserId, tableId, statut } })

  await syncTableStatut(tableId)

  return NextResponse.json(registration, { status: 201 })
}

// DELETE — se désinscrire
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const { id } = await params
  const tableId = parseInt(id)

  const body = await req.json().catch(() => ({}))
  const targetUserId: number = body.userId ?? session.userId

  // Seul l'admin peut désinscrire quelqu'un d'autre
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

  // Règle : pas de désinscription < 1h avant (sauf admin)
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

  // Promeut le premier waiting si c'était un confirmed
  if (registration.statut === 'confirmed') {
    await promoteFirstWaiting(tableId)
  }

  await syncTableStatut(tableId)

  return NextResponse.json({ success: true })
}
