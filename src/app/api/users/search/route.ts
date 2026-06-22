// src/app/api/users/search/route.ts
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const q = req.nextUrl.searchParams.get('q')?.trim()
  const tableIdParam = req.nextUrl.searchParams.get('tableId')
  if (!q || q.length < 2) return NextResponse.json([])

  const where: NonNullable<Parameters<typeof prisma.user.findMany>[0]>['where'] = {
    pseudo: { contains: q, mode: 'insensitive' },
    isBanned: false,
    id: { not: session.userId }, // exclut le créateur lui-même
  }
  if (tableIdParam != null) {
    const tableId = parseInt(tableIdParam)
    where.registrations = {
      none: {
        tableId: tableId,
        statut: { not: 'canceled'}
      },
    }
  }
  try {
    const users = await prisma.user.findMany({
      where,
      select: { id: true, pseudo: true },
      take: 8,
      orderBy: { pseudo: 'asc' },
    })
    return NextResponse.json(users)
  } catch {
    return NextResponse.json({ error: 'Erreur serveur - GET users search' }, { status: 500 })
  }
}