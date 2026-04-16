'use client'
// src/components/AddPlayerFormClient.tsx

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function AddPlayerFormClient({ tableId }: { tableId: number }) {
  const router = useRouter()
  const [pseudo, setPseudo] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const res = await fetch(`/api/tables/${tableId}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pseudo }),
      })
      const data = await res.json()

      if (!res.ok) { setError(data.message || data.error || 'Erreur inconnue'); return }
      setSuccess(`${pseudo} inscrit avec succès !`)
      setPseudo('')
      router.refresh()
    } catch {
      setError('Erreur réseau.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
      <input
        type="text"
        value={pseudo}
        onChange={e => setPseudo(e.target.value)}
        placeholder="Pseudo du joueur"
        required
      />
      {error && <p className="form-error">{error}</p>}
      {success && <p style={{ color: 'var(--green-light)', fontSize: '.85rem' }}>{success}</p>}
      <button type="submit" className="btn btn-outline btn-sm" disabled={loading}>
        {loading ? '…' : 'Inscrire'}
      </button>
    </form>
  )
}
