// src/app/api/tables/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'
import { isInConvention } from '@/lib/convention'
import { checkUserOverlaps } from '@/lib/business/registrations'
import { assignerSalleAuto } from '@/lib/business/salles'

export const dynamic = 'force-dynamic'

const createSchema = z.object({
  titre: z.string().min(1).max(100),
  description: z.string().min(1),
  systemeJeu: z.string().min(1).max(100),
  startDatetime: z.string().datetime(),
  endDatetime: z.string().datetime(),
  maxPlayers: z.number().int().min(2).max(20),
  reservedByHost: z.number().int().min(0).max(20).default(0),
  labelIds: z.array(z.number()).default([]),
})

// GET — liste des tables
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const labelId = searchParams.get('label')
  const statut = searchParams.get('statut')

  const tables = await prisma.table.findMany({
    where: {
      ...(statut ? { statut: statut as never } : {}),
      ...(labelId ? { labels: { some: { labelId: parseInt(labelId) } } } : {}),
    },
    include: {
      owner: { select: { id: true, pseudo: true } },
      salle: { select: { id: true, nom: true, lieu: true } },
      labels: { include: { label: true } },
      _count: {
        select: {
          registrations: { where: { statut: 'confirmed' } },
        },
      },
    },
    orderBy: { startDatetime: 'asc' },
  })

  return NextResponse.json(tables)
}

// POST — créer une table
export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  try {
    const body = createSchema.parse(await req.json())
    const start = new Date(body.startDatetime)
    const end = new Date(body.endDatetime)

    // Bornes de la convention
    if (!isInConvention(start, end)) {
      return NextResponse.json(
        { error: 'La partie doit être dans les dates de la convention' },
        { status: 400 }
      )
    }

    // Chevauchements du MJ
    const { hasConfirmedOverlap, waitingOverlaps } = await checkUserOverlaps(session.userId, start, end)
    if (hasConfirmedOverlap) {
      return NextResponse.json(
        { error: 'Tu as déjà une table ou une inscription qui chevauche ce créneau' },
        { status: 409 }
      )
    }

    // Retourne les waitings à confirmer côté client (le client re-POST avec forceDropWaitings)
    if (waitingOverlaps.length > 0) {
      const forceDropWaitings = req.headers.get('x-force-drop-waitings') === 'true'
      if (!forceDropWaitings) {
        return NextResponse.json({ waitingConflicts: waitingOverlaps }, { status: 409 })
      }
      // Supprime les waitings en conflit
      await prisma.registration.deleteMany({
        where: { id: { in: waitingOverlaps.map((w) => w.registrationId) } },
      })
    }

    // Attribution auto de salle
    const salleId = await assignerSalleAuto(start, end, session.userId)

    const table = await prisma.table.create({
      data: {
        titre: body.titre,
        description: body.description,
        systemeJeu: body.systemeJeu,
        ownerId: session.userId,
        salleId,
        startDatetime: start,
        endDatetime: end,
        maxPlayers: body.maxPlayers,
        reservedByHost: body.reservedByHost,
        adminPlaces: Math.max(0, Math.min(2, body.maxPlayers - body.reservedByHost)),
        labels: {
          create: body.labelIds.map((id) => ({ labelId: id })),
        },
      },
      include: {
        owner: { select: { id: true, pseudo: true } },
        salle: true,
        labels: { include: { label: true } },
      },
    })

    return NextResponse.json(table, { status: 201 })
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: e.errors[0].message }, { status: 400 })
    console.error(e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
