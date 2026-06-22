// src/components/EditTableForm.tsx
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'
import DateTimeGrid from '@/components/DateTimeGrid'
import LabelSelector from '@/components/LabelSelector'
import { Toast, useToast } from '@/components/Toast'
import { getActiveConflicts } from '@/lib/business/labelConflicts'
import { containsBadWord } from '@/lib/business/badWord'

interface Label {
  id: number
  nom: string
  couleur: string
  isSystem: boolean
  conflictsWith: number[]
}
interface Salle { id: number; nom: string; lieu: string | null }

interface TableData {
  id: number
  titre: string
  description: string
  systemeJeu: string
  startDatetime: string
  endDatetime: string
  maxPlayers: number
  reservedByAdmin: number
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
  const { toast, showToast, closeToast } = useToast()

  const convStart = new Date(conventionStart)
  const convEnd = new Date(conventionEnd)

  const [titre, setTitre] = useState(table.titre)
  const [description, setDescription] = useState(table.description)
  const [systemeJeu, setSystemeJeu] = useState(table.systemeJeu)
  const [startDay, setStartDay] = useState(formatInTimeZone(new Date(table.startDatetime), 'Europe/Paris', 'yyyy-MM-dd', { locale: fr }))
  const [startTime, setStartTime] = useState(formatInTimeZone(new Date(table.startDatetime), 'Europe/Paris', 'HH:mm', { locale: fr }))
  const [endDay, setEndDay] = useState(formatInTimeZone(new Date(table.endDatetime), 'Europe/Paris', 'yyyy-MM-dd', { locale: fr }))
  const [endTime, setEndTime] = useState(formatInTimeZone(new Date(table.endDatetime), 'Europe/Paris', 'HH:mm', { locale: fr }))
  const [maxPlayers, setMaxPlayers] = useState(table.maxPlayers)
  const [reservedByAdmin, setReservedByAdmin] = useState(table.reservedByAdmin)
  const [selectedLabels, setSelectedLabels] = useState<number[]>(table.labelIds)
  const [salleId, setSalleId] = useState<number | null>(table.salleId)
  const [loading, setLoading] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [salleConflict, setSalleConflict] = useState<string | null>(null)

  const adminPlaces = 2
  const publicPlaces = Math.max(0, maxPlayers - reservedByAdmin - adminPlaces)
  const playerLabels = labels.filter(l => !l.isSystem)
  const activeConflicts = getActiveConflicts(selectedLabels, playerLabels)

  function toggleLabel(id: number) {
    setSelectedLabels(prev =>
      prev.includes(id) ? prev.filter(l => l !== id) : [...prev, id]
    )
  }

  function handleStartDayChange(newStartDay: string) {
    setStartDay(newStartDay)
    if (endDay == '' || endDay.localeCompare(newStartDay) < 0) {
      setEndDay(newStartDay)
    }
  }

  async function handleSubmit(e: React.FormEvent, forceAssign = false) {
    e.preventDefault()

    const motTrouveDansTitre = containsBadWord(titre, true)
    if (motTrouveDansTitre) {
      showToast(`Le titre contient un mot interdit : "${motTrouveDansTitre}"`)
      return
    }
    const motTrouveDansDescription = containsBadWord(description, true)
    if (motTrouveDansDescription) {
      showToast(`La description contient un mot interdit : "${motTrouveDansDescription}"`)
      return
    }
    if (activeConflicts.length > 0) {
      showToast(
        `Labels incompatibles : ${activeConflicts.map(c => `"${c.labelA}" et "${c.labelB}"`).join(', ')}`
      )
      setLoading(false)
      return
    }
    setSalleConflict(null)
    setLoading(true)
    const startDatetime = new Date(`${startDay}T${startTime}:00`)
    const endDatetime = new Date(`${endDay}T${endTime}:00`)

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
          reservedByAdmin,
          labelIds: selectedLabels,
          salleId,
        }),
      })
      const data = await res.json()

      if (res.status === 409 && data.salleConflict) {
        setSalleConflict(data.message)
        return
      }
      if (!res.ok) {
        showToast(data.message || data.error || 'Erreur inconnue')
        return
      }
      router.push(`/tables/${table.id}`)
      router.refresh()
    } catch {
      showToast('Erreur réseau.')
    } finally {
      setLoading(false)
    }
  }

  async function handleCancel() {
    if (activeConflicts.length > 0) {
      showToast(
        `Labels incompatibles : ${activeConflicts.map(c => `"${c.labelA}" et "${c.labelB}"`).join(', ')}`
      )
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`/api/tables/${table.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) { showToast(data.error || 'Erreur inconnue'); return }
      router.push('/')
      router.refresh()
    } catch {
      showToast('Erreur réseau.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={closeToast} />
      )}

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

        <DateTimeGrid
          convStart={convStart}
          convEnd={convEnd}
          startDay={startDay}
          startTime={startTime}
          endDay={endDay}
          endTime={endTime}
          onStartDayChange={handleStartDayChange}
          onStartTimeChange={setStartTime}
          onEndDayChange={setEndDay}
          onEndTimeChange={setEndTime}
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(14.5em, 1fr))', gap: '1rem' }}>
          <div className="form-group">
            <label>Nombre de places *</label>
            <input
              type="number"
              value={maxPlayers}
              onChange={e => {
                const val = parseInt(e.target.value)
                setMaxPlayers(val)
                if (reservedByAdmin > val) setReservedByAdmin(val)
              }}
              min={2}
              max={20}
              required
            />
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
          {reservedByAdmin > 0 && (
            <span>🔒 <strong>{reservedByAdmin}</strong> pré-inscrit{reservedByAdmin > 1 ? 's' : ''} admin</span>
          )}
          {adminPlaces > 0 && (
            <span>⚙️ <strong>{adminPlaces}</strong> réservée{adminPlaces > 1 ? 's' : ''} admin</span>
          )}
          <span style={{ color: 'var(--color-muted, #888)' }}>= {maxPlayers} au total</span>
        </div>

        <LabelSelector
          labels={playerLabels}
          selectedLabels={selectedLabels}
          activeConflicts={activeConflicts}
          onToggle={toggleLabel}
        />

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

        {toast && <p className="form-error mb-2">{toast.message}</p>}

        <div className="flex gap-2 mt-2" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => router.back()}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>

          {(isAdmin) && !confirmCancel && (
            <button type="button" className="btn btn-danger" onClick={() => setConfirmCancel(true)}>
              Annuler la tablée
            </button>
          )}

          {(isAdmin) && confirmCancel && (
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
    </>
  )
}
