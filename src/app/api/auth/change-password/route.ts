// src/app/api/auth/change-password/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

const schema = z.object({
  newPassword: z
    .string()
    .min(12, 'Mot de passe trop court (min 12 caractères)')
    .max(72, 'Mot de passe trop long (max 72)'),
})

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  try {
    const { newPassword } = schema.parse(await req.json())
    const hash = await bcrypt.hash(newPassword, 12)

    await prisma.user.update({
      where: { id: session.userId },
      data: {
        passwordHash: hash,
        resetToken: null,
        resetTokenExpiry: null,
      },
    })

    return NextResponse.json({ success: true })
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: e.errors[0].message }, { status: 400 })
    return NextResponse.json({ error: 'Erreur serveur - POST change_pass' }, { status: 500 })
  }
}
