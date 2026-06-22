// src/app/api/admin/signalements/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

const schema = z.object({
  statut: z.enum(['nouveau', 'lu', 'traite']),
  reponseAdmin: z.string().optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const { id } = await params
  try {
    const body = schema.parse(await req.json())
    const updated = await prisma.signalement.update({
      where: { id: parseInt(id) },
      data: { statut: body.statut, reponseAdmin: body.reponseAdmin ?? null },
    })
    return NextResponse.json({ statut: updated.statut, reponseAdmin: updated.reponseAdmin })
  } catch {
    return NextResponse.json({ error: 'Erreur serveur - PATCH signalements ID' }, { status: 500 })
  }
}
