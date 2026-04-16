// src/app/(app)/tables/[id]/page.tsx
import { getSession } from '@/lib/auth/session'
import prisma from '@/lib/db/prisma'
import { notFound } from 'next/navigation'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'
import RegisterButton from '@/components/RegisterButton'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

export default async function TableDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  const { id } = await params
  const tableId = parseInt(id)

  const table = await prisma.table.findUnique({
    where: { id: tableId },
    include: {
      owner: { select: { id: true, pseudo: true } },
      salle: true,
      labels: { include: { label: true } },
      registrations: {
        where: { statut: { in: ['confirmed', 'waiting'] } },
        include: { user: { select: { id: true, pseudo: true } } },
        orderBy: { registeredAt: 'asc' },
      },
    },
  })

  if (!table) notFound()

  const confirmed = table.registrations.filter(r => r.statut === 'confirmed')
  const waiting = table.registrations.filter(r => r.statut === 'waiting')
  const myReg = session
    ? table.registrations.find(r => r.user.id === session.userId)
    : null
  const isOwner = session?.userId === table.owner.id
  const isAdmin = session?.isAdmin

  const start = new Date(table.startDatetime)
  const end = new Date(table.endDatetime)

  // Durée
  const durationMs = end.getTime() - start.getTime()
  const durationH = Math.floor(durationMs / 3600000)
  const durationMin = Math.floor((durationMs % 3600000) / 60000)
  const durationLabel = durationMin > 0 ? `${durationH}h${String(durationMin).padStart(2, '0')}` : `${durationH}h`

  return (
    <>
      <div className="page-header">
        <div className="page-header-inner">
          <div>
            <div style={{ marginBottom: '.5rem' }}>
              <Link href="/" className="text-muted text-sm">← Toutes les tablées</Link>
            </div>
            <h1>{table.titre}</h1>
            <p className="text-muted" style={{ marginTop: '.3rem' }}>
              {table.systemeJeu} — MJ : {table.owner.pseudo}
            </p>
          </div>
          {(isOwner || isAdmin) && (
            <Link href={`/tables/${table.id}/edit`} className="btn btn-outline">
              Modifier
            </Link>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '2rem', alignItems: 'start' }}>
        {/* Colonne principale */}
        <div>
          {/* Labels */}
          {table.labels.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {table.labels.map(({ label }) => (
                <span
                  key={label.id}
                  className="badge"
                  style={{ color: label.couleur, borderColor: label.couleur + '55', background: label.couleur + '18' }}
                >
                  {label.nom}
                </span>
              ))}
            </div>
          )}

          {/* Description */}
          <div className="card mb-2">
            <h2 style={{ fontSize: '1rem', marginBottom: '.75rem' }}>Description</h2>
            <p style={{ lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{table.description}</p>
          </div>

          {/* Joueurs confirmés */}
          <div className="card mb-2">
            <h2 style={{ fontSize: '1rem', marginBottom: '.75rem' }}>
              Joueurs ({confirmed.length}/{table.maxPlayers})
            </h2>
            {confirmed.length === 0 ? (
              <p className="text-muted text-sm">Aucun joueur inscrit pour l&apos;instant.</p>
            ) : (
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '.4rem' }}>
                {confirmed.map(r => (
                  <li key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '.5rem', fontSize: '.95rem' }}>
                    <span style={{ color: 'var(--green-light)' }}>✓</span>
                    <span>{r.user.pseudo}</span>
                    {r.user.id === table.owner.id && (
                      <span className="badge" style={{ fontSize: '.7rem', color: 'var(--gold)', borderColor: 'var(--gold-dark)', background: 'rgba(201,145,74,.1)' }}>MJ</span>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {waiting.length > 0 && (
              <>
                <hr className="divider" />
                <h3 style={{ fontSize: '.85rem', color: 'var(--text-muted)', marginBottom: '.5rem', fontFamily: 'var(--font-display)', letterSpacing: '.04em' }}>
                  Liste d&apos;attente ({waiting.length}/3)
                </h3>
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '.4rem' }}>
                  {waiting.map((r, i) => (
                    <li key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '.5rem', fontSize: '.9rem', color: 'var(--text-muted)' }}>
                      <span>{i + 1}.</span>
                      <span>{r.user.pseudo}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>

        {/* Colonne latérale */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Infos */}
          <div className="card">
            <h2 style={{ fontSize: '1rem', marginBottom: '1rem' }}>Informations</h2>
            <dl style={{ display: 'flex', flexDirection: 'column', gap: '.75rem' }}>
              <div>
                <dt style={{ fontSize: '.75rem', fontFamily: 'var(--font-display)', letterSpacing: '.06em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '.2rem' }}>
                  Début
                </dt>
                <dd>{formatInTimeZone(start, 'Europe/Paris', 'EEEE dd MMMM à HH:mm', { locale: fr })}</dd>
              </div>
              <div>
                <dt style={{ fontSize: '.75rem', fontFamily: 'var(--font-display)', letterSpacing: '.06em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '.2rem' }}>
                  Fin
                </dt>
                <dd>{formatInTimeZone(end, 'Europe/Paris', 'EEEE dd MMMM à HH:mm', { locale: fr })}</dd>
              </div>
              <div>
                <dt style={{ fontSize: '.75rem', fontFamily: 'var(--font-display)', letterSpacing: '.06em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '.2rem' }}>
                  Durée
                </dt>
                <dd>{durationLabel}</dd>
              </div>
              {table.salle && (
                <div>
                  <dt style={{ fontSize: '.75rem', fontFamily: 'var(--font-display)', letterSpacing: '.06em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '.2rem' }}>
                    Salle
                  </dt>
                  <dd>{table.salle.nom}{table.salle.lieu ? ` — ${table.salle.lieu}` : ''}</dd>
                </div>
              )}
              <div>
                <dt style={{ fontSize: '.75rem', fontFamily: 'var(--font-display)', letterSpacing: '.06em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '.2rem' }}>
                  Places
                </dt>
                <dd>{confirmed.length} / {table.maxPlayers}</dd>
              </div>
            </dl>
          </div>

          {/* Bouton inscription */}
          {session && !isOwner && (
            <RegisterButton
              tableId={table.id}
              myReg={myReg ? { id: myReg.id, statut: myReg.statut } : null}
              tableStatut={table.statut}
              startDatetime={table.startDatetime.toISOString()}
            />
          )}

          {/* Owner — inscrire un joueur */}
          {(isOwner || isAdmin) && (
            <div className="card">
              <h2 style={{ fontSize: '1rem', marginBottom: '.75rem' }}>
                {isAdmin ? 'Admin — Inscrire un joueur' : 'Inscrire un joueur'}
              </h2>
              <AddPlayerForm tableId={table.id} />
            </div>
          )}
        </div>
      </div>
    </>
  )
}

// Petit formulaire inline pour inscrire un joueur par pseudo
function AddPlayerForm({ tableId }: { tableId: number }) {
  // Ce composant est server-side, on le rend client via un import séparé
  // Pour simplifier, on renvoie juste le markup — le JS sera dans un composant client
  return (
    <div id={`add-player-${tableId}`}>
      {/* Rendu par AddPlayerFormClient */}
      <AddPlayerFormClient tableId={tableId} />
    </div>
  )
}

// Import inline du composant client (Next.js permet les imports mixtes dans le même fichier)
import AddPlayerFormClient from '@/components/AddPlayerFormClient'
