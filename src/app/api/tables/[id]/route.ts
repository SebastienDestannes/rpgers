// src/app/api/tables/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'
import { isNotAfterConvention, isNotBeforeConvention, isNotATimeTravel, convention } from '@/lib/convention'
import { isSalleDisponible } from '@/lib/business/salles'
import { fr } from "date-fns/locale";
import { formatInTimeZone } from "date-fns-tz";

export const dynamic = 'force-dynamic'

const updateSchema = z.object({
  titre: z.string().min(1).max(100),
  description: z.string().min(1),
  systemeJeu: z.string().min(1).max(100),
  startDatetime: z.string().datetime(),
  endDatetime: z.string().datetime(),
  maxPlayers: z.number().int().min(2).max(20),
  reservedByAdmin: z.number().int().min(0).default(0),
  labelIds: z.array(z.number()).default([]),
  salleId: z.number().int().nullable().optional(),
})

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const { id } = await params
  const tableId = parseInt(id)

  const table = await prisma.table.findUnique({ where: { id: tableId } })
  if (!table) return NextResponse.json({ error: 'Table introuvable' }, { status: 404 })

  if (table.ownerId !== session.userId && !session.isAdmin) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }

  if (table.statut === 'canceled' || table.statut === 'finished') {
    return NextResponse.json({ error: 'Cette tablée ne peut plus être modifiée' }, { status: 400 })
  }

  try {
    const body = updateSchema.parse(await req.json())
    const start = new Date(body.startDatetime)
    const end = new Date(body.endDatetime)
    const maxPlayer =  body.maxPlayers

    // Bornes de la convention
    if (!isNotBeforeConvention(start)) {
      return NextResponse.json(
        { error: `La partie doit commencer aprés le ${formatDate(convention.start)}` },
        { status: 400 }
      )
    }

    if (!isNotAfterConvention(end)) {
      return NextResponse.json(
        { error: `La partie doit finir avant ${formatDate(convention.end)}` },
        { status: 400 }
      )
    }

    if (!isNotATimeTravel(start, end)) {
      return NextResponse.json(
        { error: 'Le début de la partie ne peux pas être après la fin de celle-ci' },
        { status: 400 }
      )
    }

    const adminPlaces = 2

    const confirmedCount = await prisma.registration.count({
      where: { tableId, statut: 'confirmed' },
    })
    if (confirmedCount > body.maxPlayers) {
      return NextResponse.json(
        { error: `Impossible de réduire à ${body.maxPlayers} places : ${confirmedCount} joueurs sont déjà inscrits` },
        { status: 400 }
      )
    }

    // Vérification qu'il n'y ait pas une salle en conflit.
    if (session.isAdmin && body.salleId != null) {
      const dispo = await isSalleDisponible(body.salleId, start, end, tableId)
      if (!dispo && req.headers.get('x-force-salle') !== 'true') {
        // Trouver quelle table occupe la salle pour afficher son titre
        const conflit = await prisma.table.findFirst({
          where: {
            salleId: body.salleId,
            statut: { not: 'canceled' },
            NOT: { id: tableId },
            startDatetime: { lt: end },
            endDatetime: { gt: start },
          },
          select: { titre: true },
        })
        return NextResponse.json(
          { salleConflict: conflit?.titre ?? 'une autre tablée' },
          { status: 409 }
        )
      }
    }

    const updated = await prisma.table.update({
      where: { id: tableId },
      data: {
        titre: body.titre,
        description: body.description,
        systemeJeu: body.systemeJeu,
        startDatetime: start,
        endDatetime: end,
        maxPlayers: body.maxPlayers,
        reservedByAdmin: body.reservedByAdmin,
        adminPlaces,
        ...(session.isAdmin && body.salleId !== undefined ? { salleId: body.salleId } : {}),
        labels: {
          deleteMany: {},
          create: body.labelIds.map((labelId) => ({ labelId })),
        },
      },
      include: {
        owner: { select: { id: true, pseudo: true } },
        salle: true,
        labels: { include: { label: true } },
      },
    })

    return NextResponse.json(updated)
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: e.errors[0].message }, { status: 400 })
    console.error(e)
    return NextResponse.json({ error: 'Erreur serveur - PUT tables ID' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const { id } = await params
  const tableId = parseInt(id)

  const table = await prisma.table.findUnique({ where: { id: tableId } })
  if (!table) return NextResponse.json({ error: 'Table introuvable' }, { status: 404 })

  if (table.ownerId !== session.userId && !session.isAdmin) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }

  await prisma.registration.updateMany({
    where: { tableId, statut: 'confirmed' },
    data: { statut: 'canceled' },
  })

  await prisma.table.update({
    where: { id: tableId },
    data: { statut: 'canceled' },
  })

  return NextResponse.json({ success: true })
}

function formatDate(date: Date) {
  return formatInTimeZone(date, 'Europe/Paris', '\'le\' EEEE d MMM \'à\' HH:mm', { locale: fr })
}