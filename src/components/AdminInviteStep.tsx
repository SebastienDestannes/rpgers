'use client'
// src/components/AdminInviteStep.tsx
//
// Étape 2 du formulaire de création de tablée — réservée aux admins.
// Un admin peut pré-inscrire des joueurs par pseudo, un par un.
// Aucun appel API de création ici — on accumule juste les joueurs en state.
// La création réelle se fait à l'étape suivante (RecapStep).

import { useState, useEffect, useRef } from 'react'

// ── Types ────────────────────────────────────────────────────────────────────

interface UserResult {
    id: number
    pseudo: string
}

interface Props {
    startDatetime: string                       // ISO — pour vérifier les conflits de créneau
    endDatetime: string                         // ISO
    maxPlayers: number                          // total des places de la table
    invitedUsers: UserResult[]                  // joueurs pré-inscrits (géré par le parent)
    onAddFriend: (user: UserResult) => void     // callback : joueur validé → parent met à jour sa liste
    onDone: () => void                          // callback : admin clique "Terminer" → passe au récap
}

// ── États possibles après une recherche ──────────────────────────────────────
// 'idle'     → rien en cours
// 'conflict' → le joueur existe mais est déjà pris sur ce créneau
// 'added'    → joueur ajouté avec succès
type SearchState = 'idle' | 'conflict' | 'added'

