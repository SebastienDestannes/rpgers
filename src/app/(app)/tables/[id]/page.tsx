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
        where: { statut: 'confirmed' },
        include: { user: { select: { id: true, pseudo: true } } },
        orderBy: { registeredAt: 'asc' },
      },
    },
  })

  if (!table) notFound()

  const confirmed = table.registrations.filter(r => r.statut === 'confirmed')
  const myReg = session
    ? table.registrations.find(r => r.user.id === session.userId)
    : null
  const isOwner = session?.userId === table.owner.id
  const isAdmin = session?.isAdmin
  // l'user est-il adulte ?
  const isAdult = session?.isAdult
  const tableIsAdultOnly = table.labels.find(t => t.label.isAdult === true)

  if (!isAdult && tableIsAdultOnly) notFound()

  const tableIsCanceled = table.statut === 'canceled'

  if (!isAdmin && tableIsCanceled) notFound()


  const start = new Date(table.startDatetime)
  const end = new Date(table.endDatetime)

  // Durée
  const durationMs = end.getTime() - start.getTime()
  const durationH = Math.floor(durationMs / 3600000)
  const durationMin = Math.floor((durationMs % 3600000) / 60000)
  const durationLabel = durationMin > 0 ? `${durationH}h${String(durationMin).padStart(2, '0')}` : `${durationH}h`

  // Badges

  // --- Calcul des statuts d'affichage (même logique que TableCard.tsx) ---
  const terminee = table.statut === 'finished'
  const isUrgent = table.statut === 'urgent'
  const isFull = table.statut === 'full'
  const annulee = tableIsCanceled // déjà calculé plus haut dans le fichier
  const maintenant = new Date()
  const aCommence = !terminee && start < maintenant // la tablée a démarré mais n'est pas encore marquée "terminée"

  const placesTenteJDR = confirmed.length >= table!.maxPlayers - table!.reservedByAdmin - table!.adminPlaces

  // Fonction qui retourne LE badge à afficher, par ordre de priorité
  function statusBadge() {
    if (annulee) return <span className="badge badge-canceled">❌ Annulée</span>
    if (isUrgent) return <span className="badge badge-urgent">🚨 Urgent</span>
    if (isFull) return <span className="badge badge-full">Complet</span>
    if (aCommence) return <span className="badge badge-full">Commencée</span>
    if (terminee) return <span className="badge badge-full">Terminée</span>

    // Cas "Places Tente JDR" : il ne reste plus que des places réservées (admin / hôte)
    if (placesTenteJDR)
      return <span className="badge badge-admin">Places Tente JDR</span>
    return <span className="badge badge-open">Ouvert</span>
  }

  return (
    <>
      <div className="page-header">
        <div className="page-header-inner">
          <div>
            <div style={{ marginBottom: '.5rem' }}>
              <Link href="/" className="text-muted text-sm">← Toutes les tablées</Link>
            </div>
            <h1>{table.titre}</h1>
            {(isOwner) && (<span
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                padding: '0.2rem 0.6rem',
                borderRadius: '999px',
                background: '#d4edda',
                color: '#155724',
              }}
            >
              {isOwner ? 'MJ' : 'Joueur·se'}
            </span>)}
            {(myReg) && (<span
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                padding: '0.2rem 0.6rem',
                borderRadius: '999px',
                background: '#d0e8ff',
                color: '#084298',
              }}
            >
              {isOwner ? 'MJ' : 'Joueur·se'}
            </span>)}
            <p className="text-muted" style={{ marginTop: '.3rem' }}>
              {table.systemeJeu} — MJ : {table.owner.pseudo}
            </p>
            <div style={{ marginTop: '.5rem' }}>
              {statusBadge()}
            </div>
          </div>
          {(isOwner || isAdmin) && (
            <Link href={`/tables/${table.id}/edit`} className="btn btn-outline">
              Modifier
            </Link>
          )}
        </div>
      </div>

      <div className="table-detail-grid">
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
            <p style={{ lineHeight: 1.7, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{table.description}</p>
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
                    {(isAdmin) && (
                      <AdminUnregisterButton tableId={tableId} user={r.user}></AdminUnregisterButton>
                    )}
                  </li>
                ))}
              </ul>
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
          {session && !isOwner && !placesTenteJDR && (
            <RegisterButton
              tableId={table.id}
              myReg={myReg ? { id: myReg.id, statut: myReg.statut } : null}
              tableStatut={table.statut}
              startDatetime={table.startDatetime.toISOString()}
            />
          )}

          {/* Admin seulement — inscrire un joueur manuellement */}
          {isAdmin && (
            <div className="card">
              <h2 style={{ fontSize: '1rem', marginBottom: '.75rem' }}>
                Admin — Inscrire un joueur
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
import AdminUnregisterButton from "@/components/AdminUnregisterButton";
