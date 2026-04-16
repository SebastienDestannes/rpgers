import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const { id } = await params
  const { nom, lieu, capacite } = await req.json()
  const salle = await prisma.salle.update({
    where: { id: parseInt(id) },
    data: { nom, lieu: lieu ?? null, capacite: capacite ?? null },
  })
  return NextResponse.json(salle)
}