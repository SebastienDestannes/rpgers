'use client'
// src/app/admin/labels/page.tsx

import { useState, useEffect } from 'react'

interface Label {
  id: number
  nom: string
  couleur: string
  isAdult: boolean
  isSystem: boolean
  _count?: { tables: number }
}

// Représente un conflit retourné par l'API
interface LabelConflictItem {
  conflictId: number
  otherLabel: { id: number; nom: string; couleur: string }
}

export default function AdminLabelsPage() {
  const [labels, setLabels] = useState<Label[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expandedId, setExpandedId] = useState<number | null>(null)

  // Formulaire ajout/édition
  const [editingId, setEditingId] = useState<number | null>(null)
  const [nom, setNom] = useState('')
  const [couleur, setCouleur] = useState('#6366f1')
  const [isAdult, setIsAdult] = useState(false)  // ce label contient du contenu adulte
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  // Conflits du label en cours d'édition
  const [conflicts, setConflicts] = useState<LabelConflictItem[]>([])
  const [conflictsLoading, setConflictsLoading] = useState(false)
  // ID du label à ajouter comme conflit (sélecteur)
  const [newConflictLabelId, setNewConflictLabelId] = useState<number | ''>('')
  const [conflictSaving, setConflictSaving] = useState(false)

  async function fetchLabels() {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/labels')
      const data = await res.json()
      setLabels(data)
    } catch {
      setError('Erreur lors du chargement des labels.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchLabels() }, [])

  async function startEdit(label: Label) {
    setEditingId(label.id)
    setNom(label.nom)
    setCouleur(label.couleur)
    setIsAdult(label.isAdult)
    setFormError('')
    setNewConflictLabelId('')

    // Charger les conflits existants de ce label
    setConflictsLoading(true)
    try {
      const res = await fetch(`/api/admin/labels/${label.id}/conflicts`)
      const data = await res.json()
      setConflicts(data)
    } catch {
      setConflicts([])
    } finally {
      setConflictsLoading(false)
    }
  }

  function cancelEdit() {
    setEditingId(null)
    setNom('')
    setCouleur('#6366f1')
    setIsAdult(false)
    setFormError('')
    setConflicts([])
    setNewConflictLabelId('')
  }

  // Ajoute un conflit entre le label en édition et le label sélectionné
  async function handleAddConflict() {
    if (!editingId || newConflictLabelId === '') return
    setConflictSaving(true)
    try {
      const res = await fetch(`/api/admin/labels/${editingId}/conflicts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otherLabelId: newConflictLabelId }),
      })
      const data = await res.json()
      if (!res.ok) { setFormError(data.error || 'Erreur'); return }
      // Recharger les conflits après ajout
      const res2 = await fetch(`/api/admin/labels/${editingId}/conflicts`)
      setConflicts(await res2.json())
      setNewConflictLabelId('')
    } catch {
      setFormError('Erreur réseau.')
    } finally {
      setConflictSaving(false)
    }
  }

  // Supprime un conflit par son ID
  async function handleRemoveConflict(conflictId: number) {
    if (!editingId) return
    try {
      await fetch(`/api/admin/labels/${editingId}/conflicts`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conflictId }),
      })
      // Retirer localement sans refetch
      setConflicts(prev => prev.filter(c => c.conflictId !== conflictId))
    } catch {
      setFormError('Erreur réseau.')
    }
  }

  async function handleSave() {
    if (!nom.trim()) { setFormError('Le nom est requis.'); return }
    setSaving(true)
    setFormError('')
    try {
      const res = await fetch(
        editingId ? `/api/admin/labels/${editingId}` : '/api/admin/labels',
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nom: nom.trim(), couleur, isAdult }),
        }
      )
      const data = await res.json()
      if (!res.ok) { setFormError(data.error || 'Erreur'); return }
      await fetchLabels()
      cancelEdit()
    } catch {
      setFormError('Erreur réseau.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: number) {
    if (!confirm('Supprimer ce label ? Il sera retiré de toutes les tablées.')) return
    try {
      await fetch(`/api/admin/labels/${id}`, { method: 'DELETE' })
      await fetchLabels()
    } catch {
      setError('Erreur lors de la suppression.')
    }
  }

  const userLabels = labels.filter(l => !l.isSystem)
  const systemLabels = labels.filter(l => l.isSystem)

  return (
    <>
      <div style={{ marginBottom: '2rem' }}>
        <h1>Labels</h1>
        <p className="text-muted" style={{ marginTop: '.3rem' }}>
          Gérez les labels visibles par les MJs lors de la création d'une tablée.
        </p>
      </div>

      {/* Formulaire ajout / édition */}
      <div className="card" style={{ marginBottom: '2rem', flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: '1rem', marginBottom: '1rem' }}>
          {editingId ? '✏️ Modifier le label' : '➕ Nouveau label'}
        </h2>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ flex: 1, minWidth: '200px', marginBottom: 0 }}>
            <label>Nom *</label>
            <input
              type="text"
              value={nom}
              onChange={e => setNom(e.target.value)}
              placeholder="Ex: Débutant bienvenu, Adulte, One-shot…"
              maxLength={50}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Couleur</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
              <input
                type="color"
                value={couleur}
                onChange={e => setCouleur(e.target.value)}
                style={{ width: '2.5rem', height: '2.5rem', padding: '2px', borderRadius: '6px', cursor: 'pointer' }}
              />
              <span
                className="badge"
                style={{
                  color: couleur,
                  borderColor: couleur + 'cc',
                  background: couleur + '22',
                  fontSize: '.8rem',
                  padding: '.25rem .7rem',
                }}
              >
                {nom || 'Aperçu'}
              </span>
            </div>
          </div>
          {/* Case à cocher : contenu adulte */}
          <div className="form-group" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: '.5rem' }}>
            <input
              id="isAdult"
              type="checkbox"
              checked={isAdult}
              onChange={e => setIsAdult(e.target.checked)}
              style={{ width: 'auto', cursor: 'pointer' }}
            />
            <label htmlFor="isAdult" style={{ margin: 0, cursor: 'pointer', fontWeight: 'normal', whiteSpace: 'nowrap' }}>
              Contenu adulte
            </label>
          </div>
          <div style={{ display: 'flex', gap: '.5rem', marginBottom: 0 }}>
            {editingId && (
              <button type="button" className="btn btn-ghost" onClick={cancelEdit}>
                Annuler
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Enregistrement…' : editingId ? 'Modifier' : 'Ajouter'}
            </button>
          </div>
        </div>
        {/* Panneau conflits — visible uniquement en mode édition */}
        {editingId && (
          <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--color-border, #e5e7eb)', paddingTop: '1rem' }}>
            <h3 style={{ fontSize: '.9rem', marginBottom: '.75rem' }}>⚠️ Labels antinomiques</h3>

            {/* Liste des conflits existants */}
            {conflictsLoading ? (
              <p className="text-muted text-sm">Chargement…</p>
            ) : conflicts.length === 0 ? (
              <p className="text-muted text-sm">Aucun conflit défini.</p>
            ) : (
              <div className="flex flex-wrap gap-1" style={{ marginBottom: '.75rem' }}>
                {conflicts.map(c => (
                  <span
                    key={c.conflictId}
                    className="badge"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '.3rem',
                      color: c.otherLabel.couleur,
                      borderColor: c.otherLabel.couleur + 'cc',
                      background: c.otherLabel.couleur + '22',
                      fontSize: '.8rem',
                      padding: '.25rem .6rem',
                    }}
                  >
                    {c.otherLabel.nom}
                    <button
                      type="button"
                      onClick={() => handleRemoveConflict(c.conflictId)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, lineHeight: 1 }}
                      aria-label={`Retirer le conflit avec ${c.otherLabel.nom}`}
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Sélecteur pour ajouter un nouveau conflit */}
            <div style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}>
              <select
                value={newConflictLabelId}
                onChange={e => setNewConflictLabelId(e.target.value === '' ? '' : parseInt(e.target.value))}
                style={{ flex: 1 }}
              >
                <option value="">— Choisir un label antinomique —</option>
                {/* On exclut le label en cours d'édition et ceux déjà en conflit */}
                {userLabels
                  .filter(l =>
                    l.id !== editingId &&
                    !conflicts.find(c => c.otherLabel.id === l.id)
                  )
                  .map(l => (
                    <option key={l.id} value={l.id}>{l.nom}</option>
                  ))
                }
              </select>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleAddConflict}
                disabled={newConflictLabelId === '' || conflictSaving}
              >
                {conflictSaving ? '…' : 'Ajouter'}
              </button>
            </div>
          </div>
        )}
        {formError && <p className="form-error" style={{ marginTop: '.5rem' }}>{formError}</p>}
      </div>

      {error && <p className="form-error" style={{ marginBottom: '1rem' }}>{error}</p>}

      {loading ? (
        <p className="text-muted">Chargement…</p>
      ) : (
        <>
          {/* Labels utilisateur */}
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1rem', marginBottom: '1rem' }}>
              🏷️ Labels ({userLabels.length})
            </h2>
            {userLabels.length === 0 ? (
              <p className="text-muted text-sm">Aucun label pour l'instant.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '.4rem' }}>
                {userLabels.map(label => (
                  <div key={label.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    flexWrap: 'wrap', gap: '.5rem',
                    padding: '.6rem .75rem',
                    background: 'var(--bg-raised)',
                    borderRadius: 'var(--radius)',
                  }}>
                    {/* Badge + compteur — cliquable pour ouvrir les actions */}
                    <button
                      type="button"
                      onClick={() => setExpandedId(expandedId === label.id ? null : label.id)}
                      style={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '.75rem', flex: 1 }}
                    >
                      <span className="badge" style={{
                        color: label.couleur,
                        borderColor: label.couleur + 'cc',
                        background: label.couleur + '22',
                        fontSize: '.8rem', padding: '.25rem .7rem',
                      }}>
                        {label.nom}
                      </span>
                      <span className="text-muted text-sm">
                        {label._count?.tables ?? 0} tablée{(label._count?.tables ?? 0) > 1 ? 's' : ''}
                      </span>
                      {/* Badge adulte visible dans la liste */}
                      {label.isAdult && (
                        <span className="badge" style={{ fontSize: '.65rem' }}>🔞 Adulte</span>
                      )}
                      {/* Indicateur visuel d'état ouvert/fermé */}
                      <span className="text-muted text-sm">{expandedId === label.id ? '▲' : '▼'}</span>
                    </button>

                    {/* Actions — visibles uniquement si ce label est "ouvert" */}
                    {expandedId === label.id && (
                      <div style={{ display: 'flex', gap: '.5rem', width: '100%' }}>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => startEdit(label)}>
                          ✏️ Modifier
                        </button>
                        <button
                          type="button" className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--red, #ef4444)' }}
                          onClick={() => handleDelete(label.id)}
                        >
                          🗑️ Supprimer
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Labels système */}
          {systemLabels.length > 0 && (
            <div className="card">
              <h2 style={{ fontSize: '1rem', marginBottom: '.5rem' }}>⚙️ Labels système</h2>
              <p className="text-muted text-sm" style={{ marginBottom: '1rem' }}>
                Ces labels sont gérés automatiquement par l'application.
              </p>
              <div className="flex flex-wrap gap-1">
                {systemLabels.map(label => (
                  <span
                    key={label.id}
                    className="badge"
                    style={{
                      color: label.couleur,
                      borderColor: label.couleur + 'cc',
                      background: label.couleur + '22',
                      fontSize: '.8rem',
                      padding: '.25rem .7rem',
                    }}
                  >
                    {label.nom}
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}
