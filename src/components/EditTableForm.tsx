'use client'
// src/components/EditTableForm.tsx

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'

interface Label { id: number; nom: string; couleur: string; isSystem: boolean }
interface Salle { id: number; nom: string; lieu: string | null }

interface TableData {
  id: number
  titre: string
  description: string
  systemeJeu: string
  startDatetime: string
  endDatetime: string
  maxPlayers: number
  reservedByHost: number
  labelIds: number[]
  salleId: number | null
}

interface Props {
  table: TableData
  labels: Label[]
  salles: Salle[]
  isAdmin: boolean
  isOwner: boolean
  conventionStart: string
  conventionEnd: string
}

export default function EditTableForm({ table, labels, salles, isAdmin, isOwner, conventionStart, conventionEnd }: Props) {
  const router = useRouter()

  const convStart = new Date(conventionStart)
  const convEnd = new Date(conventionEnd)

  function toDatetimeLocal(d: Date) {
    return formatInTimeZone(d, 'Europe/Paris', "yyyy-MM-dd'T'HH:mm", { locale: fr })
  }

  const [titre, setTitre] = useState(table.titre)
  const [description, setDescription] = useState(table.description)
  const [systemeJeu, setSystemeJeu] = useState(table.systemeJeu)
  const [startDatetime, setStartDatetime] = useState(toDatetimeLocal(new Date(table.startDatetime)))
  const [endDatetime, setEndDatetime] = useState(toDatetimeLocal(new Date(table.endDatetime)))
  const [maxPlayers, setMaxPlayers] = useState(table.maxPlayers)
  const [reservedByHost, setReservedByHost] = useState(table.reservedByHost)
  const [selectedLabels, setSelectedLabels] = useState<number[]>(table.labelIds)
  const [salleId, setSalleId] = useState<number | null>(table.salleId)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [salleConflict, setSalleConflict] = useState<string | null>(null)

  const adminPlaces = Math.max(0, Math.min(2, maxPlayers - reservedByHost))
  const publicPlaces = Math.max(0, maxPlayers - reservedByHost - adminPlaces)

  function toggleLabel(id: number) {
    setSelectedLabels(prev =>
      prev.includes(id) ? prev.filter(l => l !== id) : [...prev, id]
    )
  }

  async function handleSubmit(e: React.FormEvent, forceAssign = false) {
    e.preventDefault()
    setError('')
    setSalleConflict(null)
    setLoading(true)

    try {
      const res = await fetch(`/api/tables/${table.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(forceAssign ? { 'x-force-salle': 'true' } : {}),
        },
        body: JSON.stringify({
          titre,
          description,
          systemeJeu,
          startDatetime: new Date(startDatetime).toISOString(),
          endDatetime: new Date(endDatetime).toISOString(),
          maxPlayers,
          reservedByHost,
          labelIds: selectedLabels,
          salleId,
        }),
      })
      const data = await res.json()

      if (res.status === 409 && data.salleConflict) {
        setSalleConflict(data.salleConflict)
        return
      }
      if (!res.ok) {
        setError(data.message || data.error || 'Erreur inconnue')
        return
      }
      router.push(`/tables/${table.id}`)
      router.refresh()
    } catch {
      setError('Erreur réseau.')
    } finally {
      setLoading(false)
    }
  }

  async function handleCancel() {
    setError('')
    setLoading(true)
    try {
      const res = await fetch(`/api/tables/${table.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) { setError(data.error || 'Erreur inconnue'); return }
      router.push('/')
      router.refresh()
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
          required
          maxLength={100}
        />
      </div>

      <div className="form-group">
        <label>Description *</label>
        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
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
            }}
            min={0}
            max={maxPlayers}
          />
          <span className="form-hint">Places que vous gérez vous-même</span>
        </div>
      </div>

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

      {isAdmin && (
        <div className="form-group">
          <label>Salle attribuée</label>
          <select
            value={salleId ?? ''}
            onChange={e => {
              setSalleId(e.target.value ? parseInt(e.target.value) : null)
              setSalleConflict(null)
            }}
          >
            <option value="">— Non attribuée —</option>
            {salles.map(s => (
              <option key={s.id} value={s.id}>
                {s.nom}{s.lieu ? ` · ${s.lieu}` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {salleConflict && (
        <div className="form-hint" style={{
          background: 'var(--color-warning-bg, #fff3cd)',
          border: '1px solid var(--color-warning, #ffc107)',
          borderRadius: '6px',
          padding: '.75rem 1rem',
          marginBottom: '.5rem',
        }}>
          <p>⚠️ Cette salle est déjà occupée par <strong>« {salleConflict} »</strong> sur ce créneau.</p>
          <div className="flex gap-2" style={{ marginTop: '.5rem' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setSalleConflict(null)}>
              Annuler
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={(e) => handleSubmit(e as any, true)}
            >
              Forcer l'assignation
            </button>
          </div>
        </div>
      )}

      {error && <p className="form-error mb-2">{error}</p>}

      <div className="flex gap-2 mt-2" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => router.back()}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Enregistrement…' : 'Enregistrer les modifications'}
          </button>
        </div>

        {(isAdmin || isOwner) && !confirmCancel && (
          <button type="button" className="btn btn-danger" onClick={() => setConfirmCancel(true)}>
            Annuler la tablée
          </button>
        )}

        {(isAdmin || isOwner) && confirmCancel && (
          <div className="flex gap-2" style={{ alignItems: 'center' }}>
            <span style={{ fontSize: '.9rem', color: 'var(--color-danger, #c00)' }}>
              Confirmer l'annulation ?
            </span>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmCancel(false)}>
              Non
            </button>
            <button type="button" className="btn btn-danger" disabled={loading} onClick={handleCancel}>
              Oui, annuler
            </button>
          </div>
        )}
      </div>
    </form>
  )
}