// src/app/api/admin/salles/[id]/routes.ts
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

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const { id } = await params
  try {
    const body = schema.parse(await req.json())
    const salle = await prisma.salle.update({
      where: { id: parseInt(id) },
      data: body,
    })
    return NextResponse.json(salle)
  } catch {
    return NextResponse.json({ error: 'Erreur serveur - PUT salles ID' }, { status: 500 })
  }
}