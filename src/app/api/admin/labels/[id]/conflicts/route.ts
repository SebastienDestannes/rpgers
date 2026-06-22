// src/app/api/admin/labels/[id]/conflicts/route.ts
import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth/session'
import prisma from '@/lib/db/prisma'

// GET /api/admin/labels/[id]/conflicts — liste les conflits d'un label
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id: rawId } = await params
  const id = parseInt(rawId)

  // On cherche toutes les lignes où ce label apparaît en position A ou B
  const conflicts = await prisma.labelConflict.findMany({
    where: {
      OR: [{ labelIdA: id }, { labelIdB: id }],
    },
    include: {
      labelA: { select: { id: true, nom: true, couleur: true } },
      labelB: { select: { id: true, nom: true, couleur: true } },
    },
  })

  // On retourne toujours "l'autre label" du point de vue du label courant
  const result = conflicts.map(c => ({
    conflictId: c.id,
    otherLabel: c.labelIdA === id ? c.labelB : c.labelA,
  }))

  return NextResponse.json(result)
}

// POST /api/admin/labels/[id]/conflicts — ajouter un conflit
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id: rawId } = await params
  const id = parseInt(rawId)
  const { otherLabelId } = await req.json()

  if (!otherLabelId || otherLabelId === id)
    return NextResponse.json({ error: 'Label cible invalide' }, { status: 400 })

  // On normalise : toujours stocker le plus petit ID en position A
  // Cela garantit l'unicité même si on appelle POST depuis A vers B ou B vers A
  const [labelIdA, labelIdB] = id < otherLabelId ? [id, otherLabelId] : [otherLabelId, id]

  try {
    const conflict = await prisma.labelConflict.create({
      data: { labelIdA, labelIdB },
    })
    return NextResponse.json(conflict, { status: 201 })
  } catch {
    // Violation de la contrainte @@unique — le conflit existe déjà
    return NextResponse.json({ error: 'Ce conflit existe déjà.' }, { status: 409 })
  }
}

// DELETE /api/admin/labels/[id]/conflicts/[conflictId] serait plus REST,
// mais pour rester simple on passe conflictId dans le body
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { conflictId } = await req.json()

  // Vérifier que le conflit appartient bien à ce label (sécurité)
  const { id: rawId } = await params
  const id = parseInt(rawId)

  const conflict = await prisma.labelConflict.findUnique({ where: { id: conflictId } })
  if (!conflict) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })
  if (conflict.labelIdA !== id && conflict.labelIdB !== id)
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  await prisma.labelConflict.delete({ where: { id: conflictId } })
  return NextResponse.json({ ok: true })
}