'use client'
// src/components/AdminSallesClient.tsx

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'

interface PlageBloquee { id: number; debut: string; fin: string; motif: string | null }
interface Salle {
  id: number; nom: string; lieu: string | null; capacite: number | null
  plagesBloquees: PlageBloquee[]
  tablesCount: number
}

export default function AdminSallesClient({ salles: initial }: { salles: Salle[] }) {
  const router = useRouter()
  const [salles, setSalles] = useState(initial)
  const [showForm, setShowForm] = useState(false)
  const [nom, setNom] = useState('')
  const [lieu, setLieu] = useState('')
  const [capacite, setCapacite] = useState('')
  const [selected, setSelected] = useState<Salle | null>(null)
  const [plageDebut, setPlageDebut] = useState('')
  const [plageFin, setPlageFin] = useState('')
  const [plageMotif, setPlageMotif] = useState('')
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editNom, setEditNom] = useState('')
  const [editLieu, setEditLieu] = useState('')
  const [editCapacite, setEditCapacite] = useState('')

  async function createSalle(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const res = await fetch('/api/admin/salles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nom, lieu: lieu || null, capacite: capacite ? parseInt(capacite) : null }),
    })
    if (res.ok) {
      router.refresh()
      setShowForm(false)
      setNom(''); setLieu(''); setCapacite('')
    }
    setLoading(false)
  }

  async function addPlage(salleId: number) {
    if (!plageDebut || !plageFin) return
    setLoading(true)
    const res = await fetch(`/api/admin/salles/${salleId}/plages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        debut: new Date(plageDebut).toISOString(),
        fin: new Date(plageFin).toISOString(),
        motif: plageMotif || null,
      }),
    })
    if (res.ok) {
      const newPlage = await res.json()
      setSalles(prev => prev.map(s =>
        s.id === salleId
          ? { ...s, plagesBloquees: [...s.plagesBloquees, newPlage] }
          : s
      ))
      setSelected(prev => prev?.id === salleId
        ? { ...prev, plagesBloquees: [...prev.plagesBloquees, newPlage] }
        : prev
      )
      setPlageDebut(''); setPlageFin(''); setPlageMotif('')
    }
    setLoading(false)
  }

  function openEdit(s: Salle) {
    setEditing(true)
    setEditNom(s.nom)
    setEditLieu(s.lieu ?? '')
    setEditCapacite(s.capacite?.toString() ?? '')
  }

  async function saveEdit() {
    if (!selected) return
    setLoading(true)
    const res = await fetch(`/api/admin/salles/${selected.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nom: editNom, lieu: editLieu || null, capacite: editCapacite ? parseInt(editCapacite) : null }),
    })
    if (res.ok) {
      const updated = await res.json()
      setSalles(prev => prev.map(s => s.id === updated.id ? { ...s, ...updated } : s))
      setSelected(prev => prev ? { ...prev, ...updated } : prev)
      setEditing(false)
    }
    setLoading(false)
  }

  async function deletePlage(salleId: number, plageId: number) {
    await fetch(`/api/admin/salles/${salleId}/plages/${plageId}`, { method: 'DELETE' })
    setSalles(prev => prev.map(s =>
      s.id === salleId
        ? { ...s, plagesBloquees: s.plagesBloquees.filter(p => p.id !== plageId) }
        : s
    ))
    setSelected(prev => prev?.id === salleId
      ? { ...prev, plagesBloquees: prev.plagesBloquees.filter(p => p.id !== plageId) }
      : prev
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button className="btn btn-primary" onClick={() => setShowForm(v => !v)}>
          {showForm ? 'Annuler' : '+ Ajouter une salle'}
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <form onSubmit={createSalle} className="card fade-in">
          <h2 style={{ fontSize: '1rem', marginBottom: '1rem' }}>Nouvelle salle</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 1fr', gap: '1rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Nom *</label>
              <input value={nom} onChange={e => setNom(e.target.value)} placeholder="Salle 12" required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Lieu</label>
              <input value={lieu} onChange={e => setLieu(e.target.value)} placeholder="Bâtiment A" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Capacité</label>
              <input type="number" value={capacite} onChange={e => setCapacite(e.target.value)} placeholder="8" min={1} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-sm" style={{ marginTop: '1rem' }} disabled={loading}>
            {loading ? '…' : 'Créer'}
          </button>
        </form>
      )}

      {/* Liste + détail */}
      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 1fr' : '1fr', gap: '1rem' }}>
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="data-table">
            <thead>
              <tr><th>Nom</th><th>Lieu</th><th>Capacité</th><th>Tables</th><th>Plages bloquées</th></tr>
            </thead>
            <tbody>
              {salles.map(s => (
                <tr
                  key={s.id}
                  onClick={() => setSelected(selected?.id === s.id ? null : s)}
                  style={{ cursor: 'pointer', background: selected?.id === s.id ? 'rgba(201,145,74,.06)' : undefined }}
                >
                  <td style={{ fontFamily: 'var(--font-display)' }}>{s.nom}</td>
                  <td className="text-muted">{s.lieu ?? '—'}</td>
                  <td>{s.capacite ?? '—'}</td>
                  <td>{s.tablesCount}</td>
                  <td>{s.plagesBloquees.length > 0
                    ? <span className="badge badge-canceled">{s.plagesBloquees.length} bloquée{s.plagesBloquees.length > 1 ? 's' : ''}</span>
                    : <span className="text-muted text-sm">Aucune</span>
                  }</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Détail salle */}
        {selected && (
          <div className="card fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <h2 style={{ fontSize: '1rem' }}>{selected.nom} — Plages bloquées</h2>
              <div style={{ display: 'flex', gap: '.5rem' }}>
                <button className="btn btn-outline btn-sm" onClick={() => openEdit(selected)}>✏️ Éditer</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>✕</button>
              </div>
            </div>

            {editing && (
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 1fr', gap: '.5rem', padding: '.75rem', background: 'var(--bg-raised)', borderRadius: 'var(--radius)' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Nom *</label>
                  <input value={editNom} onChange={e => setEditNom(e.target.value)} required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Lieu</label>
                  <input value={editLieu} onChange={e => setEditLieu(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Capacité</label>
                  <input type="number" value={editCapacite} onChange={e => setEditCapacite(e.target.value)} min={1} />
                </div>
                <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '.5rem' }}>
                  <button className="btn btn-primary btn-sm" onClick={saveEdit} disabled={loading || !editNom}>
                    {loading ? '…' : 'Enregistrer'}
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Annuler</button>
                </div>
              </div>
            )}

            {selected.plagesBloquees.length === 0
              ? <p className="text-muted text-sm">Aucune plage bloquée.</p>
              : selected.plagesBloquees.map(p => (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.5rem', padding: '.5rem .75rem', background: 'var(--bg-raised)', borderRadius: 'var(--radius)' }}>
                  <div>
                    <div style={{ fontSize: '.9rem' }}>
                      {formatInTimeZone(new Date(p.debut), 'Europe/Paris', 'EEE dd MMM HH:mm', { locale: fr })} → {formatInTimeZone(new Date(p.fin), 'Europe/Paris', 'EEE dd MMM HH:mm', { locale: fr })}
                    </div>
                    {p.motif && <div className="text-muted text-sm">{p.motif}</div>}
                  </div>
                  <button className="btn btn-danger btn-sm" onClick={() => deletePlage(selected.id, p.id)}>✕</button>
                </div>
              ))
            }

            <hr className="divider" />
            <h3 style={{ fontSize: '.85rem', fontFamily: 'var(--font-display)', color: 'var(--text-muted)' }}>Ajouter une plage bloquée</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.5rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Début</label>
                  <input type="datetime-local" value={plageDebut} onChange={e => setPlageDebut(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Fin</label>
                  <input type="datetime-local" value={plageFin} onChange={e => setPlageFin(e.target.value)} />
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Motif (optionnel)</label>
                <input value={plageMotif} onChange={e => setPlageMotif(e.target.value)} placeholder="Ex: Réunion orga" />
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => addPlage(selected.id)} disabled={loading || !plageDebut || !plageFin}>
                {loading ? '…' : 'Bloquer ce créneau'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
