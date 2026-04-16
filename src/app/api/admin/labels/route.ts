import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth/session'
import prisma from '@/lib/db/prisma'

// GET /api/admin/labels — liste tous les labels avec comptage
export async function GET() {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const labels = await prisma.label.findMany({
    orderBy: { nom: 'asc' },
    include: { _count: { select: { tables: true } } },
  })
  return NextResponse.json(labels)
}

// POST /api/admin/labels — créer un label
export async function POST(req: Request) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { nom, couleur } = await req.json()
  if (!nom?.trim()) return NextResponse.json({ error: 'Nom requis' }, { status: 400 })

  try {
    const label = await prisma.label.create({
      data: { nom: nom.trim(), couleur: couleur || '#6366f1' },
    })
    return NextResponse.json(label, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Ce nom existe déjà.' }, { status: 409 })
  }
}
