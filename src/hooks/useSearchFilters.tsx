// src/hooks/useSearchFilters.ts
'use client'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'

// ── Clé de stockage localStorage ─────────────────────────────────────────────
const STORAGE_KEY = 'table_filters'

// ── Helpers localStorage ──────────────────────────────────────────────────────

// Lit les filtres sauvegardés, retourne null si absent ou expiré (24h)
function getStoredFilters() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (data.timestamp && Date.now() - data.timestamp > 1000 * 60 * 60 * 2) {
      localStorage.removeItem(STORAGE_KEY)
      return null
    }
    return data.filters ?? null
  } catch {
    return null
  }
}

// Sauvegarde les filtres avec un timestamp
function saveStoredFilters(filters: object) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ filters, timestamp: Date.now() }))
  } catch {
    // Silencieux en mode privé
  }
}

// Supprime les filtres sauvegardés
export function clearStoredFilters() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Silencieux
  }
}

// ── Hook principal ────────────────────────────────────────────────────────────

export function useSearchFilters() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  // ── Initialisation : URL > localStorage > vide ────────────────────────────
  const [filters, setFilters] = useState(() => {
    const urlParams = {
      q: searchParams.get('q') || undefined,
      date: searchParams.get('date') || undefined,
      // getAll retourne [] si absent — on normalise en undefined
      label: searchParams.getAll('label').length ? searchParams.getAll('label') : undefined,
      mj: searchParams.get('mj') || undefined,
      full: searchParams.get('full') || undefined,
      mygame: searchParams.get('mygame') || undefined,
      past: searchParams.get('past') || undefined,
    }

    const hasUrlParams = Object.values(urlParams).some(v =>
      v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)
    )

    if (hasUrlParams) {
      // URL présente → elle fait foi, on sync localStorage
      saveStoredFilters(urlParams)
      return urlParams
    }

    // Pas de params URL → on tente de restaurer depuis localStorage
    // (cas typique : retour depuis une fiche tablée vers la liste)
    return getStoredFilters() ?? {}
  })

  // ── Restauration au montage : si localStorage a des filtres mais l'URL est vide ─
  // Cela se produit quand l'utilisateur revient sur "/" depuis une page sans params.
  // On pousse les filtres dans l'URL pour que la page serveur les prenne en compte.
  useEffect(() => {
    const hasUrlParams = searchParams.toString() !== ''
    if (!hasUrlParams && Object.keys(filters).length > 0) {
      const params = new URLSearchParams()
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          if (Array.isArray(v)) {
            v.filter(Boolean).forEach(item => params.append(k, String(item)))
          } else {
            params.set(k, String(v))
          }
        }
      })
      const queryString = params.toString()
      if (queryString) router.replace(`${pathname}?${queryString}`)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // ← intentionnellement vide : on veut exécuter ça UNE seule fois au montage

  // ── Sync localStorage quand les filtres changent ──────────────────────────
  useEffect(() => {
    if (Object.keys(filters).length > 0) {
      saveStoredFilters(filters)
    } else {
      clearStoredFilters()
    }
  }, [filters])

  // ── Sync state quand l'URL change (navigation externe) ───────────────────
  useEffect(() => {
    const urlParams = {
      q: searchParams.get('q') || undefined,
      date: searchParams.get('date') || undefined,
      // Même correction que dans le useState : tableau vide → undefined
      label: searchParams.getAll('label').length ? searchParams.getAll('label') : undefined,
      mj: searchParams.get('mj') || undefined,
      full: searchParams.get('full') || undefined,
      mygame: searchParams.get('mygame') || undefined,
      past: searchParams.get('past') || undefined,
    }

    const hasUrlParams = Object.values(urlParams).some(v =>
      v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)
    )

    if (hasUrlParams) {
      // On ne met à jour que si les params URL diffèrent vraiment du state
      if (JSON.stringify(urlParams) !== JSON.stringify(filters)) {
        setFilters(urlParams)
      }
    }
  }, [searchParams]) // ← se déclenche à chaque changement d'URL

  // ── Mettre à jour un filtre et pousser dans l'URL ─────────────────────────
  const setFilter = useCallback((key: string, value: string | string[] | undefined | null) => {
    // Normaliser la valeur : vide/null/tableau vide → undefined
    let cleanValue: string | string[] | undefined = value as string | string[] | undefined
    if (Array.isArray(cleanValue) && cleanValue.length === 0) cleanValue = undefined
    if (cleanValue === '' || cleanValue === null) cleanValue = undefined

    const newFilters = { ...filters, [key]: cleanValue }

    // Supprimer les clés undefined pour garder l'objet propre
    Object.keys(newFilters).forEach(k => {
      const v = newFilters[k as keyof typeof newFilters]
      if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) {
        delete newFilters[k as keyof typeof newFilters]
      }
    })

    setFilters(newFilters)

    // Construire l'URL avec les nouveaux filtres
    const params = new URLSearchParams()
    Object.entries(newFilters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        if (Array.isArray(v)) {
          v.filter(Boolean).forEach(item => params.append(k, String(item)))
        } else {
          params.set(k, String(v))
        }
      }
    })

    const queryString = params.toString()
    router.push(queryString ? `${pathname}?${queryString}` : pathname)
  }, [filters, pathname, router])

  // ── Réinitialiser tous les filtres ────────────────────────────────────────
  const resetFilters = useCallback(() => {
    setFilters({})
    clearStoredFilters()
    router.push(pathname)
  }, [pathname, router])

  return { filters, setFilter, resetFilters }
}