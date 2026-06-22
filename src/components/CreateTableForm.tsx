// src/components/CreateTableForm.tsx
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import AdminInviteStep from '@/components/AdminInviteStep'
import RecapStep from '@/components/RecapStep'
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
interface UserResult { id: number; pseudo: string }

interface Props {
  labels: Label[]
  conventionStart: string
  conventionEnd: string
  isAdmin: boolean
}

export default function CreateTableForm({ labels, conventionStart, conventionEnd, isAdmin }: Props) {
  const router = useRouter()
  const { toast, showToast, closeToast } = useToast()

  const convStart = new Date(conventionStart)
  const convEnd = new Date(conventionEnd)

  const [titre, setTitre] = useState('')
  const [description, setDescription] = useState('')
  const [systemeJeu, setSystemeJeu] = useState('')
  const [startDay, setStartDay] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endDay, setEndDay] = useState('')
  const [endTime, setEndTime] = useState('')
  const [maxPlayers, setMaxPlayers] = useState(4)
  const [selectedLabels, setSelectedLabels] = useState<number[]>([])
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState<1 | 2 | 'recap'>(1)
  const [invitedUsers, setInvitedUsers] = useState<UserResult[]>([])

  const adminPlaces = 2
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

  async function handleSubmit(e: React.FormEvent) {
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
      showToast(`Labels incompatibles : ${activeConflicts.map(c => `"${c.labelA}" et "${c.labelB}"`).join(', ')}`)
      return
    }

    setStep(isAdmin ? 2 : 'recap')
  }

  // ── Étape 2 : pré-inscription de joueurs (admins uniquement) ──────────────
  if (step === 2) {
    return (
      <AdminInviteStep
        startDatetime={new Date(`${startDay}T${startTime}:00`).toISOString()}
        endDatetime={new Date(`${endDay}T${endTime}:00`).toISOString()}
        maxPlayers={maxPlayers}
        invitedUsers={invitedUsers}
        onAddFriend={(user) => setInvitedUsers(prev => [...prev, user])}
        onDone={() => setStep('recap')}
      />
    )
  }

  // ── Récap + publication ───────────────────────────────────────────────────────
  if (step === 'recap') {
    return (
      <RecapStep
        titre={titre}
        maxPlayers={maxPlayers}
        adminPlaces={adminPlaces}
        invitedUsers={invitedUsers}
        showBack={isAdmin}
        onBack={() => setStep(2)}
        onConfirm={async () => {
          setLoading(true)
          const startDatetime = new Date(`${startDay}T${startTime}:00`)
          const endDatetime = new Date(`${endDay}T${endTime}:00`)
          try {
            const res = await fetch('/api/tables', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                titre,
                description,
                systemeJeu,
                startDatetime: startDatetime.toISOString(),
                endDatetime: endDatetime.toISOString(),
                maxPlayers,
                reservedByAdmin: invitedUsers.length,
                adminPlaces,
                invitedUserIds: invitedUsers.map(u => u.id),
                labelIds: selectedLabels,
              }),
            })
            const data = await res.json()
            if (!res.ok) {
              showToast(data.message || data.error || 'Erreur inconnue')
              setStep(1)
              return
            }
            router.push(`/tables/${data.id}`)
          } catch {
            showToast('Erreur réseau.')
            setStep(1)
          } finally {
            setLoading(false)
          }
        }}
        error={toast?.message ?? ''}
        loading={loading}
      />
    )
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
              onChange={e => setMaxPlayers(parseInt(e.target.value))}
              min={2}
              max={20}
              required
            />
          </div>
        </div>

        <LabelSelector
          labels={playerLabels}
          selectedLabels={selectedLabels}
          activeConflicts={activeConflicts}
          onToggle={toggleLabel}
        />

        <div className="flex gap-2 mt-2" style={{ flexWrap: 'wrap' }}>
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
    </>
  )
}
