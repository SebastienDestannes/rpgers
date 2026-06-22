'use client'
// src/components/AdminUsersClient.tsx

import { useState } from 'react'

// ─── Type ─────────────────────────────────────────────────────────────────────
interface User {
  id: number
  pseudo: string
  email: string | null
  isAdult: boolean
  isAdmin: boolean
  isBanned: boolean
  createdAt: string
  tablesCount: number
  inscriptionsCount: number
}

// ─── Composant principal ───────────────────────────────────────────────────────
export default function AdminUsersClient({ users: initial }: { users: User[] }) {
  const [users, setUsers]       = useState(initial)
  const [search, setSearch]     = useState('')
  const [openId, setOpenId]     = useState<number | null>(null)   // card actuellement ouverte
  const [resetToken, setResetToken] = useState<{ pseudo: string; token: string; expiry: string } | null>(null)

  // ── Filtrage + tri alphabétique ──────────────────────────────────────────────
  const filtered = users
    .filter(u =>
      u.pseudo.toLowerCase().includes(search.toLowerCase()) ||
      (u.email ?? '').toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => a.pseudo.localeCompare(b.pseudo))

  // ── Toggle expand/collapse d'une card ────────────────────────────────────────
  function toggleOpen(id: number) {
    setOpenId(prev => prev === id ? null : id)
  }

  // ── Bannir / débannir ────────────────────────────────────────────────────────
  async function toggleBan(e: React.MouseEvent, user: User) {
    e.stopPropagation() // empêche le clic de fermer la card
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

  // ── Majeur / mineur ──────────────────────────────────────────────────────────
  async function toggleAdult(e: React.MouseEvent, user: User) {
    e.stopPropagation()
    const action = user.isAdult ? 'marquer comme mineur' : 'marquer comme majeur'
    if (!confirm(`${action} ${user.pseudo} ?`)) return

    const res = await fetch(`/api/admin/users/${user.id}/adult`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adult: !user.isAdult }),
    })
    if (res.ok) {
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, isAdult: !u.isAdult } : u))
    }
  }

  // ── Générer un token de reset ────────────────────────────────────────────────
  async function generateResetToken(e: React.MouseEvent, user: User) {
    e.stopPropagation()
    const res = await fetch(`/api/admin/users/${user.id}/reset-token`, { method: 'POST' })
    const data = await res.json()
    if (res.ok) {
      setResetToken({ pseudo: user.pseudo, token: data.token, expiry: data.expiresAt })
    }
  }

  // ─── Rendu ──────────────────────────────────────────────────────────────────
  return (
    <div>

      {/* ── Modal token de reset ── */}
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

      {/* ── Barre de recherche ── */}
      <div className="form-group" style={{ maxWidth: '320px', marginBottom: '1.5rem' }}>
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Rechercher un joueur…"
        />
      </div>

      {/* ── Liste de cards ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {filtered.map(user => {
          const isOpen = openId === user.id

          return (
            <div
              key={user.id}
              className="card"
              onClick={() => toggleOpen(user.id)}
              style={{
                cursor: 'pointer',
                padding: '1rem',
                // légère mise en avant quand la card est ouverte
                borderColor: isOpen ? 'var(--border-glow)' : undefined,
              }}
            >
              {/* ── Ligne principale (toujours visible) ── */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>

                {/* Pseudo + badge admin */}
                <span style={{ fontFamily: 'var(--font-display)', fontSize: '1rem', flex: 1 }}>
                  {user.pseudo}
                  {user.isAdmin && (
                    <span className="badge" style={{
                      marginLeft: '.5rem',
                      color: 'var(--gold)', borderColor: 'var(--gold-dark)',
                      background: 'rgba(201,145,74,.1)', fontSize: '.65rem',
                    }}>
                      Admin
                    </span>
                  )}
                </span>

                {/* Badges statut */}
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  {user.isBanned
                    ? <span className="badge badge-canceled">Banni</span>
                    : <span className="badge badge-open">Actif</span>
                  }
                  <span className="badge">
                    {user.isAdult ? '🔞 Majeur' : '👶 Mineur'}
                  </span>
                </div>

                {/* Compteurs */}
                <span className="text-muted text-sm" style={{ whiteSpace: 'nowrap' }}>
                  🎲 {user.tablesCount} table{user.tablesCount !== 1 ? 's' : ''}
                  &nbsp;·&nbsp;
                  ✅ {user.inscriptionsCount} inscription{user.inscriptionsCount !== 1 ? 's' : ''}
                </span>

                {/* Indicateur expand/collapse */}
                <span className="text-muted" style={{ fontSize: '0.8rem' }}>
                  {isOpen ? '▲' : '▼'}
                </span>
              </div>

              {/* ── Zone étendue (visible seulement si isOpen) ── */}
              {isOpen && (
                <div
                  style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}
                  onClick={e => e.stopPropagation()} // les clics dans la zone étendue ne ferment pas la card
                >
                  {/* Email */}
                  <p className="text-muted text-sm" style={{ marginBottom: '1rem' }}>
                    📧 {user.email ?? 'Pas d\'email renseigné'}
                  </p>

                  {/* Boutons d'action */}
                  <div className="flex gap-1 flex-wrap">
                    
                    <a href={`/admin/users/${user.id}/planning`}
                      className="btn btn-ghost btn-sm"
                      onClick={e => e.stopPropagation()}
                    >
                      📅 Planning
                    </a>
                    <button
                      className={`btn btn-sm ${user.isAdult ? 'btn-outline' : 'btn-ghost'}`}
                      onClick={e => toggleAdult(e, user)}
                      title={user.isAdult ? 'Marquer comme mineur' : 'Marquer comme majeur'}
                    >
                      {user.isAdult ? '🔞 Majeur' : '👶 Mineur'}
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={e => generateResetToken(e, user)}
                    >
                      🔑 Reset mdp
                    </button>
                    <button
                      className={`btn btn-sm ${user.isBanned ? 'btn-outline' : 'btn-danger'}`}
                      onClick={e => toggleBan(e, user)}
                    >
                      {user.isBanned ? 'Débannir' : 'Bannir'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}