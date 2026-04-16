import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db/prisma'

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { salleId } = await req.json()
  const table = await prisma.table.update({
    where: { id: parseInt(id) },
    data: { salleId: salleId ?? null },
  })
  return NextResponse.json(table)
}