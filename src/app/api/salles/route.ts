// src/app/api/salles/route.ts
// Liste toutes les salles, triées par capacité croissante.
// Utilisé pour remplir le menu déroulant du formulaire de signalement.
import { NextResponse } from 'next/server'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export async function GET() {
  // On exige juste d'être connecté, pas besoin d'être admin pour voir la liste des salles
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const salles = await prisma.salle.findMany({
    orderBy: { capacite: 'asc' },
  })

  return NextResponse.json(salles)
}