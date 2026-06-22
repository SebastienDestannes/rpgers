// Affiche les signalements passés de l'utilisateur connecté
'use client'

import { useEffect, useState } from 'react'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'

// Structure d'un signalement tel que renvoyé par l'API
interface Signalement {
  id: number
  type: string
  message: string
  statut: string
  reponseAdmin: string | null
  createdAt: string
  salleNom: string | null   // nom de la salle de la tablée concernée, ou null
}

// Libellés affichés pour chaque type de signalement
const typeLabels: Record<string, string> = {
  info: '💬 Info',
  demande: '🙋 Demande',
  probleme: '⚠️ Problème',
  bug: '🐛 Bug',
}

// Couleur associée à chaque statut
const statutColors: Record<string, string> = {
  nouveau: 'var(--amber)',
  lu: 'var(--blue-light)',
  traite: 'var(--green-light)',
}

// Libellé lisible pour chaque statut
const statutLabels: Record<string, string> = {
  nouveau: 'En attente',
  lu: 'Lu',
  traite: 'Traité',
}

export default function MesSignalements() {
  const [items, setItems] = useState<Signalement[]>([])
  const [loading, setLoading] = useState(true)
  // ID du signalement déplié pour voir le message complet
  const [expanded, setExpanded] = useState<number | null>(null)

  // Charge les signalements au montage du composant
  useEffect(() => {
    fetch('/api/signalements')
      .then(r => r.json())
      .then(data => {
        // Si l'API renvoie bien un tableau, on le stocke
        if (Array.isArray(data)) setItems(data)
      })
      .finally(() => setLoading(false))
  }, [])

  // Pas de signalement → on n'affiche rien du tout (section masquée)
  if (!loading && items.length === 0) return null

  return (
    <div style={{ maxWidth: '560px', marginTop: '2.5rem' }}>
      <h2 style={{ marginBottom: '1rem', fontSize: '1.1rem' }}>Mes signalements précédents</h2>

      {loading ? (
        <p className="text-muted">Chargement…</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '.75rem' }}>
          {items.map(s => {
            const isExpanded = expanded === s.id
            return (
              <div key={s.id} className="card" style={{ padding: '.85rem 1rem' }}>

                {/* Ligne d'en-tête : type / date / statut */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontSize: '.8rem' }}>
                      {typeLabels[s.type]}
                    </span>
                    <span className="text-muted" style={{ fontSize: '.75rem' }}>
                      {formatInTimeZone(new Date(s.createdAt), 'Europe/Paris', 'dd MMM yyyy HH:mm', { locale: fr })}
                    </span>
                    {/* On affiche la salle seulement si elle existe (signalement lié à une tablée) */}
                    {s.salleNom && (
                      <span className="text-muted" style={{ fontSize: '.75rem' }}>
                        · Salle {s.salleNom}
                      </span>
                    )}
                  </div>

                  {/* Badge de statut */}
                  <span style={{
                    color: statutColors[s.statut],
                    fontFamily: 'var(--font-display)',
                    fontSize: '.75rem',
                    letterSpacing: '.04em',
                    whiteSpace: 'nowrap',
                  }}>
                    {statutLabels[s.statut]}
                  </span>
                </div>

                {/* Aperçu du message (cliquable pour déplier) */}
                <p
                  onClick={() => setExpanded(isExpanded ? null : s.id)}
                  style={{
                    marginTop: '.5rem',
                    fontSize: '.9rem',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    // Si replié : on tronque à 2 lignes via CSS
                    display: '-webkit-box',
                    WebkitLineClamp: isExpanded ? undefined : 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: isExpanded ? 'visible' : 'hidden',
                    whiteSpace: isExpanded ? 'pre-wrap' : undefined,
                  }}
                >
                  {s.message}
                </p>

                {/* Bouton pour déplier/replier si le message est long */}
                {s.message.length > 100 && (
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ marginTop: '.35rem', padding: '0', fontSize: '.78rem' }}
                    onClick={() => setExpanded(isExpanded ? null : s.id)}
                  >
                    {isExpanded ? 'Réduire ▲' : 'Voir plus ▼'}
                  </button>
                )}

                {/* Réponse de l'admin, visible seulement si elle existe */}
                {s.reponseAdmin && (
                  <div style={{
                    marginTop: '.75rem',
                    padding: '.65rem .85rem',
                    background: 'var(--bg-raised)',
                    borderRadius: 'var(--radius)',
                    borderLeft: '3px solid var(--gold)',
                  }}>
                    <div style={{ fontSize: '.75rem', fontFamily: 'var(--font-display)', color: 'var(--gold)', marginBottom: '.3rem' }}>
                      Réponse des organisateurs
                    </div>
                    <p style={{ fontSize: '.88rem', whiteSpace: 'pre-wrap' }}>{s.reponseAdmin}</p>
                  </div>
                )}

              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}