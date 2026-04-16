'use client'
// src/components/CreateTableForm.tsx

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'

interface Label { id: number; nom: string; couleur: string; isSystem: boolean }
interface UserResult { id: number; pseudo: string }

interface Props {
  labels: Label[]
  conventionStart: string
  conventionEnd: string
}

export default function CreateTableForm({ labels, conventionStart, conventionEnd }: Props) {
  const router = useRouter()

  const convStart = new Date(conventionStart)
  const convEnd = new Date(conventionEnd)

  function toDatetimeLocal(d: Date) {
    return formatInTimeZone(d, 'Europe/Paris', "yyyy-MM-dd'T'HH:mm", { locale: fr })
  }

  const [titre, setTitre] = useState('')
  const [description, setDescription] = useState('')
  const [systemeJeu, setSystemeJeu] = useState('')
  const [startDatetime, setStartDatetime] = useState(toDatetimeLocal(convStart))
  const [endDatetime, setEndDatetime] = useState('')
  const [maxPlayers, setMaxPlayers] = useState(4)
  const [reservedByHost, setReservedByHost] = useState(0)
  const [selectedLabels, setSelectedLabels] = useState<number[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Invitations
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<UserResult[]>([])
  const [invitedUsers, setInvitedUsers] = useState<UserResult[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Calcul adminPlaces et places publiques
  const adminPlaces = Math.max(0, Math.min(2, maxPlayers - reservedByHost))
  const publicPlaces = Math.max(0, maxPlayers - reservedByHost - adminPlaces)

  // Recherche utilisateurs avec debounce
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (searchQuery.length < 2) { setSearchResults([]); return }

    debounceRef.current = setTimeout(async () => {
      setSearchLoading(true)
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(searchQuery)}`)
        const data = await res.json()
        // Exclure les déjà invités
        setSearchResults(
          data.filter((u: UserResult) => !invitedUsers.find(i => i.id === u.id))
        )
      } catch {
        setSearchResults([])
      } finally {
        setSearchLoading(false)
      }
    }, 300)
  }, [searchQuery, invitedUsers])

  // Fermer le dropdown en cliquant ailleurs
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchResults([])
        setSearchQuery('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  function addInvite(user: UserResult) {
    if (invitedUsers.length >= reservedByHost) return // ne peut pas inviter plus que ses places réservées
    setInvitedUsers(prev => [...prev, user])
    setSearchQuery('')
    setSearchResults([])
  }

  function removeInvite(id: number) {
    setInvitedUsers(prev => prev.filter(u => u.id !== id))
  }

  function toggleLabel(id: number) {
    setSelectedLabels(prev =>
      prev.includes(id) ? prev.filter(l => l !== id) : [...prev, id]
    )
  }

  async function handleSubmit(e: React.FormEvent, forceDropWaitings = false) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/tables', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(forceDropWaitings ? { 'x-force-drop-waitings': 'true' } : {}),
        },
        body: JSON.stringify({
          titre,
          description,
          systemeJeu,
          startDatetime: new Date(startDatetime).toISOString(),
          endDatetime: new Date(endDatetime).toISOString(),
          maxPlayers,
          reservedByHost,
          adminPlaces,
          invitedUserIds: invitedUsers.map(u => u.id),
          labelIds: selectedLabels,
        }),
      })
      const data = await res.json()

      if (res.status === 409 && data.waitingConflicts) {
        const names = data.waitingConflicts.map((c: { tableTitre: string }) => c.tableTitre).join(', ')
        const ok = confirm(
          `Tu as une place en attente sur : ${names}\n\nCréer cette tablée annulera cette attente. Confirmer ?`
        )
        if (ok) {
          const fakeEvent = { preventDefault: () => { } } as React.FormEvent
          await handleSubmit(fakeEvent, true)
        }
        return
      }

      if (!res.ok) {
        setError(data.message || data.error || 'Erreur inconnue');
        return
      }
      router.push(`/tables/${data.id}`)
    } catch {
      setError('Erreur réseau.')
    } finally {
      setLoading(false)
    }
  }

  const playerLabels = labels.filter(l => !l.isSystem)

  return (
    <form onSubmit={handleSubmit} className="card">
      <div className="form-group">
        <label>Titre de la partie *</label>
        <input
          type="text"
          value={titre}
          onChange={e => setTitre(e.target.value)}
          placeholder="Ex: La crypte de l'Oubli"
          required
          maxLength={100}
        />
      </div>

      <div className="form-group">
        <label>Système de jeu *</label>
        <input
          type="text"
          value={systemeJeu}
          onChange={e => setSystemeJeu(e.target.value)}
          placeholder="Ex: D&D 5e, Pathfinder, Call of Cthulhu…"
          required
          maxLength={100}
        />
      </div>

      <div className="form-group">
        <label>Description *</label>
        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Décris ta partie, l'ambiance, le niveau requis…"
          required
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <div className="form-group">
          <label>Début *</label>
          <input
            type="datetime-local"
            value={startDatetime}
            onChange={e => setStartDatetime(e.target.value)}
            min={toDatetimeLocal(convStart)}
            max={toDatetimeLocal(convEnd)}
            required
          />
        </div>
        <div className="form-group">
          <label>Fin *</label>
          <input
            type="datetime-local"
            value={endDatetime}
            onChange={e => setEndDatetime(e.target.value)}
            min={startDatetime}
            max={toDatetimeLocal(convEnd)}
            required
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <div className="form-group">
          <label>Nombre de places *</label>
          <input
            type="number"
            value={maxPlayers}
            onChange={e => {
              const val = parseInt(e.target.value)
              setMaxPlayers(val)
              // Ajuster reservedByHost si nécessaire
              if (reservedByHost > val) setReservedByHost(val)
            }}
            min={2}
            max={20}
            required
          />
        </div>
        <div className="form-group">
          <label>Places réservées pour vos amis</label>
          <input
            type="number"
            value={reservedByHost}
            onChange={e => {
              const val = parseInt(e.target.value) || 0
              setReservedByHost(Math.min(val, maxPlayers))
              // Retirer des invités si on réduit les places réservées
              if (val < invitedUsers.length) {
                setInvitedUsers(prev => prev.slice(0, val))
              }
            }}
            min={0}
            max={maxPlayers}
          />
          <span className="form-hint">Places que vous gérez vous-même</span>
        </div>
      </div>

      {/* Résumé des places */}
      <div className="form-hint" style={{
        background: 'var(--color-surface-alt, #f5f5f5)',
        borderRadius: '6px',
        padding: '.6rem 1rem',
        marginBottom: '.5rem',
        fontSize: '.85rem',
        display: 'flex',
        gap: '1.5rem',
        flexWrap: 'wrap',
      }}>
        <span>🎲 <strong>{publicPlaces}</strong> place{publicPlaces > 1 ? 's' : ''} publique{publicPlaces > 1 ? 's' : ''}</span>
        {reservedByHost > 0 && (
          <span>🔒 <strong>{reservedByHost}</strong> réservée{reservedByHost > 1 ? 's' : ''} hôte</span>
        )}
        {adminPlaces > 0 && (
          <span>⚙️ <strong>{adminPlaces}</strong> réservée{adminPlaces > 1 ? 's' : ''} admin</span>
        )}
        <span style={{ color: 'var(--color-muted, #888)' }}>= {maxPlayers} au total</span>
      </div>

      {/* Invitations */}
      {reservedByHost > 0 && (
        <div className="form-group" ref={searchRef} style={{ position: 'relative' }}>
          <label>
            Inviter vos amis{' '}
            <span className="form-hint" style={{ fontWeight: 'normal' }}>
              ({invitedUsers.length}/{reservedByHost} place{reservedByHost > 1 ? 's' : ''} réservée{reservedByHost > 1 ? 's' : ''})
            </span>
          </label>

          {/* Chips des invités */}
          {invitedUsers.length > 0 && (
            <div className="flex flex-wrap gap-1" style={{ marginBottom: '.5rem' }}>
              {invitedUsers.map(u => (
                <span
                  key={u.id}
                  className="badge"
                  style={{ display: 'flex', alignItems: 'center', gap: '.3rem', padding: '.25rem .6rem' }}
                >
                  🎲 {u.pseudo}
                  <button
                    type="button"
                    onClick={() => removeInvite(u.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, lineHeight: 1 }}
                    aria-label={`Retirer ${u.pseudo}`}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Champ de recherche — masqué si toutes les places réservées sont remplies */}
          {invitedUsers.length < reservedByHost && (
            <>
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Rechercher un pseudo…"
                autoComplete="off"
              />
              {/* Dropdown résultats */}
              {(searchResults.length > 0 || searchLoading) && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  background: 'var(--color-surface, #fff)',
                  border: '1px solid var(--color-border, #ddd)',
                  borderRadius: '6px',
                  boxShadow: '0 4px 12px rgba(0,0,0,.1)',
                  zIndex: 10,
                  overflow: 'hidden',
                }}>
                  {searchLoading && (
                    <div style={{ padding: '.6rem 1rem', color: 'var(--color-muted, #888)', fontSize: '.85rem' }}>
                      Recherche…
                    </div>
                  )}
                  {!searchLoading && searchResults.map(u => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => addInvite(u)}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        padding: '.6rem 1rem',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '.9rem',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-surface-alt, #f5f5f5)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                    >
                      🎲 {u.pseudo}
                    </button>
                  ))}
                  {!searchLoading && searchResults.length === 0 && searchQuery.length >= 2 && (
                    <div style={{ padding: '.6rem 1rem', color: 'var(--color-muted, #888)', fontSize: '.85rem' }}>
                      Aucun joueur trouvé
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Labels */}
      {playerLabels.length > 0 && (
        <div className="form-group">
          <label>Labels</label>
          <div className="flex flex-wrap gap-1" style={{ marginTop: '.25rem' }}>
            {playerLabels.map(label => {
              const selected = selectedLabels.includes(label.id)
              return (
                <button
                  key={label.id}
                  type="button"
                  onClick={() => toggleLabel(label.id)}
                  className="badge"
                  style={{
                    cursor: 'pointer',
                    color: label.couleur,
                    borderColor: label.couleur + (selected ? 'cc' : '44'),
                    background: selected ? label.couleur + '33' : label.couleur + '11',
                    transition: 'all .15s',
                    fontSize: '.8rem',
                    padding: '.25rem .7rem',
                  }}
                >
                  {selected ? '✓ ' : ''}{label.nom}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {error && <p className="form-error mb-2">{error}</p>}

      <div className="flex gap-2 mt-2">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => router.back()}
        >
          Annuler
        </button>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Création…' : 'Créer la tablée'}
        </button>
      </div>
    </form>
  )
}