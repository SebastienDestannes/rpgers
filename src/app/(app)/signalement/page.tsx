// src/app/(app)/signalement/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import MesSignalements from '@/components/MesSignalements'

// Structure minimale d'une salle pour le menu déroulant
interface Salle {
  id: number
  nom: string
}

export default function SignalementPage() {
  const router = useRouter()
  const [type, setType] = useState<'probleme' | 'demande' | 'info' | 'bug'>('info')
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [salles, setSalles] = useState<Salle[]>([])
  // '' = aucune salle sélectionnée (champ optionnel)
  const [salleId, setSalleId] = useState<string>('')

  useEffect(() => {
    fetch('/api/salles')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setSalles(data)
      })
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/signalements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          message,
          // On convertit en nombre seulement si une salle a été choisie
          salleId: salleId ? parseInt(salleId, 10) : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || data.error || 'Erreur inconnue');
        return
      }
      setSuccess(true)
    } catch {
      setError('Erreur réseau.')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div style={{ maxWidth: '560px', margin: '4rem auto', textAlign: 'center' }}>
        <div className="card">
          <div className="ornament">✓</div>
          <h2 style={{ marginTop: '1rem' }}>Message envoyé</h2>
          <p className="text-muted mt-2">Les organisateurs ont bien reçu ton message. Il sera lu rapidement.</p>
          <button className="btn btn-outline mt-4" onClick={() => router.push('/')}>
            Retour aux tablées
          </button>
        </div>
        {/* Historique des signalements de l'utilisateur */}
        <MesSignalements />
      </div>

    )
  }

  return (
    <>
      <div className="page-header">
        <h1>Contacter les organisateurs</h1>
        <p className="text-muted" style={{ marginTop: '.4rem' }}>
          Un problème, une demande, une info à remonter ? On est là.
        </p>
      </div>

      <div style={{ maxWidth: '560px' }}>
        <form onSubmit={handleSubmit} className="card">
          <div className="form-group">
            <label>Type de message</label>
            <div className="flex flex-wrap gap-1" style={{ marginTop: '.25rem' }}>
              {[
                { value: 'info', label: '💬 Info', color: 'var(--blue)' },
                { value: 'demande', label: '🙋 Demande', color: 'var(--gold)' },
                { value: 'probleme', label: '⚠️ Problème', color: 'var(--amber)' },
                { value: 'bug', label: '🐛 Bug', color: 'var(--red)' },
              ].map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setType(opt.value as typeof type)}
                  className="badge"
                  style={{
                    cursor: 'pointer',
                    color: type === opt.value ? '#fff' : opt.color,
                    borderColor: opt.color,
                    background: type === opt.value ? opt.color : 'transparent',
                    fontSize: '.85rem',
                    padding: '.3rem .8rem',
                    transition: 'all .15s',
                    userSelect: 'none',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Message *</label>
            <textarea
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Décris ta situation ou ta demande…"
              required
              style={{ minHeight: '150px' }}
            />
          </div>

          <div className="form-group">
            <label>Salle concernée (optionnel)</label>
            <select
              value={salleId}
              onChange={e => setSalleId(e.target.value)}
            >
              <option value="">— Aucune salle en particulier —</option>
              {salles.map(s => (
                <option key={s.id} value={s.id}>
                  {s.nom}
                </option>
              ))}
            </select>
          </div>

          {error && <p className="form-error mb-2">{error}</p>}

          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => router.back()}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Envoi…' : 'Envoyer'}
            </button>
          </div>
        </form>
      </div>
      {/* Historique des signalements de l'utilisateur */}
      <MesSignalements />
    </>
  )
}
