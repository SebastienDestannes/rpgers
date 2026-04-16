// src/app/admin/page.tsx
import prisma from '@/lib/db/prisma'
import Link from 'next/link'
import { convention } from '@/lib/convention'

export const dynamic = 'force-dynamic'

export default async function AdminDashboard() {
  const [users, tables, signalements] = await Promise.all([
    prisma.user.count(),
    prisma.table.count({ where: { statut: { not: 'canceled' } } }),
    prisma.signalement.count({ where: { statut: 'nouveau' } }),
  ])

  const urgentTables = await prisma.table.findMany({
    where: { statut: 'urgent' },
    include: {
      owner: { select: { pseudo: true } },
      salle: { select: { nom: true } },
    },
    orderBy: { startDatetime: 'asc' },
  })

  return (
    <>
      <div style={{ marginBottom: '2rem' }}>
        <h1>Tableau de bord</h1>
        <p className="text-muted" style={{ marginTop: '.3rem' }}>{convention.name}</p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
        {[
          { label: 'Joueurs', value: users, href: '/admin/users', icon: '👤' },
          { label: 'Tablées actives', value: tables, href: '/', icon: '🎲' },
          { label: 'Signalements non lus', value: signalements, href: '/admin/signalements', icon: '📨', alert: signalements > 0 },
        ].map(stat => (
          <Link key={stat.label} href={stat.href} style={{ textDecoration: 'none' }}>
            <div className="card" style={{ textAlign: 'center', cursor: 'pointer' }}>
              <div style={{ fontSize: '1.5rem', marginBottom: '.5rem' }}>{stat.icon}</div>
              <div style={{
                fontFamily: 'var(--font-display)',
                fontSize: '2rem',
                color: stat.alert ? 'var(--amber)' : 'var(--gold-light)',
              }}>
                {stat.value}
              </div>
              <div className="text-muted text-sm">{stat.label}</div>
            </div>
          </Link>
        ))}
      </div>

      {/* Tables urgentes */}
      {urgentTables.length > 0 && (
        <div className="card">
          <h2 style={{ fontSize: '1rem', marginBottom: '1rem' }}>🚨 Tables en urgence</h2>
          <table className="data-table">
            <thead>
              <tr>
                <th>Titre</th>
                <th>MJ</th>
                <th>Salle</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {urgentTables.map(t => (
                <tr key={t.id}>
                  <td>{t.titre}</td>
                  <td>{t.owner.pseudo}</td>
                  <td>{t.salle?.nom ?? '—'}</td>
                  <td>
                    <Link href={`/tables/${t.id}`} className="btn btn-ghost btn-sm">
                      Voir
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
