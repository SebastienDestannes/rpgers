// src/components/AdminAttributionClient.tsx
'use client'
import { useState, useMemo } from 'react'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'

interface TableRow { id: number; titre: string; debut: string; fin: string; createur: string; maxPlayers: number; salleId: number | null; salleNom: string | null }
interface SalleOption { id: number; nom: string; capacite: number | null }

export default function AdminAttributionClient({ tables: initial, salles }: { tables: TableRow[]; salles: SalleOption[] }) {
  const [tables, setTables] = useState(initial)
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState<number | null>(null)

  const filtered = useMemo(() =>
    tables.filter(t =>
      t.titre.toLowerCase().includes(search.toLowerCase()) ||
      t.createur.toLowerCase().includes(search.toLowerCase())
    ), [tables, search])

  async function assign(tableId: number, salleId: string) {
    setSaving(tableId)
    const res = await fetch(`/api/admin/tables/${tableId}/salle`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ salleId: salleId ? parseInt(salleId) : null }),
    })
    if (res.ok) {
      const salle = salles.find(s => s.id === parseInt(salleId)) ?? null
      setTables(prev => prev.map(t => t.id === tableId
        ? { ...t, salleId: salle?.id ?? null, salleNom: salle?.nom ?? null }
        : t
      ))
    }
    setSaving(null)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <input
        placeholder="Rechercher par titre ou MJ…"
        value={search}
        onChange={e => setSearch(e.target.value)}
        style={{ maxWidth: '24rem' }}
      />
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="data-table">
          <thead>
            <tr><th>Tablée</th><th>MJ</th><th>Max joueurs</th><th>Créneau</th><th>Salle</th></tr>
          </thead>
          <tbody>
            {filtered.map(t => (
              <tr key={t.id}>
                <td style={{ fontFamily: 'var(--font-display)' }}>{t.titre}</td>
                <td className="text-muted">{t.createur}</td>
                <td>{t.maxPlayers}</td>
                <td className="text-sm">
                  {formatInTimeZone(new Date(t.debut), 'Europe/Paris', 'EEE dd HH:mm', { locale: fr })}
                  {' → '}
                  {formatInTimeZone(new Date(t.fin), 'Europe/Paris', 'HH:mm', { locale: fr })}
                </td>
                <td>
                  <select
                    value={t.salleId ?? ''}
                    onChange={e => assign(t.id, e.target.value)}
                    disabled={saving === t.id}
                    style={{ minWidth: '8rem' }}
                  >
                    <option value="">— Non attribuée —</option>
                    {salles
                      .filter(s => {
                        if (s.id === t.salleId) return true
                        const occupied = tables.some(other =>
                          other.id !== t.id &&
                          other.salleId === s.id &&
                          new Date(other.debut) < new Date(t.fin) &&
                          new Date(other.fin) > new Date(t.debut)
                        )
                        if (occupied) return false
                        if (s.capacite !== null && s.capacite < t.maxPlayers) return false
                        return true
                      })
                      .map(s => (
                        <option key={s.id} value={s.id}>
                          {s.nom}{s.capacite !== null ? ` (${s.capacite} places)` : ''}
                        </option>
                      ))}
                  </select>
                  {saving === t.id && <span className="text-muted text-sm" style={{ marginLeft: '.5rem' }}>…</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}