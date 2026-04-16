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
          ownedTables: true,
          registrations: { where: { statut: 'confirmed' } },
        },
      },
    },
  })

  return (
    <>
      <h1 style={{ marginBottom: '1.5rem' }}>Joueurs</h1>
      <AdminUsersClient users={users.map((u: { id: any; pseudo: any; email: any; isAdmin: any; isBanned: any; createdAt: { toISOString: () => any }; _count: { ownedTables: any; registrations: any } }) => ({
        id: u.id,
        pseudo: u.pseudo,
        email: u.email,
        isAdmin: u.isAdmin,
        isBanned: u.isBanned,
        createdAt: u.createdAt.toISOString(),
        tablesCount: u._count.ownedTables,
        inscriptionsCount: u._count.registrations,
      }))} />
    </>
  )
}
