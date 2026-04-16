// src/app/(app)/tables/new/page.tsx
import prisma from '@/lib/db/prisma'
import CreateTableForm from '@/components/CreateTableForm'
import { convention } from '@/lib/convention'

export const dynamic = 'force-dynamic'

export default async function NewTablePage() {
  const labels = await prisma.label.findMany({ orderBy: { nom: 'asc' } })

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
          labels={labels}
          conventionStart={convention.start.toISOString()}
          conventionEnd={convention.end.toISOString()}
        />
      </div>
    </>
  )
}
