// src/app/api/signalements/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

const createSchema = z.object({
  type: z.enum(['probleme', 'demande', 'info', 'bug']),
  message: z.string().min(1).max(2000),
  salleId: z.number().optional(), // anciennement tableId
})

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  try {
    const body = createSchema.parse(await req.json())

    const signalement = await prisma.signalement.create({
      data: {
        userId: session.userId,
        type: body.type,
        message: body.message,
        salleId: body.salleId ?? null, // anciennement tableId
      },
    })

    return NextResponse.json(signalement, { status: 201 })
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: e.errors[0].message }, { status: 400 })
    return NextResponse.json({ error: 'Erreur serveur - POST signalements' }, { status: 500 })
  }
}

export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const signalements = await prisma.signalement.findMany({
    where: { userId: session.userId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      type: true,
      message: true,
      statut: true,
      reponseAdmin: true,
      createdAt: true,
      // La relation est directe maintenant : Signalement -> Salle
      salle: {
        select: { nom: true },
      },
    },
  })

  return NextResponse.json(signalements.map(s => ({
    id: s.id,
    type: s.type,
    message: s.message,
    statut: s.statut,
    reponseAdmin: s.reponseAdmin,
    createdAt: s.createdAt.toISOString(),
    salleNom: s.salle?.nom ?? null, // plus de double niveau table.salle
  })))
}