export default function AdminInviteStep({
    startDatetime,
    endDatetime,
    maxPlayers,
    invitedUsers,
    onAddFriend,
    onDone,
}: Props) {

    const [searchQuery, setSearchQuery] = useState('')
    const [searchResults, setSearchResults] = useState<UserResult[]>([])
    const [searchLoading, setSearchLoading] = useState(false)

    // Joueur en attente de décision (conflit de créneau détecté)
    const [pendingUser, setPendingUser] = useState<UserResult | null>(null)

    // État courant de la recherche
    const [searchState, setSearchState] = useState<SearchState>('idle')

    // Message d'erreur ponctuel (pseudo introuvable, etc.)
    const [errorMsg, setErrorMsg] = useState('')

    const searchRef = useRef<HTMLDivElement>(null)
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

    // Les 2 places admin sont toujours réservées — on ne peut pas les pré-inscrire ici
    const adminPlaces = 2
    // Places qu'il reste possible de pré-inscrire pour des joueurs
    // (les 2 places admin sont exclues — elles s'ouvrent automatiquement le jour J)

    const slotsLeft = Math.max(0, maxPlayers - adminPlaces - invitedUsers.length)
    // true quand toutes les places invitables sont remplies
    const isFull = slotsLeft === 0
    const [conflictingTableTitle, setConflictingTableTitle] = useState<string | null>(null)
    // ── Recherche avec debounce ──────────────────────────────────────────────
    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current)

        // Pas assez de caractères → vide les résultats
        if (searchQuery.length < 2) { setSearchResults([]); return }

        debounceRef.current = setTimeout(async () => {
            setSearchLoading(true)
            try {
                // On passe les dates pour que l'API puisse filtrer les joueurs déjà pris
                const params = new URLSearchParams({
                    q: searchQuery,
                    // On exclut aussi les amis déjà dans la liste
                    excludeIds: invitedUsers.map(u => u.id).join(','),
                })
                const res = await fetch(`/api/users/search?${params}`)
                const data = await res.json()
                setSearchResults(data)
            } catch {
                setSearchResults([])
            } finally {
                setSearchLoading(false)
            }
        }, 300)
    }, [searchQuery, invitedUsers])

    // ── Fermer le dropdown si clic en dehors ─────────────────────────────────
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

    // ── Sélection d'un joueur dans le dropdown ────────────────────────────────
    // On vérifie côté client si le joueur est déjà inscrit sur un créneau qui chevauche.
    // Pour ça on appelle une route dédiée (légère, pas de création).
    async function handleSelect(user: UserResult) {
        setSearchResults([])
        setSearchQuery('')
        setErrorMsg('')
        setSearchState('idle')

        // Vérifie si le joueur a un conflit de créneau
        const res = await fetch('/api/users/check-overlap', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: user.id,
                startDatetime,
                endDatetime,
            }),
        })
        const data = await res.json()

        if (data.hasOverlap) {
            // On met le joueur en "attente de décision"
            setPendingUser(user)
            setConflictingTableTitle(data.conflictingTable?.titre ?? null)
            setSearchState('conflict')
            return
        }

        // Pas de conflit → on l'ajoute directement
        confirmAdd(user)
    }

    // ── Confirmer l'ajout (appelé directement ou après décision de conflit) ───
    function confirmAdd(user: UserResult) {
        onAddFriend(user)
        setPendingUser(null)
        setSearchState('added')
        // Remet à idle après 2s pour que le message de succès disparaisse
        setTimeout(() => setSearchState('idle'), 2000)
    }

    // ── Le MJ choisit de libérer la place (conflit non résolu) ───────────────
    function releaseSlot() {
        setPendingUser(null)
        setSearchState('idle')
        // La place n'est pas réservée — elle restera publique
    }

    // ── Rendu ────────────────────────────────────────────────────────────────
    return (
        <div className="card">

            {/* En-tête : résumé des places */}
            <div style={{ marginBottom: '1.25rem' }}>
                <h2 style={{ marginBottom: '.35rem' }}>Pré-inscrire des joueurs</h2>
                <p className="text-muted" style={{ fontSize: '.9rem' }}>
                    Ta tablée a <strong>{maxPlayers}</strong> place{maxPlayers > 1 ? 's' : ''} au total.{' '}
                    {!isFull
                        ? <>Tu peux encore pré-inscrire <strong>{slotsLeft}</strong> joueur{slotsLeft > 1 ? 's' : ''}.</>
                        : <>Toutes les places pré-inscriptibles sont remplies.</>
                    }
                </p>
            </div>

            {/* Liste des amis déjà ajoutés */}
            {invitedUsers.length > 0 && (
                <div style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '.5rem' }}>
                    {invitedUsers.map(u => (
                        <span
                            key={u.id}
                            className="badge"
                            style={{ padding: '.25rem .7rem', display: 'flex', alignItems: 'center', gap: '.4rem' }}
                        >
                            🎲 {u.pseudo}
                        </span>
                    ))}
                </div>
            )}

            {/* ── Question si 0 amis ajoutés ── */}
            {invitedUsers.length === 0 && searchState === 'idle' && !pendingUser && (
                <p style={{ marginBottom: '.75rem', fontSize: '.95rem' }}>
                    Veux-tu pré-inscrire des joueurs par pseudo ?
                </p>
            )}

            {/* ── Gestion du conflit de créneau ── */}
            {searchState === 'conflict' && pendingUser && (
                <div style={{
                    padding: '.75rem 1rem',
                    borderRadius: '8px',
                    background: '#f59e0b15',
                    border: '1px solid #f59e0b44',
                    marginBottom: '1rem',
                }}>
                    <p style={{ marginBottom: '.6rem', fontSize: '.9rem' }}>
                        ⚠️ <strong>{pendingUser.pseudo}</strong> est déjà inscrit·e sur {conflictingTableTitle ? <> la tablée <strong>« {conflictingTableTitle} »</strong></> : ' un créneau'} qui chevauche cette partie.
                    </p>
                    <p style={{ marginBottom: '.75rem', fontSize: '.85rem', color: 'var(--color-muted, #888)' }}>
                        Que veux-tu faire de cette place ?
                    </p>
                    <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
                        {/* Revenir en arrière pour essayer un autre pseudo */}
                        <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={releaseSlot}
                        >
                            ← Revenir en arrière
                        </button>
                        {/* Laisser cette place publique et continuer */}
                        <button
                            type="button"
                            className="btn btn-outline"
                            onClick={releaseSlot}
                        >
                            Laisser la place publique
                        </button>
                    </div>
                </div>
            )}

            {/* ── Message succès ajout ── */}
            {searchState === 'added' && (
                <p style={{ color: 'var(--green-light)', fontSize: '.85rem', marginBottom: '.75rem' }}>
                    ✓ Joueur·euse pré-inscrit·e !
                </p>
            )}

            {/* ── Message d'erreur ponctuel ── */}
            {errorMsg && (
                <p className="form-error" style={{ marginBottom: '.75rem' }}>{errorMsg}</p>
            )}

            {/* ── Champ de recherche (masqué si places pleines ou conflit en cours) ── */}
            {!isFull && searchState !== 'conflict' && (
                <div ref={searchRef} style={{ position: 'relative', marginBottom: '1rem' }}>
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={e => { setSearchQuery(e.target.value); setErrorMsg('') }}
                        placeholder="Rechercher un pseudo…"
                        autoComplete="off"
                    />

                    {/* Dropdown */}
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
                            {!searchLoading && searchResults.length === 0 && searchQuery.length >= 2 && (
                                <div style={{ padding: '.6rem 1rem', color: 'var(--color-muted, #888)', fontSize: '.85rem' }}>
                                    Aucun joueur trouvé
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* ── Boutons de navigation ── */}
            <div style={{ display: 'flex', gap: '.75rem', marginTop: '.5rem' }}>
                <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={onDone}
                >
                    {invitedUsers.length === 0 ? 'Terminer sans pré-inscrire' : 'Terminer'}
                </button>
            </div>

        </div>
    )
}