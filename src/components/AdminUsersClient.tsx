'use client'
// src/components/AdminUsersClient.tsx

import { useState } from 'react'
import { useRouter } from 'next/navigation'

interface User {
  id: number
  pseudo: string
  email: string | null
  isAdmin: boolean
  isBanned: boolean
  createdAt: string
  tablesCount: number
  inscriptionsCount: number
}

export default function AdminUsersClient({ users: initial }: { users: User[] }) {
  const router = useRouter()
  const [users, setUsers] = useState(initial)
  const [search, setSearch] = useState('')
  const [resetToken, setResetToken] = useState<{ pseudo: string; token: string; expiry: string } | null>(null)

  const filtered = users
    .filter(u =>
      u.pseudo.toLowerCase().includes(search.toLowerCase()) ||
      (u.email ?? '').toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => a.pseudo.localeCompare(b.pseudo))

  async function toggleBan(user: User) {
    const action = user.isBanned ? 'débannir' : 'bannir'
    if (!confirm(`${action} ${user.pseudo} ?`)) return

    const res = await fetch(`/api/admin/users/${user.id}/ban`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ banned: !user.isBanned }),
    })
    if (res.ok) {
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, isBanned: !u.isBanned } : u))
    }
  }

  async function generateResetToken(user: User) {
    const res = await fetch(`/api/admin/users/${user.id}/reset-token`, { method: 'POST' })
    const data = await res.json()
    if (res.ok) {
      setResetToken({ pseudo: user.pseudo, token: data.token, expiry: data.expiresAt })
    }
  }

  return (
    <div>
      {/* Reset token modal */}
      {resetToken && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,.7)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 200,
        }}>
          <div className="card" style={{ maxWidth: '420px', width: '100%', margin: '1rem' }}>
            <h2 style={{ marginBottom: '1rem' }}>Token temporaire — {resetToken.pseudo}</h2>
            <p className="text-muted text-sm mb-2">
              Donne ce code au joueur. Il peut l&apos;utiliser comme mot de passe pour se connecter
              et sera forcé de le changer immédiatement.
            </p>
            <div style={{
              background: 'var(--bg-raised)',
              border: '1px solid var(--border-glow)',
              borderRadius: 'var(--radius)',
              padding: '1rem',
              textAlign: 'center',
              fontFamily: 'var(--font-display)',
              fontSize: '1.8rem',
              letterSpacing: '.2em',
              color: 'var(--gold-light)',
              marginBottom: '1rem',
            }}>
              {resetToken.token}
            </div>
            <p className="text-muted text-sm mb-2" style={{ textAlign: 'center' }}>
              Expire le {new Date(resetToken.expiry).toLocaleString('fr-FR')}
            </p>
            <button className="btn btn-outline w-full" onClick={() => setResetToken(null)}>
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="form-group" style={{ maxWidth: '320px', marginBottom: '1.5rem' }}>
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Rechercher un joueur…"
        />
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Pseudo</th>
              <th>Email</th>
              <th>Tables</th>
              <th>Inscriptions</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(user => (
              <tr key={user.id}>
                <td>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: '.9rem' }}>
                    {user.pseudo}
                  </span>
                  {user.isAdmin && (
                    <span className="badge" style={{ marginLeft: '.5rem', color: 'var(--gold)', borderColor: 'var(--gold-dark)', background: 'rgba(201,145,74,.1)', fontSize: '.65rem' }}>
                      Admin
                    </span>
                  )}
                </td>
                <td className="text-muted">{user.email ?? '—'}</td>
                <td>{user.tablesCount}</td>
                <td>{user.inscriptionsCount}</td>
                <td>
                  {user.isBanned
                    ? <span className="badge badge-canceled">Banni</span>
                    : <span className="badge badge-open">Actif</span>
                  }
                </td>
                <td>
                  <div className="flex gap-1 flex-wrap">
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => generateResetToken(user)}
                    >
                      🔑 Reset
                    </button>
                    <button
                      className={`btn btn-sm ${user.isBanned ? 'btn-outline' : 'btn-danger'}`}
                      onClick={() => toggleBan(user)}
                    >
                      {user.isBanned ? 'Débannir' : 'Bannir'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
