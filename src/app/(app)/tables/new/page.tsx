// src/app/(app)/tables/new/page.tsx
import prisma from '@/lib/db/prisma'
import CreateTableForm from '@/components/CreateTableForm'
import { convention } from '@/lib/convention'
import { getSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export default async function NewTablePage() {
  const session = await getSession()
  // On récupère les labels ET leurs conflits en une seule requête
  const labels = await prisma.label.findMany({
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
  })

  // On normalise : chaque label porte une liste plate des IDs avec lesquels il conflicte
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
  return (
    <>
      <div className="page-header">
        <h1>Proposer une tablée</h1>
        <p className="text-muted" style={{ marginTop: '.4rem' }}>
          Convention du {convention.start.toLocaleDateString('fr-FR')} au {convention.end.toLocaleDateString('fr-FR')}
        </p>
      </div>

      <div style={{ maxWidth: '640px' }}>
        <CreateTableForm
          labels={labelsAvecConflits}
          conventionStart={convention.start.toISOString()}
          conventionEnd={convention.end.toISOString()}
          isAdmin={session?.isAdmin ?? false}
        />
      </div>
    </>
  )
}
