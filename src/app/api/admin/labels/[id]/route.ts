//src/app/api/admin/labels/[id]/route.ts
import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth/session'
import prisma from '@/lib/db/prisma'

// PATCH /api/admin/labels/[id]  ^`^t modifier un label
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id: rawId } = await params
  const id = parseInt(rawId)
  const { nom, couleur, isAdult } = await req.json()
  if (!nom?.trim()) return NextResponse.json({ error: 'Nom requis' }, { status: 400 })

  const label = await prisma.label.findUnique({ where: { id } })
  if (!label) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })
  if (label.isSystem) return NextResponse.json({ error: 'Label système non modifiable' }, { status: 403 })

  try {
    const updated = await prisma.label.update({
      where: { id },
      data: { nom: nom.trim(), couleur, isAdult: isAdult ?? false },
    })
    return NextResponse.json(updated)
  } catch {
    return NextResponse.json({ error: 'Ce nom existe déjà.' }, { status: 409 })
  }
}

// DELETE /api/admin/labels/[id]  ^`^t supprimer un label
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id: rawId } = await params
  const id = parseInt(rawId)
  const label = await prisma.label.findUnique({ where: { id } })
  if (!label) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })
  if (label.isSystem) return NextResponse.json({ error: 'Label système non supprimable' }, { status: 403 })

  await prisma.label.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
