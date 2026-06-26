// src/app/api/auth/register/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/db/prisma'
import { setSessionCookie } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

const schema = z.object({
  pseudo: z
    .string()
    .min(2, 'Pseudo trop court (min 2 caractères)')
    .max(30, 'Pseudo trop long (max 30)')
    .regex(/^[a-zA-Z0-9_\-À-ÿ]+$/, 'Pseudo invalide (lettres, chiffres, _ et - uniquement)'),
  email: z.string().email().optional().or(z.literal('')),
  password: z.string().min(6, 'Mot de passe trop court (min 6 caractères)'),
  isAdult: z.boolean().optional().default(false),
})

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json())

    const existing = await prisma.user.findFirst({
      where: { pseudo: { equals: body.pseudo, mode: 'insensitive' } }
    })
    if (existing) {
      return NextResponse.json({ error: 'Ce pseudo est déjà pris' }, { status: 409 })
    }

    if (body.email) {
      const emailTaken = await prisma.user.findUnique({ where: { email: body.email } })
      if (emailTaken) {
        return NextResponse.json({ error: 'Cet email est déjà utilisé' }, { status: 409 })
      }
    }

    const hash = await bcrypt.hash(body.password, 12)
    const user = await prisma.user.create({
      data: {
        pseudo: body.pseudo,
        email: body.email || null,
        passwordHash: hash,
        isAdult: body.isAdult,
      },
    })

    await setSessionCookie({ userId: user.id, pseudo: user.pseudo, isAdmin: user.isAdmin, isBanned: user.isBanned, isAdult: user.isAdult })
    return NextResponse.json({ success: true }, { status: 201 })
  } catch (e) {
    if (e instanceof z.ZodError) {
      return NextResponse.json({ error: e.errors[0].message }, { status: 400 })
    }
    if (e instanceof Error && 'code' in e && (e as any).code === 'P2002') {
      return NextResponse.json({ error: 'Ce pseudo est déjà pris' }, { status: 409 })
    }
    console.error(e)
    return NextResponse.json({ error: 'Erreur serveur - POST register' + e }, { status: 500 })
  }
}
