// src/app/api/admin/salles/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

const schema = z.object({
  nom: z.string().min(1),
  lieu: z.string().nullable().optional(),
  capacite: z.number().int().positive().nullable().optional(),
})

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  try {
    const body = schema.parse(await req.json())
    const salle = await prisma.salle.create({ data: body })
    return NextResponse.json(salle, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Erreur serveur - POST salles' }, { status: 500 })
  }
}
