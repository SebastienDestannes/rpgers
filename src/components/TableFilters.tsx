'use client'
// src/components/TableFilters.tsx

import { useRouter, usePathname } from 'next/navigation'
import { useCallback, useState } from 'react'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'

interface Label { id: number; nom: string; couleur: string }

interface Props {
  labels: Label[]
  mjs: string[]
  convDays: string[] // ISO strings des jours de la convention
  currentParams: {
    q?: string
    date?: string
    label?: string | string[]
    mj?: string
    full?: string
    mygame?: string
  }
}

export default function TableFilters({ labels, mjs, convDays, currentParams }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  // Labels actifs (peut y en avoir plusieurs)
  const activeLabels = currentParams.label
    ? (Array.isArray(currentParams.label) ? currentParams.label : [currentParams.label]).map(Number)
    : []

  const hasFilters =
    !!currentParams.q ||
    !!currentParams.date ||
    activeLabels.length > 0 ||
    !!currentParams.mj ||
    currentParams.full === '1' ||
    currentParams.mygame === '1'

  // ── Helpers pour mettre à jour l'URL ──────────────────────────────────
  const buildUrl = useCallback((updates: Record<string, string | string[] | undefined>) => {
    const p = new URLSearchParams()
    const merged = {
      q: currentParams.q,
      date: currentParams.date,
      mj: currentParams.mj,
      full: currentParams.full,
      label: currentParams.label,
      mygame: currentParams.mygame,
      ...updates,
    }
    if (merged.q) p.set('q', merged.q)
    if (merged.date) p.set('date', merged.date)
    if (merged.mj) p.set('mj', merged.mj)
    if (merged.full) p.set('full', merged.full)
    if (merged.mygame) p.set('mygame', merged.mygame)
    if (merged.label) {
      const arr = Array.isArray(merged.label) ? merged.label : [merged.label]
      arr.filter(Boolean).forEach(l => p.append('label', l))
    }
    const qs = p.toString()
    return qs ? `${pathname}?${qs}` : pathname
  }, [currentParams, pathname])

  function setParam(key: string, value: string | undefined) {
    router.push(buildUrl({ [key]: value || undefined }))
  }

  function toggleLabel(id: number) {
    const current = activeLabels
    const next = current.includes(id)
      ? current.filter(l => l !== id)
      : [...current, id]
    router.push(buildUrl({ label: next.length ? next.map(String) : undefined }))
  }

  function reset() {
    router.push(pathname)
  }

  
  return (
    <div style={{ marginBottom: '1.5rem' }}>

      {/* Bouton toggle */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: open ? '0.75rem' : 0 }}>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setOpen(o => !o)}
        >
          {open ? '🔼 Cacher la recherche' : '🔍 Rechercher / Filtrer'}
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

      {open && (
        <div style={{
          background: 'var(--color-surface-alt, #1a1a2e)',
          borderRadius: '10px',
          padding: '1rem 1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}>

      {/* Ligne 1 : recherche texte + MJ + full */}
      <div style={{ display: 'flex', gap: '.75rem', flexWrap: 'wrap', alignItems: 'center' }}>

        {/* Recherche texte */}
        <input
          type="search"
          placeholder="Rechercher une tablée, un jeu…"
          defaultValue={currentParams.q ?? ''}
          onChange={e => {
            const val = e.target.value
            // Debounce léger : on attend que l'utilisateur arrête de taper
            clearTimeout((window as unknown as { _qTimer?: ReturnType<typeof setTimeout> })._qTimer)
            ;(window as unknown as { _qTimer?: ReturnType<typeof setTimeout> })._qTimer = setTimeout(() => {
              setParam('q', val || undefined)
            }, 400)
          }}
          style={{ flex: '1', minWidth: '200px' }}
        />

        {/* Filtre MJ */}
        <select
          value={currentParams.mj ?? ''}
          onChange={e => setParam('mj', e.target.value || undefined)}
          style={{ minWidth: '150px' }}
        >
          <option value="">Tous les MJs</option>
          {mjs.map(mj => (
            <option key={mj} value={mj}>{mj}</option>
          ))}
        </select>

        {/* Parties pleines */}
        <label style={{ display: 'flex', alignItems: 'center', gap: '.4rem', cursor: 'pointer', whiteSpace: 'nowrap', fontSize: '.9rem' }}>
          <input
            type="checkbox"
            checked={currentParams.full === '1'}
            onChange={e => setParam('full', e.target.checked ? '1' : undefined)}
          />
          Afficher les parties pleines
        </label>

        {/* Mes Parties */}
        <label style={{ display: 'flex', alignItems: 'center', gap: '.4rem', cursor: 'pointer', whiteSpace: 'nowrap', fontSize: '.9rem' }}>
          <input
            type="checkbox"
            checked={currentParams.mygame === '1'}
            onChange={e => setParam('mygame', e.target.checked ? '1' : undefined)}
          />
          Afficher mes parties
        </label>

        {/* Reset */}
        {hasFilters && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={reset}
            style={{ whiteSpace: 'nowrap' }}
          >
            ✕ Réinitialiser
          </button>
        )}
      </div>

      {/* Ligne 2 : jours */}
      <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
        {convDays.map(iso => {
          const day = new Date(iso)
          const dayStr = iso.slice(0, 10)
          const active = currentParams.date === dayStr
          return (
            <button
              key={iso}
              type="button"
              onClick={() => setParam('date', active ? undefined : dayStr)}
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

      {/* Ligne 3 : labels */}
      {labels.length > 0 && (
        <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
          {labels.map(label => {
            const active = activeLabels.includes(label.id)
            return (
              <button
                key={label.id}
                type="button"
                onClick={() => toggleLabel(label.id)}
                className="badge"
                style={{
                  cursor: 'pointer',
                  fontSize: '.78rem',
                  padding: '.25rem .7rem',
                  color: label.couleur,
                  borderColor: active ? label.couleur : label.couleur + '44',
                  background: active ? label.couleur + '33' : label.couleur + '11',
                  transition: 'all .15s',
                }}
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
