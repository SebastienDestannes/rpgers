// src/app/api/admin/users/[id]/reset-token/route.ts
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'
import { randomInt } from 'crypto'

export const dynamic = 'force-dynamic'

function generateToken(): string {
  // 16 caractères sur un alphabet de 31, sans biais de modulo : environ 4,4e23 combinaisons.
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 16 }, () => chars[randomInt(chars.length)]).join('')
}

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const { id } = await params
  const userId = parseInt(id)

  const token = generateToken()
  const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24h

  await prisma.user.update({
    where: { id: userId },
    data: { resetToken: token, resetTokenExpiry: expiry },
  })

  return NextResponse.json({ token, expiresAt: expiry })
}
