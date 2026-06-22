// src/app/api/admin/salles/[id]/plages/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

const schema = z.object({
  debut: z.string().datetime(),
  fin: z.string().datetime(),
  motif: z.string().nullable().optional(),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const { id } = await params
  try {
    const body = schema.parse(await req.json())
    const plage = await prisma.plageBloquee.create({
      data: {
        salleId: parseInt(id),
        debut: new Date(body.debut),
        fin: new Date(body.fin),
        motif: body.motif ?? null,
      },
    })
    return NextResponse.json({
      ...plage,
      debut: plage.debut.toISOString(),
      fin: plage.fin.toISOString(),
    }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Erreur serveur - POST salles ID' }, { status: 500 })
  }
}
