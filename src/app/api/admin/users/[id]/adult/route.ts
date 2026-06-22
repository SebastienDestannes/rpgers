// src/app/api/admin/users/[id]/adult/route.ts
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'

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
  const { adult } = await req.json()

  const user = await prisma.user.update({
    where: { id: Number(id) },
    data: { isAdult: adult },
  })

  return NextResponse.json({ success: true, isAdult: user.isAdult })
}