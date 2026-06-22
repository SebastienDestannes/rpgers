// src/app/tables/[id]/edit/page.tsx
import { notFound, redirect } from 'next/navigation'
import prisma from '@/lib/db/prisma'
import { getSession } from '@/lib/auth/session'
import { convention } from '@/lib/convention'
import EditTableForm from '@/components/EditTableForm'

export default async function EditTablePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const tableId = parseInt(id)
  const session = await getSession()
  if (!session) redirect('/login')

  const [table, labels, salles] = await Promise.all([
    prisma.table.findUnique({
      where: { id: tableId },
      include: {
        labels: { include: { label: true } },
        registrations: {
          where: { statut: 'confirmed' },
          include: { user: { select: { id: true, pseudo: true } } },
        },
      },
    }),
    prisma.label.findMany({
      where: {
        isSystem: false,
        // On masque les labels adultes aux utilisateurs non-majeurs
        ...(session?.isAdult ? {} : { isAdult: false }),
      },
      orderBy: { nom: 'asc' },
      include: {
        conflictsAsA: { select: { id: true, labelIdB: true } },
        conflictsAsB: { select: { id: true, labelIdA: true } },
      },
    }),
    prisma.salle.findMany({ orderBy: { nom: 'asc' } }),
  ])

  const labelsAvecConflits = labels.map(l => ({
    id: l.id,
    nom: l.nom,
    couleur: l.couleur,
    isSystem: l.isSystem,
    conflictsWith: [
      ...l.conflictsAsA.map(c => c.labelIdB),
      ...l.conflictsAsB.map(c => c.labelIdA),
    ],
  }))

  if (!table) notFound()

  if (table.ownerId !== session.userId && !session.isAdmin) {
    redirect(`/tables/${tableId}`)
  }

  if (table.statut === 'canceled' || table.statut === 'finished') {
    redirect(`/tables/${tableId}`)
  }

  return (
    <main className="container" style={{ maxWidth: 680, margin: '2rem auto', padding: '0 1rem' }}>
      <h1 className="page-title">Modifier la tablée</h1>
      <EditTableForm
        table={{
          id: table.id,
          titre: table.titre,
          description: table.description,
          systemeJeu: table.systemeJeu,
          startDatetime: table.startDatetime.toISOString(),
          endDatetime: table.endDatetime.toISOString(),
          maxPlayers: table.maxPlayers,
          reservedByAdmin: table.reservedByAdmin,
          labelIds: table.labels.map((l: { labelId: any }) => l.labelId),
          salleId: table.salleId,
        }}
        labels={labelsAvecConflits}
        salles={salles}
        isAdmin={session.isAdmin}
        isOwner={table.ownerId === session.userId}
        conventionStart={convention.start.toISOString()}
        conventionEnd={convention.end.toISOString()}
      />
    </main>
  )
}