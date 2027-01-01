// src/app/api/users/check-overlap/route.ts
//
// Vérifie si un utilisateur a déjà une inscription confirmée
// qui chevauche un créneau donné.
// Utilisé lors de l'étape d'invitation (création de tablée)
// pour prévenir le MJ avant même de créer la table.

import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth/session'
import { checkUserOverlaps } from '@/lib/business/registrations'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const { userId, startDatetime, endDatetime } = body

  // Validation minimale des paramètres
  if (!userId || !startDatetime || !endDatetime) {
    return NextResponse.json({ error: 'Paramètres manquants' }, { status: 400 })
  }

  // Un joueur ne consulte que son propre planning.
  const targetUserId = Number(userId)
  if (targetUserId !== session.userId && !session.isAdmin) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }

  const start = new Date(startDatetime)
  const end = new Date(endDatetime)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return NextResponse.json({ error: 'Paramètres invalides' }, { status: 400 })
  }

  const conflictingTable = await checkUserOverlaps(targetUserId, start, end, undefined)

  // Le titre et l'horaire d'une tablée ne sortent que pour un admin.
  return session.isAdmin
    ? NextResponse.json({ hasOverlap: conflictingTable !== null, conflictingTable })
    : NextResponse.json({ hasOverlap: conflictingTable !== null })
}
