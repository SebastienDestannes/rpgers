// src/lib/auth/token.ts
// Signature et lecture du jeton de session. Sans Prisma : le middleware le charge sur l'edge.
import { SignJWT, jwtVerify } from 'jose'
import { NextRequest } from 'next/server'

export const SESSION_COOKIE = 'rpgers_2026_session'
const EXPIRES_IN = '7d'

/** Secret de signature. Échoue sans `JWT_SECRET` : une session ne se forge pas avec un secret public. */
function getSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('JWT_SECRET manquant : signature de session impossible')
  return new TextEncoder().encode(secret)
}

export interface SessionToken {
  userId: number
}

/**
 * Signe un jeton qui ne porte que l'identifiant.
 * Le rôle et le bannissement vivent en base : un cookie de sept jours ne peut pas les figer.
 */
export async function signSession(userId: number): Promise<string> {
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(EXPIRES_IN)
    .sign(getSecret())
}

export async function verifySession(token: string): Promise<SessionToken | null> {
  const secret = getSecret()
  try {
    const { payload } = await jwtVerify(token, secret)
    return typeof payload.userId === 'number' ? { userId: payload.userId } : null
  } catch {
    return null
  }
}

/** Jeton brut de la requête, sans vérification. */
export function readSessionToken(req: NextRequest): string | undefined {
  return req.cookies.get(SESSION_COOKIE)?.value
}
