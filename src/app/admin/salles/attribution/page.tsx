// src/app/admin/salles/attribution/page.tsx
import AdminAttributionClient from '@/components/AdminAttributionClient'
import prisma from '@/lib/db/prisma'
export const dynamic = 'force-dynamic'

export default async function AdminAttributionPage() {
  const [tables, salles] = await Promise.all([
    prisma.table.findMany({
      where: { statut: { not: 'canceled' } },
      include: { salle: true, owner: { select: { pseudo: true } } },
      orderBy: { startDatetime: 'asc' },
    }),
    prisma.salle.findMany({ orderBy: { nom: 'asc' } }),
  ])
  return (
    <>
      <h1 style={{ marginBottom: '1.5rem' }}>Attribution des salles</h1>
      <AdminAttributionClient
        tables={tables.map(t => ({
          id: t.id,
          titre: t.titre,
          debut: t.startDatetime.toISOString(),
          fin: t.endDatetime.toISOString(),
          createur: t.owner.pseudo,
          maxPlayers: t.maxPlayers,
          salleId: t.salleId ?? null,
          salleNom: t.salle?.nom ?? null,
        }))}
        salles={salles.map(s => ({ id: s.id, nom: s.nom, capacite: s.capacite ?? null }))}
      />
    </>
  )
}