// src/app/api/auth/login/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createHash, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/db/prisma'
import { setSessionCookie } from '@/lib/auth/session'
import { isThrottled, recordFailure, resetAttempts } from '@/lib/auth/attempts'

export const dynamic = 'force-dynamic'

const schema = z.object({
  pseudo: z.string().min(1),
  password: z.string().min(1),
})

/** Comparaison à temps constant de deux secrets de longueur libre. */
function isSameSecret(a: string, b: string): boolean {
  const left = createHash('sha256').update(a).digest()
  const right = createHash('sha256').update(b).digest()
  return timingSafeEqual(left, right)
}

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json())

    if (isThrottled(body.pseudo)) {
      return NextResponse.json(
        { error: 'Trop de tentatives. Réessaie dans quelques minutes.' },
        { status: 429 }
      )
    }

    const user = await prisma.user.findUnique({ where: { pseudo: body.pseudo } })
    if (!user) {
      recordFailure(body.pseudo)
      return NextResponse.json({ error: 'Pseudo ou mot de passe incorrect' }, { status: 401 })
    }

    // Avant la branche du jeton : un compte suspendu ne reçoit jamais de session.
    if (user.isBanned) {
      return NextResponse.json({ error: 'Compte suspendu. Contacte un organisateur.' }, { status: 403 })
    }

    // Check token temporaire (reset de mot de passe)
    if (user.resetToken && isSameSecret(body.password, user.resetToken)) {
      if (!user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
        return NextResponse.json({ error: 'Token expiré, contacte un organisateur' }, { status: 401 })
      }
      // Connexion via token → force changement de mot de passe
      await setSessionCookie(user.id)
      resetAttempts(body.pseudo)
      return NextResponse.json({ success: true, mustChangePassword: true })
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash)
    if (!valid) {
      recordFailure(body.pseudo)
      return NextResponse.json({ error: 'Pseudo ou mot de passe incorrect' }, { status: 401 })
    }

    resetAttempts(body.pseudo)
    await setSessionCookie(user.id)
    return NextResponse.json({ success: true, mustChangePassword: false })
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: 'Données invalides' }, { status: 400 })
    console.error(e)
    return NextResponse.json({ error: 'Erreur serveur - POST login' }, { status: 500 })
  }
}
