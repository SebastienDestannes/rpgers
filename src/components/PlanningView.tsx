// src/components/PlanningView.tsx
// Composant réutilisable : affiche le planning d'un utilisateur donné
// Utilisé à la fois par /planning (user connecté) et /admin/users/[id]/planning (admin)

import Link from 'next/link'
import prisma from '@/lib/db/prisma'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'

interface Props {
  userId: number
  pseudo: string  // Affiché dans le titre "Planning de X"
}

export default async function PlanningView({ userId, pseudo }: Props) {
  // ── Récupère toutes les tablées non annulées où l'utilisateur est MJ OU joueur·se confirmé·e ──
  const tables = await prisma.table.findMany({
    where: {
      statut: { not: 'canceled' },
      OR: [
        { ownerId: userId },
        {
          registrations: {
            some: { userId, statut: 'confirmed' },
          },
        },
      ],
    },
    include: {
      salle: { select: { nom: true, lieu: true } },
    },
    orderBy: { startDatetime: 'asc' },
  })

  return (
    <div style={{ maxWidth: '720px', margin: '0 auto', padding: '2rem 1rem' }}>
      <h1>Planning de {pseudo}</h1>

      {tables.length === 0 ? (
        <p style={{ color: 'var(--text-muted, #888)', marginTop: '2rem' }}>
          Aucune tablée pour le moment.
        </p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {tables.map((table) => {
            const isMJ = table.ownerId === userId

            const heureDebut = formatInTimeZone(
              table.startDatetime,
              'Europe/Paris',
              'EEEE d MMMM · HH:mm',
              { locale: fr }
            )

            return (
              <li
                key={table.id}
                style={{
                  border: '1px solid var(--border, #ddd)',
                  borderRadius: '8px',
                  padding: '1rem 1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted, #888)' }}>
                    {heureDebut}
                  </span>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      padding: '0.2rem 0.6rem',
                      borderRadius: '999px',
                      background: isMJ ? '#d4edda' : '#d0e8ff',
                      color: isMJ ? '#155724' : '#084298',
                    }}
                  >
                    {isMJ ? 'MJ' : 'Joueur·se'}
                  </span>
                </div>

                <Link
                  href={`/tables/${table.id}`}
                  style={{ fontWeight: 600, fontSize: '1.05rem', textDecoration: 'none', color: 'inherit' }}
                >
                  {table.titre}
                </Link>

                {table.salle ? (
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted, #666)' }}>
                    📍 {table.salle.nom}{table.salle.lieu ? ` — ${table.salle.lieu}` : ''}
                  </span>
                ) : (
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted, #aaa)' }}>
                    Salle non assignée
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}