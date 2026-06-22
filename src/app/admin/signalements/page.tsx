// src/app/admin/signalements/page.tsx
import prisma from '@/lib/db/prisma'
import AdminSignalementsClient from '@/components/AdminSignalementsClient'

export const dynamic = 'force-dynamic'

export default async function AdminSignalementsPage() {
  const signalements = await prisma.signalement.findMany({
    include: {
      user: { select: { id: true, pseudo: true } },
      salle: { select: { id: true, nom: true } }, // anciennement table: { select: { id: true, titre: true } }
    },
    orderBy: [{ statut: 'asc' }, { createdAt: 'desc' }],
  })

  return (
    <>
      <h1 style={{ marginBottom: '1.5rem' }}>Signalements</h1>
      <AdminSignalementsClient signalements={signalements.map(s => ({
        ...s,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      }))} />
    </>
  )
}
