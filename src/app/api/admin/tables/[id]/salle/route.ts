// src/app/api/admin/tables/[id]/salle/route.ts
// Réattribution d'une tablée à une salle, réservée à l'admin. `x-force-salle: true` passe outre le conflit.
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'
import { isSalleDisponible } from '@/lib/business/salles'

export const dynamic = 'force-dynamic'

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const { id } = await params
  const tableId = parseInt(id)
  const { salleId } = await req.json()

  const table = await prisma.table.findUnique({
    where: { id: tableId },
    select: { startDatetime: true, endDatetime: true },
  })
  if (!table) return NextResponse.json({ error: 'Tablée introuvable' }, { status: 404 })

  if (salleId != null) {
    const dispo = await isSalleDisponible(salleId, table.startDatetime, table.endDatetime, tableId)
    if (!dispo && req.headers.get('x-force-salle') !== 'true') {
      return NextResponse.json({ salleConflict: true }, { status: 409 })
    }
  }

  const updated = await prisma.table.update({
    where: { id: tableId },
    data: { salleId: salleId ?? null },
  })
  return NextResponse.json(updated)
}
