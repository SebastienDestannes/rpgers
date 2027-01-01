// src/middleware.ts
import { NextRequest, NextResponse } from 'next/server'
import { readSessionToken, verifySession } from '@/lib/auth/token'

const PUBLIC_PATHS = ['/login', '/register']
const PUBLIC_API_PATHS = ['/api/auth/login', '/api/auth/register']
const MUTATING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE']

/**
 * Refuse une écriture dont l'origine déclarée n'est pas l'hôte servi.
 * Seul l'hôte est comparé : derrière un proxy TLS, l'origine porte https et la requête http.
 * Une requête sans en-tête Origin (curl, script) passe : un navigateur envoie toujours
 * Origin sur une écriture croisée, donc la forgerie est couverte.
 */
function isCrossSiteWrite(req: NextRequest): boolean {
  if (!MUTATING_METHODS.includes(req.method)) return false
  const origin = req.headers.get('origin')
  if (!origin) return false
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  try {
    return new URL(origin).host !== host
  } catch {
    return true
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  if (isCrossSiteWrite(req)) {
    return NextResponse.json({ error: 'Origine refusée' }, { status: 403 })
  }

  // Toujours autorisé, sur une égalité stricte : un préfixe rendait /api/auth/loginXYZ public.
  if (PUBLIC_PATHS.includes(pathname) || PUBLIC_API_PATHS.includes(pathname)) {
    return NextResponse.next()
  }

  const token = readSessionToken(req)
  const claims = token ? await verifySession(token) : null

  // Pas connecté : une page part vers /login, un appel d'API reçoit un 401 lisible.
  if (!claims) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    }
    const loginUrl = new URL('/login', req.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Le rôle vient de la base : src/app/admin/layout.tsx et chaque route /api/admin le vérifient.
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|images).*)'],
}
