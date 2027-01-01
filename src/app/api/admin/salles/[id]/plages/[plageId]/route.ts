// src/app/api/admin/salles/[id]/plages/[plageId]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string, plageId: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const { plageId } = await params

  await prisma.plageBloquee.delete({
    where: { id: parseInt(plageId) },
  })

  return NextResponse.json({ success: true })
}
