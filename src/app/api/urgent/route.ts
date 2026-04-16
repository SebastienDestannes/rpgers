// src/app/api/urgent/route.ts — récupère les alertes en attente pour l'utilisateur
import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth/session'
import { getUrgentPendingForUser } from '@/lib/business/urgent'

export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const alerts = await getUrgentPendingForUser(session.userId)
  return NextResponse.json(alerts)
}
