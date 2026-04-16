'use client'
// src/app/(auth)/change-password/page.tsx

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import PasswordToggle from "@/components/PasswordToggle";

export default function ChangePasswordPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (password !== confirm) { setError('Les mots de passe ne correspondent pas.'); return }
    if (password.length < 6) { setError('Minimum 6 caractères.'); return }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || data.error || 'Erreur inconnue');
        return
      }
      router.push('/')
    } catch {
      setError('Erreur réseau.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card fade-in">
        <div className="auth-logo">
          <h1>RPGers 2026</h1>
          <p>Choisir un nouveau mot de passe</p>
        </div>

        <div className="ornament">🔑</div>

        <p className="text-muted text-sm mb-2" style={{ textAlign: 'center' }}>
          Tu t&apos;es connecté avec un mot de passe temporaire.<br />
          Choisis un nouveau mot de passe pour continuer.
        </p>

        <form onSubmit={handleSubmit}>
          <PasswordToggle
              id="new-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoFocus
              >
            Nouveau mot de passe
          </PasswordToggle>
          <PasswordToggle
              id="new-confirm"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              >
            Confirmer
          </PasswordToggle>

          {error && <p className="form-error mb-2">{error}</p>}

          <button type="submit" className="btn btn-primary w-full btn-lg" disabled={loading}>
            {loading ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </form>
      </div>
    </div>
  )
}
