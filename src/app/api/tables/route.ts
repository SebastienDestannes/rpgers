// src/app/api/tables/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'
import { convention, isNotAfterConvention, isNotATimeTravel, isNotBeforeConvention } from '@/lib/convention'
import { checkUserOverlaps } from '@/lib/business/registrations'
import { assignerSalleAuto } from '@/lib/business/salles'
import { fr } from "date-fns/locale";
import { formatInTimeZone } from "date-fns-tz";

export const dynamic = 'force-dynamic'

const createSchema = z.object({
  titre: z.string().min(1).max(100),
  description: z.string().min(1),
  systemeJeu: z.string().min(1).max(100),
  startDatetime: z.string().datetime(),
  endDatetime: z.string().datetime(),
  maxPlayers: z.number().int().min(2).max(20),
  reservedByAdmin: z.number().int().min(0).max(20).default(0),
  labelIds: z.array(z.number()).default([]),
  // IDs des joueurs pré-inscrits par un admin (vide pour les owners)
  invitedUserIds: z.array(z.number()).default([]),
})

// GET — liste des tables
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const labelId = searchParams.get('label')
  const statut = searchParams.get('statut')
  // Gestion des tablées urgentes en heure serveur, non manipulable
  const maintenant = new Date()
  const dansUnHeure = new Date(maintenant.getTime() + 60 * 60 * 1000)

  const tablesFromDb = await prisma.table.findMany({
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

  // Transformer le statut à la volée selon l'urgence
  const tables = tablesFromDb.map(table => {
    const startTime = new Date(table.startDatetime)
    const shouldBeUrgent =
      table.statut === 'open' && // seulement les tables ouvertes
      startTime <= dansUnHeure &&
      startTime > maintenant

    return {
      ...table,
      statut: shouldBeUrgent ? 'urgent' : table.statut // ← ici on change le statut
    }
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
    const maxPlayer = body.maxPlayers

    // Bornes de la convention
    if (!isNotBeforeConvention(start)) {
      return NextResponse.json(
        { error: `La partie doit commencer aprés ${formatDate(convention.start)}` },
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

    // Chevauchements du MJ
    const conflictingTable = await checkUserOverlaps(session.userId, start, end)
    if (conflictingTable) {
      if (conflictingTable.playerOrOwner === 'player')
        return NextResponse.json({ error: `Tu es déjà joueur/joueuse sur "${conflictingTable.titre}" qui est aussi sur ce créneau horaire` }, { status: 409 })
      if (conflictingTable.playerOrOwner === 'owner')
        return NextResponse.json({ error: `Tu es déjà MJ sur "${conflictingTable.titre}" qui est aussi sur ce créneau horaire` }, { status: 409 })
    }

    // Attribution auto de salle
    const { salleId, reason } = await assignerSalleAuto(start, end, session.userId, maxPlayer)

    if (reason === 'no_room_large_enough') {
      return NextResponse.json(
        { error: `Aucune salle ne peut accueillir ${maxPlayer} joueurs. Réduisez le nombre de places ou contactez un organisateur.` },
        { status: 400 }
      )
    }

    if (reason === 'all_occupied') {
      return NextResponse.json(
        { error: `Aucune salle n'est disponible sur ce créneau. Contactez un organisateur pour avoir plus d'informations.` },
        { status: 400 }
      )
    }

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
        reservedByAdmin: body.reservedByAdmin,
        adminPlaces: 2,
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

    // Pré-inscriptions admin : on crée une inscription confirmée pour chaque joueur invité.
    // Ce bloc ne s'exécute que si l'admin a renseigné des joueurs à l'étape 2.
    if (session.isAdmin && body.invitedUserIds.length > 0) {
      await prisma.registration.createMany({
        data: body.invitedUserIds.map((userId) => ({
          userId,
          tableId: table.id,
          statut: 'confirmed',
        })),
        // Si un userId était déjà inscrit (cas rare), on ne plante pas
        skipDuplicates: true,
      })
    }

    return NextResponse.json(table, { status: 201 })
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: e.errors[0].message }, { status: 400 })
    console.error(e)
    return NextResponse.json({ error: 'Erreur serveur - POST tables' }, { status: 500 })
  }
}

function formatDate(date: Date) {
  return formatInTimeZone(date, 'Europe/Paris', '\'le\' EEEE d MMM \'à\' HH:mm', { locale: fr })
}