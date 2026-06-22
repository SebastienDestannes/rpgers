'use client'
// src/app/(auth)/login/page.tsx
import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import PasswordToggle from "@/components/PasswordToggle";

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirect = searchParams.get('redirect') ?? '/'

  const [pseudo, setPseudo] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pseudo, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || data.error || 'Erreur inconnue');
        return
      }
      if (data.mustChangePassword) {
        router.push('/change-password')
      } else {
        router.push(redirect)
      }
    } catch {
      setError('Erreur réseau, réessaie.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="form-group">
        <label htmlFor="pseudo">Pseudo</label>
        <input id="pseudo" type="text" value={pseudo} onChange={e => setPseudo(e.target.value)}
          placeholder="TonPseudo" autoComplete="username" required autoFocus />
      </div>
      <PasswordToggle
          id="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          >
        Mot de passe
      </PasswordToggle>
      {error && <p className="form-error mb-2">{error}</p>}
      <button type="submit" className="btn btn-primary w-full btn-lg" disabled={loading}>
        {loading ? 'Connexion…' : 'Se connecter'}
      </button>
    </form>
  )
}

export default function LoginPage() {
  return (
    <div className="auth-page">
      <div className="auth-card fade-in">
        <div className="auth-logo">
          <h1>RPGers 2026</h1>
          <p>Gestion des tablées</p>
        </div>
        <div className="ornament">⚔ ✦ ⚔</div>

        <Suspense fallback={<p>Chargement…</p>}>
          <LoginForm />
        </Suspense>

        <div className="divider-ornament mt-4">ou</div>
        <p className="text-center text-sm text-muted">
          Pas encore de compte ?{' '}
          <Link href="/register">Créer un compte</Link>
        </p>
        <p className="text-center text-sm text-muted mt-2">
          Attention au pseudo choisi, il sera visible sur toutes vos inscriptions sur l'application.
        </p>
        <p className="text-center text-sm text-muted mt-2">
          Mot de passe oublié ? pendant l’évènement adressez vous à la tente JDR. En amont, écrivez à <a href="mailto:contact@rpgers.fr?subject=Réinitialisation%20de%20mot%20de%20passe&body=Bonjour%2C%20mon%20pseudo%20est%20%3A%20">contact@rpgers.fr</a>
        </p>
      </div>
    </div>
  )
}