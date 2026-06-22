// src/app/api/admin/users/[id]/ban/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'
import { cancelAllRegistrationsForUser } from '@/lib/business/registrations'

export const dynamic = 'force-dynamic'

const schema = z.object({ banned: z.boolean() })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const { id } = await params
  const userId = parseInt(id)

  if (userId === session.userId) {
    return NextResponse.json({ error: 'Tu ne peux pas te bannir toi-même' }, { status: 400 })
  }

  // on banni le user
  try {
    const { banned } = schema.parse(await req.json())
    // on passe le statut isBanned a true.
    await prisma.user.update({ where: { id: userId }, data: { isBanned: banned } })
    // lors du bannissement on le vire de toutes ses tables.
    if (banned === true) {
      await cancelAllRegistrationsForUser(userId)
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
