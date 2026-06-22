'use client'
// src/components/RecapStep.tsx
//
// Dernière étape du formulaire de création de tablée.
// Affiche un résumé des places avant publication.
// C'est ici que le POST /api/tables est déclenché.

interface UserResult {
    id: number
    pseudo: string
}

interface Props {
    titre: string
    maxPlayers: number
    adminPlaces: number
    invitedUsers: UserResult[]
    loading: boolean
    error: string
    showBack: boolean
    onBack: () => void      // retour à l'étape d'invitation
    onConfirm: () => void   // déclenche le POST API
}

export default function RecapStep({
    titre,
    maxPlayers,
    adminPlaces,
    invitedUsers,
    loading,
    error,
    showBack,
    onBack,
    onConfirm,
}: Props) {

    // Nombre de places publiques = total - amis invités - places admin
    const publicPlaces = Math.max(0, maxPlayers - invitedUsers.length - adminPlaces)

    return (
        <div className="card">

            <h2 style={{ marginBottom: '1rem' }}>Récapitulatif</h2>

            {/* Résumé de la table */}
            <div style={{
                padding: '.75rem 1rem',
                borderRadius: '8px',
                marginBottom: '1.25rem',
                fontSize: '.9rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '.4rem',
            }}>
                <p><strong>{titre}</strong></p>

                {/* Places publiques */}
                <p>
                    🎲 <strong>{publicPlaces}</strong>{' '}
                    place{publicPlaces > 1 ? 's' : ''} publique{publicPlaces > 1 ? 's' : ''}
                </p>

                {/* Places réservées pour des amis (si applicable) */}
                {invitedUsers.length > 0 && (
                    <p>
                        🔒 <strong>{invitedUsers.length}</strong>{' '}
                        place{invitedUsers.length > 1 ? 's' : ''} réservée{invitedUsers.length > 1 ? 's' : ''} pour{' '}
                        {invitedUsers.map((u, i) => (
                            <span key={u.id}>
                                {i > 0 && ', '}
                                <strong>{u.pseudo}</strong>
                            </span>
                        ))}
                    </p>
                )}

                {/* Places admin */}
                {adminPlaces > 0 && (
                    <p>
                        ⚙️ <strong>{adminPlaces}</strong>{' '}
                        place{adminPlaces > 1 ? 's' : ''} admin
                    </p>
                )}

                {/* Total */}
                <p style={{ color: 'var(--color-muted, #888)', borderTop: '1px solid var(--color-border, #eee)', paddingTop: '.4rem', marginTop: '.1rem' }}>
                    = <strong>{maxPlayers}</strong> places au total
                </p>
            </div>

            {/* Erreur éventuelle (retour API) */}
            {error && <p className="form-error" style={{ marginBottom: '.75rem' }}>{error}</p>}

            {/* Boutons */}
            <div className="flex gap-2 mt-2" style={{ flexWrap: 'wrap' }}>

                {/* Bouton retour visible uniquement pour les admins,
                  qui peuvent revenir modifier leurs invitations */}
                {showBack && (
                    <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={onBack}
                        disabled={loading}
                    >
                        ← Modifier les invitations
                    </button>
                )}
                <button
                    type="button"
                    className="btn btn-primary"
                    onClick={onConfirm}
                    disabled={loading}
                >
                    {loading ? 'Publication…' : 'Publier la tablée'}
                </button>
            </div>

        </div>
    )
}