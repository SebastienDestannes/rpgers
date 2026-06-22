// src/app/admin/users/page.tsx
import prisma from '@/lib/db/prisma'
import AdminUsersClient from '@/components/AdminUsersClient'

export const dynamic = 'force-dynamic'

export default async function AdminUsersPage() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'asc' },
    include: {
      _count: {
        select: {
          ownedTables: { where: { statut: { not: 'canceled' } } },
          registrations: { where: { statut: 'confirmed' } },
        },
      },
    },
  })

  return (
    <>
      <h1 style={{ marginBottom: '1.5rem' }}>Joueurs</h1>
      <AdminUsersClient users={
        users.map(
          (u: {
            id: number;
            pseudo: string;
            email: string | null;
            isAdult: boolean;
            isAdmin: boolean;
            isBanned: boolean;
            createdAt: { toISOString: () => string };
            _count: { ownedTables: number; registrations: number }
          }) => ({
        id: u.id,
        pseudo: u.pseudo,
        email: u.email,
        isAdult: u.isAdult,
        isAdmin: u.isAdmin,
        isBanned: u.isBanned,
        createdAt: u.createdAt.toISOString(),
        tablesCount: u._count.ownedTables,
        inscriptionsCount: u._count.registrations,
      }))} />
    </>
  )
}
