'use client'
// src/app/admin/labels/page.tsx
// REMPLACER le fichier entier par ce contenu
// (créer le fichier s'il n'existe pas : src/app/admin/labels/page.tsx)

import { useState, useEffect } from 'react'

interface Label {
  id: number
  nom: string
  couleur: string
  isSystem: boolean
  _count?: { tables: number }
}

export default function AdminLabelsPage() {
  const [labels, setLabels] = useState<Label[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Formulaire ajout/édition
  const [editingId, setEditingId] = useState<number | null>(null)
  const [nom, setNom] = useState('')
  const [couleur, setCouleur] = useState('#6366f1')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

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

  function startEdit(label: Label) {
    setEditingId(label.id)
    setNom(label.nom)
    setCouleur(label.couleur)
    setFormError('')
  }

  function cancelEdit() {
    setEditingId(null)
    setNom('')
    setCouleur('#6366f1')
    setFormError('')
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
          body: JSON.stringify({ nom: nom.trim(), couleur }),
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
      <div className="card" style={{ marginBottom: '2rem' }}>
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
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Label</th>
                    <th>Couleur</th>
                    <th>Utilisé par</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {userLabels.map(label => (
                    <tr key={label.id}>
                      <td>
                        <span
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
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
                          <div style={{
                            width: '1rem', height: '1rem',
                            borderRadius: '50%',
                            background: label.couleur,
                          }} />
                          <code style={{ fontSize: '.8rem' }}>{label.couleur}</code>
                        </div>
                      </td>
                      <td className="text-muted text-sm">
                        {label._count?.tables ?? 0} tablée{(label._count?.tables ?? 0) > 1 ? 's' : ''}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '.5rem' }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => startEdit(label)}
                          >
                            Modifier
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--red, #ef4444)' }}
                            onClick={() => handleDelete(label.id)}
                          >
                            Supprimer
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
