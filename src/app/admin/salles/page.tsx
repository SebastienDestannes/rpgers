// src/app/admin/salles/page.tsx
import prisma from '@/lib/db/prisma'
import AdminSallesClient from '@/components/AdminSallesClient'
import { convention } from '@/lib/convention'

export const dynamic = 'force-dynamic'

export default async function AdminSallesPage() {
  const salles = await prisma.salle.findMany({
    include: {
      plagesBloquees: { orderBy: { debut: 'asc' } },
      // On récupère maintenant les tables avec leurs créneaux et leur titre
      tables: {
        where: { statut: { not: 'canceled' } },
        select: { titre: true, startDatetime: true, endDatetime: true },
        orderBy: { startDatetime: 'asc' },
      },
    },
    orderBy: { nom: 'asc' },
  })

  return (
    <>
      <h1 style={{ marginBottom: '1.5rem' }}>Salles</h1>
      <AdminSallesClient
        salles={salles.map(s => ({
          ...s,
          plagesBloquees: s.plagesBloquees.map(p => ({
            ...p,
            debut: p.debut.toISOString(),
            fin: p.fin.toISOString(),
          })),
          // On sérialise les tables pour les passer au composant client (les Date → string)
          tables: s.tables.map(t => ({
            titre: t.titre,
            debut: t.startDatetime.toISOString(),
            fin: t.endDatetime.toISOString(),
          })),

        }))}
        convStart={convention.start}
        convEnd={convention.end} />
    </>
  )
}
