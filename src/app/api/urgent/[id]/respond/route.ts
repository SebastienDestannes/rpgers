// src/app/api/urgent/[id]/respond/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession } from '@/lib/auth/session'
import { respondToUrgent } from '@/lib/business/urgent'

const schema = z.object({ reponse: z.enum(['yes', 'no']) })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const { id } = await params
  const urgentResponseId = parseInt(id)

  try {
    const { reponse } = schema.parse(await req.json())
    const result = await respondToUrgent(urgentResponseId, session.userId, reponse)
    return NextResponse.json(result)
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: 'Données invalides' }, { status: 400 })
    const msg = e instanceof Error ? e.message : 'Erreur serveur - POST urgent ID respond'
    return NextResponse.json({ error: msg }, { status: 400 })
  }
}
