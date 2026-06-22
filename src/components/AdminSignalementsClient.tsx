// src/components/AdminSignalementsClient.tsx
'use client'

import { useState } from 'react'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'
import Link from 'next/link'

interface Signalement {
  id: number
  type: string
  message: string
  statut: string
  reponseAdmin: string | null
  createdAt: string
  user: { id: number; pseudo: string }
  salle: { id: number; nom: string } | null  // anciennement table: { id; titre }
}

const typeLabels: Record<string, string> = {
  info: '💬 Info', demande: '🙋 Demande', probleme: '⚠️ Problème', bug: '🐛 Bug',
}

const statutColors: Record<string, string> = {
  nouveau: 'var(--amber)', lu: 'var(--blue-light)', traite: 'var(--green-light)',
}

export default function AdminSignalementsClient({ signalements: initial }: { signalements: Signalement[] }) {
  const [items, setItems] = useState(initial)
  const [selected, setSelected] = useState<Signalement | null>(null)
  const [reponse, setReponse] = useState('')
  const [loading, setLoading] = useState(false)

  async function updateStatut(id: number, statut: string, reponseAdmin?: string) {
    setLoading(true)
    const res = await fetch(`/api/admin/signalements/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ statut, reponseAdmin }),
    })
    if (res.ok) {
      const updated = await res.json()
      setItems(prev => prev.map(s => s.id === id ? { ...s, ...updated } : s))
      if (selected?.id === id) setSelected(s => s ? { ...s, statut, reponseAdmin: reponseAdmin ?? s.reponseAdmin } : null)
    }
    setLoading(false)
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 1fr' : '1fr', gap: '1rem' }}>
      {/* Liste */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Type</th>
              <th>De</th>
              <th>Salle</th>
              <th>Date</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {items.map(s => (
              <tr
                key={s.id}
                onClick={() => { setSelected(s); setReponse(s.reponseAdmin ?? '') }}
                style={{ cursor: 'pointer', background: selected?.id === s.id ? 'rgba(201,145,74,.06)' : undefined }}
              >
                <td>{typeLabels[s.type]}</td>
                <td>{s.user.pseudo}</td>
                <td>{s.salle ? <Link href={`/admin/salles/${s.salle.id}`} onClick={e => e.stopPropagation()}>{s.salle.nom.slice(0, 20)}</Link> : '—'}</td>
                <td className="text-muted" style={{ fontSize: '.8rem' }}>
                  {formatInTimeZone(new Date(s.createdAt), 'Europe/Paris', 'dd/MM HH:mm', { locale: fr })}
                </td>
                <td>
                  <span style={{ color: statutColors[s.statut], fontFamily: 'var(--font-display)', fontSize: '.75rem', letterSpacing: '.04em' }}>
                    {s.statut}
                  </span>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>Aucun signalement</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Détail */}
      {selected && (
        <div className="card fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '.8rem', color: 'var(--text-muted)', marginBottom: '.25rem' }}>
                {typeLabels[selected.type]} — {selected.user.pseudo}
              </div>
              {selected.salle && (
                <div style={{ fontSize: '.85rem', color: 'var(--text-muted)' }}>Salle : {selected.salle.nom}</div>
              )}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>✕</button>
          </div>

          <div style={{ background: 'var(--bg-raised)', borderRadius: 'var(--radius)', padding: '1rem', fontSize: '.95rem', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
            {selected.message}
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Réponse (l'utilisateur peut voir la reponse)</label>
            <textarea
              value={reponse}
              onChange={e => setReponse(e.target.value)}
              placeholder="Réponse visible par l'utilisateur"
              style={{ minHeight: '80px' }}
            />
          </div>

          <div className="flex gap-1 flex-wrap">
            {selected.statut !== 'lu' && selected.statut !== 'traite' && (
              <button className="btn btn-ghost btn-sm" onClick={() => updateStatut(selected.id, 'lu')} disabled={loading}>
                Marquer lu
              </button>
            )}
            {selected.statut === 'lu' && (
              <button
                className="btn btn-primary btn-sm"
                onClick={() => updateStatut(selected.id, 'traite', reponse || undefined)}
                disabled={loading}
              >
                {loading ? '…' : 'Marquer traité'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
