// src/app/admin/salles/page.tsx
import prisma from '@/lib/db/prisma'
import AdminSallesClient from '@/components/AdminSallesClient'

export const dynamic = 'force-dynamic'

export default async function AdminSallesPage() {
  const salles = await prisma.salle.findMany({
    include: {
      plagesBloquees: { orderBy: { debut: 'asc' } },
      _count: { select: { tables: { where: { statut: { not: 'canceled' } } } } },
    },
    orderBy: { nom: 'asc' },
  })

  return (
    <>
      <h1 style={{ marginBottom: '1.5rem' }}>Salles</h1>
      <AdminSallesClient salles={salles.map(s => ({
        ...s,
        plagesBloquees: s.plagesBloquees.map(p => ({
          ...p,
          debut: p.debut.toISOString(),
          fin: p.fin.toISOString(),
        })),
        tablesCount: s._count.tables,
      }))} />
    </>
  )
}
