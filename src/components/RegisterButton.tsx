'use client'
// src/components/RegisterButton.tsx

import { useState } from 'react'
import { useRouter } from 'next/navigation'

interface Props {
  tableId: number
  myReg: { id: number; statut: string } | null
  tableStatut: string
  startDatetime: string
}

export default function RegisterButton({ tableId, myReg, tableStatut, startDatetime }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const start = new Date(startDatetime)
  const now = new Date()
  const oneHourBefore = new Date(start.getTime() - 60 * 60 * 1000)
  const tooLateToUnregister = now > oneHourBefore

  async function register(forceDropWaitings = false) {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/tables/${tableId}/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(forceDropWaitings ? { 'x-force-drop-waitings': 'true' } : {}),
        },
        body: JSON.stringify({}),
      })
      const data = await res.json()

      if (res.status === 409 && data.waitingConflicts) {
        const names = data.waitingConflicts.map((c: { tableTitre: string }) => c.tableTitre).join(', ')
        const ok = confirm(
          `Tu as une place en attente sur : ${names}\n\nSi tu t'inscris ici, cette place en attente sera annulée. Confirmer ?`
        )
        if (ok) await register(true)
        return
      }

      if (!res.ok) {
        setError(data.message || data.error || 'Erreur inconnue');
        return
      }
      router.refresh()
    } catch {
      setError('Erreur réseau.')
    } finally {
      setLoading(false)
    }
  }

  async function unregister() {
    if (!confirm('Se désinscrire de cette tablée ?')) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/tables/${tableId}/register`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || data.error || 'Erreur inconnue');
        return
      }
      router.refresh()
    } catch {
      setError('Erreur réseau.')
    } finally {
      setLoading(false)
    }
  }

  if (myReg) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
        <div style={{
          padding: '.75rem',
          background: myReg.statut === 'confirmed' ? 'rgba(74,140,90,.12)' : 'rgba(58,106,154,.12)',
          border: `1px solid ${myReg.statut === 'confirmed' ? 'var(--green)' : 'var(--blue)'}`,
          borderRadius: 'var(--radius)',
          textAlign: 'center',
          fontFamily: 'var(--font-display)',
          fontSize: '.85rem',
          letterSpacing: '.04em',
          color: myReg.statut === 'confirmed' ? 'var(--green-light)' : 'var(--blue-light)',
        }}>
          {myReg.statut === 'confirmed' ? '✓ Inscrit' : '⏳ Liste d\'attente'}
        </div>
        {error && <p className="form-error">{error}</p>}
        {!tooLateToUnregister && (
          <button className="btn btn-ghost btn-sm w-full" onClick={unregister} disabled={loading}>
            {loading ? '…' : 'Se désinscrire'}
          </button>
        )}
        {tooLateToUnregister && (
          <p className="text-muted text-sm" style={{ textAlign: 'center' }}>
            Désinscription impossible (moins d&apos;1h avant)
          </p>
        )}
      </div>
    )
  }

  if (tableStatut === 'canceled' || tableStatut === 'finished') return null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
      {error && <p className="form-error">{error}</p>}
      <button className="btn btn-primary w-full" onClick={() => register()} disabled={loading}>
        {loading ? 'Inscription…' : "S'inscrire"}
      </button>
    </div>
  )
}
