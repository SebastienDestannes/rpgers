'use client'
// src/app/(auth)/register/page.tsx

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import PasswordToggle from "@/components/PasswordToggle";

export default function RegisterPage() {
  const router = useRouter()
  const [pseudo, setPseudo] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (password !== confirm) { setError('Les mots de passe ne correspondent pas.'); return }
    if (password.length < 6) { setError('Mot de passe trop court (min 6 caractères).'); return }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pseudo, email: email || undefined, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || data.error || 'Erreur inconnue');
        return
      }
      router.push('/')
    } catch {
      setError('Erreur réseau, réessaie.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card fade-in">
        <div className="auth-logo">
          <h1>RPGers 2026</h1>
          <p>Créer un compte</p>
        </div>

        <div className="ornament">⚔ ✦ ⚔</div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="pseudo">Pseudo <span style={{ color: 'var(--red-light)' }}>*</span></label>
            <input
              id="pseudo"
              type="text"
              value={pseudo}
              onChange={e => setPseudo(e.target.value)}
              placeholder="TonPseudo"
              autoComplete="username"
              required
              autoFocus
            />
            <span className="form-hint">Lettres, chiffres, _ et - uniquement</span>
          </div>

          <div className="form-group">
            <label htmlFor="email">Email <span className="text-muted">(optionnel)</span></label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="ton@email.fr"
            />
            <span className="form-hint">Non obligatoire, jamais utilisé pour les connexions</span>
          </div>

            <PasswordToggle
                id="password"
                value={password}
                autoComplete="new-password"
                onChange={e => setPassword(e.target.value)}
            >
                Mot de passe <span style={{color: 'var(--red-light)'}}>*</span>
            </PasswordToggle>
            <PasswordToggle
                id="confirm"
                value={confirm}
                autoComplete="new-password"
                onChange={e => setConfirm(e.target.value)}
                >
                Confirmer le mot de passe <span style={{ color: 'var(--red-light)' }}>*</span>
            </PasswordToggle>

          {error && <p className="form-error mb-2">{error}</p>}

          <button type="submit" className="btn btn-primary w-full btn-lg" disabled={loading}>
            {loading ? 'Création…' : 'Créer mon compte'}
          </button>
        </form>

        <div className="divider-ornament mt-4">ou</div>

        <p className="text-center text-sm text-muted">
          Déjà un compte ? <Link href="/login">Se connecter</Link>
        </p>
      </div>
    </div>
  )
}
