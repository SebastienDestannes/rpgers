// src/app/api/signalements/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

const createSchema = z.object({
  type: z.enum(['probleme', 'demande', 'info', 'bug']),
  message: z.string().min(1).max(2000),
  tableId: z.number().optional(),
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
        tableId: body.tableId ?? null,
      },
    })

    return NextResponse.json(signalement, { status: 201 })
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: e.errors[0].message }, { status: 400 })
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// GET — admin seulement
export async function GET() {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const signalements = await prisma.signalement.findMany({
    include: {
      user: { select: { id: true, pseudo: true } },
      table: { select: { id: true, titre: true } },
    },
    orderBy: [{ statut: 'asc' }, { createdAt: 'desc' }],
  })

  return NextResponse.json(signalements)
}
