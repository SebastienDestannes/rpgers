// src/app/api/admin/users/[id]/adult/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'

const schema = z.object({ adult: z.boolean() })

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Vérification : seul un admin peut modifier ce flag
  const session = await getSession()
  if (!session?.isAdmin) {
    return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })
  }

  const { id } = await params
  const userId = parseInt(id)
  if (Number.isNaN(userId)) {
    return NextResponse.json({ error: 'Utilisateur introuvable' }, { status: 404 })
  }

  try {
    const { adult } = schema.parse(await req.json())
    const user = await prisma.user.update({
      where: { id: userId },
      data: { isAdult: adult },
    })
    return NextResponse.json({ success: true, isAdult: user.isAdult })
  } catch (e) {
    if (e instanceof z.ZodError) {
      return NextResponse.json({ error: 'Données invalides' }, { status: 400 })
    }
    if (e instanceof Error && 'code' in e && e.code === 'P2025') {
      return NextResponse.json({ error: 'Utilisateur introuvable' }, { status: 404 })
    }
    console.error(e)
    return NextResponse.json({ error: 'Erreur serveur - POST admin users ID adult' }, { status: 500 })
  }
}
