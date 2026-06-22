// src/components/TableFilters.tsx
'use client'
import { useSearchFilters } from '@/hooks/useSearchFilters'
import { useState } from 'react'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'

interface Label {
  id: number
  nom: string
  couleur: string
  conflictsWith: number[]
  isAdult: boolean
}

interface Props {
  labels: Label[]
  mjs: string[]
  convDays: string[]
  UserIsAdult: boolean
}

export default function TableFilters({ labels, mjs, convDays, UserIsAdult }: Props) {
  const { filters, setFilter, resetFilters } = useSearchFilters()
  const [open, setOpen] = useState(false)

  // Les filtres actifs viennent du hook
  const filteredLabels = UserIsAdult ? labels : labels.filter(label => !label.isAdult);
  const activeLabels = filters.label
    ? (Array.isArray(filters.label) ? filters.label : [filters.label]).map(Number)
    : [];
  const filteredActiveLabels = activeLabels.filter((id: number) => filteredLabels.some(l => l.id === id));


  const hasFilters =
    filteredActiveLabels.length > 0 ||
    !!filters.mj ||
    filters.full === '1' ||
    filters.mygame === '1' ||
    filters.past === '1' ||
    !!filters.q

  // Calcule l'ensemble des IDs de labels grisés
  const disabledLabels = new Set(
    filteredActiveLabels.flatMap((id: number) => {
      const label = filteredLabels.find(l => l.id === id)
      return label?.conflictsWith ?? []
    })
  )

  function toggleLabel(id: number) {
    const current = filteredActiveLabels
    const next = current.includes(id)
      ? current.filter((l: number) => l !== id)
      : [...current, id]
    setFilter('label', next.length ? next.map(String) : undefined)
  }

  function reset() {
    resetFilters()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>

      {/* Recherche texte */}
      <input
        type="search"
        placeholder="Rechercher une tablée, un jeu…"
        defaultValue={filters.q ?? ''}
        onChange={e => {
          const val = e.target.value
          clearTimeout((window as unknown as { _qTimer?: ReturnType<typeof setTimeout> })._qTimer)
            ; (window as unknown as { _qTimer?: ReturnType<typeof setTimeout> })._qTimer = setTimeout(() => {
              setFilter('q', val || undefined)
            }, 400)
        }}
        style={{ width: '100%' }}
      />

      {/* Chips de jours */}
      <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
        {convDays.map(iso => {
          const day = new Date(iso)
          const dayStr = iso.slice(0, 10)
          const active = filters.date === dayStr
          return (
            <button
              key={iso}
              type="button"
              onClick={() => setFilter('date', active ? undefined : dayStr)}
              className="badge"
              style={{
                cursor: 'pointer',
                padding: '.35rem .9rem',
                fontSize: '.85rem',
                fontFamily: 'var(--font-display)',
                background: active ? 'var(--gold, #c9a84c)22' : 'transparent',
                borderColor: active ? 'var(--gold, #c9a84c)' : 'var(--color-border, #444)',
                color: active ? 'var(--gold, #c9a84c)' : 'var(--text-muted)',
                transition: 'all .15s',
              }}
            >
              {formatInTimeZone(day, 'Europe/Paris', 'EEE dd MMM', { locale: fr })}
            </button>
          )
        })}
      </div>

      {/* Bouton "Filtres" */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setOpen(o => !o)}
        >
          {open ? '🔼 Cacher les filtres' : '⚙️ Filtres'}
        </button>
        {!open && hasFilters && (
          <>
            <span style={{ fontSize: '.8rem', color: 'var(--gold, #c9a84c)' }}>
              Filtres actifs
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
              ✕ Réinitialiser
            </button>
          </>
        )}
      </div>

      {/* Panneau filtres avancés */}
      {open && (
        <div style={{
          background: 'var(--color-surface-alt, #1a1a2e)',
          borderRadius: '10px',
          padding: '1rem 1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}>
          <div style={{ display: 'flex', gap: '.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              value={filters.mj ?? ''}
              onChange={e => setFilter('mj', e.target.value || undefined)}
              style={{ minWidth: '150px' }}
            >
              <option value="">Tous les MJs</option>
              {mjs.map(mj => (
                <option key={mj} value={mj}>{mj}</option>
              ))}
            </select>

            <label className="tables-filter-label">
              <input
                type="checkbox"
                checked={filters.full === '1'}
                onChange={e => setFilter('full', e.target.checked ? '1' : undefined)}
              />
              Voir les parties complètes
            </label>

            <label className="tables-filter-label">
              <input
                type="checkbox"
                checked={filters.mygame === '1'}
                onChange={e => setFilter('mygame', e.target.checked ? '1' : undefined)}
              />
              Afficher mes parties
            </label>

            <label className="tables-filter-label">
              <input
                type="checkbox"
                checked={filters.past === '1'}
                onChange={e => setFilter('past', e.target.checked ? '1' : undefined)}
              />
              Afficher les parties du passé
            </label>

            {hasFilters && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={reset} style={{ whiteSpace: 'nowrap' }}>
                ✕ Réinitialiser
              </button>
            )}
          </div>

          {/* Labels */}
          {filteredLabels.length > 0 && (
            <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
              {filteredLabels.map(label => {
                const active = filteredActiveLabels.includes(label.id)
                const disabled = disabledLabels.has(label.id)
                return (
                  <button
                    key={label.id}
                    type="button"
                    onClick={() => !disabled && toggleLabel(label.id)}
                    className="badge"
                    style={{
                      cursor: disabled ? 'not-allowed' : 'pointer',
                      fontSize: '.78rem',
                      padding: '.25rem .7rem',
                      color: disabled ? 'var(--text-muted)' : label.couleur,
                      borderColor: disabled
                        ? 'var(--color-border, #444)'
                        : active ? label.couleur : label.couleur + '44',
                      background: disabled
                        ? 'transparent'
                        : active ? label.couleur + '33' : label.couleur + '11',
                      opacity: disabled ? 0.4 : 1,
                      transition: 'all .15s',
                    }}
                    aria-disabled={disabled}
                    title={disabled ? 'Incompatible avec un label déjà sélectionné' : undefined}
                  >
                    {active ? '✓ ' : ''}{label.nom}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}