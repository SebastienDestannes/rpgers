// src/app/api/tables/[id]/urgent/route.ts
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'
import { declencherUrgence } from '@/lib/business/urgent'

export const dynamic = 'force-dynamic'

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const { id } = await params
  const tableId = parseInt(id)

  const table = await prisma.table.findUnique({ where: { id: tableId } })
  if (!table) return NextResponse.json({ error: 'Table introuvable' }, { status: 404 })

  // Seuls le owner et les admins peuvent déclencher l'urgence
  if (table.ownerId !== session.userId && !session.isAdmin) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }

  // Une tablée déjà en urgence ne se relance pas : le balayage des joueurs libres
  // lit toute la table des utilisateurs, et un appel répété la relisait à chaque fois.
  if (table.statut === 'urgent') {
    return NextResponse.json({ notified: 0, alreadyUrgent: true })
  }

  try {
    const result = await declencherUrgence(tableId)
    return NextResponse.json(result)
  } catch (e) {
    if (e instanceof Error && e.message === 'Table introuvable') {
      return NextResponse.json({ error: e.message }, { status: 404 })
    }
    console.error(e)
    return NextResponse.json({ error: 'Erreur serveur - POST tables ID urgent' }, { status: 500 })
  }
}
