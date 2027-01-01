// src/lib/auth/session.ts
// Session côté serveur Node : jeton puis relecture de l'utilisateur en base.
import { cookies } from 'next/headers'
import prisma from '@/lib/db/prisma'
import { SESSION_COOKIE, signSession, verifySession } from './token'

export interface SessionPayload {
  userId: number
  pseudo: string
  isAdult: boolean
  isAdmin: boolean
  isBanned: boolean
}

/**
 * Session de la requête, relue en base à chaque appel.
 * Un bannissement, une rétrogradation ou un changement de mot de passe s'appliquent donc
 * dès la requête suivante, au lieu d'attendre l'expiration du cookie.
 */
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (!token) return null

  const claims = await verifySession(token)
  if (!claims) return null

  const user = await prisma.user.findUnique({
    where: { id: claims.userId },
    select: { id: true, pseudo: true, isAdult: true, isAdmin: true, isBanned: true },
  })
  if (!user) return null

  return {
    userId: user.id,
    pseudo: user.pseudo,
    isAdult: user.isAdult,
    isAdmin: user.isAdmin,
    isBanned: user.isBanned,
  }
}

export async function setSessionCookie(userId: number): Promise<void> {
  const token = await signSession(userId)
  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7, // 7 jours
    path: '/',
  })
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(SESSION_COOKIE)
}
