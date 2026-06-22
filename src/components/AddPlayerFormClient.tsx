'use client'
// src/components/AddPlayerFormClient.tsx

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'

// Forme d'un résultat de recherche d'utilisateur
interface UserResult { id: number; pseudo: string }

export default function AddPlayerFormClient({ tableId }: { tableId: number }) {
  const router = useRouter()

  const [searchQuery, setSearchQuery]     = useState('')                // texte tapé dans le champ
  const [searchResults, setSearchResults] = useState<UserResult[]>([])  // résultats du dropdown
  const [searchLoading, setSearchLoading] = useState(false)             // spinner pendant la requête
  const [error, setError]                 = useState('')
  const [success, setSuccess]             = useState('')
  const [loading, setLoading]             = useState(false)             // spinner pendant l'inscription

  // Référence sur le conteneur pour détecter les clics extérieurs
  const searchRef = useRef<HTMLDivElement>(null)
  // Référence sur le timer du debounce pour pouvoir l'annuler
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ── Recherche avec debounce (attend 300 ms après la dernière frappe) ──
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (searchQuery.length < 2) { setSearchResults([]); return }

    debounceRef.current = setTimeout(async () => {
      setSearchLoading(true)
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(searchQuery)}&tableId=${tableId}`)
        const data = await res.json()
        setSearchResults(data)
      } catch {
        setSearchResults([])
      } finally {
        setSearchLoading(false)
      }
    }, 300)
  }, [searchQuery])

  // ── Fermer le dropdown si on clique en dehors du composant ──
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchResults([])
        setSearchQuery('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // ── Inscription du joueur sélectionné dans le dropdown ──
  async function handleSelect(user: UserResult) {
    // On ferme le dropdown immédiatement
    setSearchResults([])
    setSearchQuery('')
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const res = await fetch(`/api/tables/${tableId}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // L'API attend un pseudo, on passe celui de l'utilisateur sélectionné
        body: JSON.stringify({ pseudo: user.pseudo }),
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.message || data.error || 'Erreur inconnue')
        return
      }

      setSuccess(`${user.pseudo} inscrit avec succès !`)
      router.refresh() // recharge les données serveur (liste des joueurs)
    } catch {
      setError('Erreur réseau.')
    } finally {
      setLoading(false)
    }
  }

  return (
    // position: relative nécessaire pour que le dropdown se positionne correctement
    <div ref={searchRef} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '.5rem' }}>

      <input
        type="text"
        value={searchQuery}
        onChange={e => { setSearchQuery(e.target.value); setError(''); setSuccess('') }}
        placeholder="Rechercher un pseudo…"
        autoComplete="off"
        disabled={loading}
      />

      {/* ── Dropdown résultats ── */}
      {(searchResults.length > 0 || searchLoading) && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          background: 'var(--color-surface, #fff)',
          border: '1px solid var(--color-border, #ddd)',
          borderRadius: '6px',
          boxShadow: '0 4px 12px rgba(0,0,0,.1)',
          zIndex: 10,
          overflow: 'hidden',
        }}>
          {searchLoading && (
            <div style={{ padding: '.6rem 1rem', color: 'var(--color-muted, #888)', fontSize: '.85rem' }}>
              Recherche…
            </div>
          )}

          {!searchLoading && searchResults.map(u => (
            <button
              key={u.id}
              type="button"
              onClick={() => handleSelect(u)}
              style={{
                display: 'block', width: '100%', textAlign: 'left',
                padding: '.6rem 1rem', background: 'none', border: 'none',
                cursor: 'pointer', fontSize: '.9rem',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-surface-alt, #f5f5f5)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'none')}
            >
              🎲 {u.pseudo}
            </button>
          ))}

          {/* Message si aucun résultat après une vraie recherche */}
          {!searchLoading && searchResults.length === 0 && searchQuery.length >= 2 && (
            <div style={{ padding: '.6rem 1rem', color: 'var(--color-muted, #888)', fontSize: '.85rem' }}>
              Aucun joueur trouvé
            </div>
          )}
        </div>
      )}

      {/* Messages retour */}
      {error   && <p className="form-error">{error}</p>}
      {success && <p style={{ color: 'var(--green-light)', fontSize: '.85rem' }}>{success}</p>}

      {/* Indicateur pendant l'inscription */}
      {loading && <p style={{ color: 'var(--color-muted, #888)', fontSize: '.85rem' }}>Inscription en cours…</p>}
    </div>
  )
}