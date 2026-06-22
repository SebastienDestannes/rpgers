'use client'
// src/components/AdminSallesClient.tsx

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'
import DateTimeGrid from './DateTimeGrid'
import { convention } from '@/lib/convention'


// ─── Types ────────────────────────────────────────────────────────────────────

interface PlageBloquee {
  id: number
  debut: string  // ISO string
  fin: string    // ISO string
  motif: string | null
}

interface TableCreneau {
  titre: string
  debut: string  // ISO string
  fin: string    // ISO string
}

interface Salle {
  id: number
  nom: string
  lieu: string | null
  capacite: number | null
  plagesBloquees: PlageBloquee[]
  tables: TableCreneau[]
}

// ─── Logique de statut ────────────────────────────────────────────────────────

// Un "créneau" unifié, qu'il vienne d'une table ou d'une plage bloquée
interface Creneau {
  label: string       // Titre de la table ou motif de la plage
  debut: Date
  fin: Date
  type: 'table' | 'plage'
}

type Statut = 'occupee' | 'bientot' | 'aujourd-hui' | 'libre'

interface StatutSalle {
  statut: Statut
  // Le prochain créneau qui justifie le statut (null si vraiment libre)
  prochain: Creneau | null
  // Texte humain : "dans 42 min", "à 14h30", "libre"
  description: string
}

/**
 * Calcule le statut d'une salle à un instant T (now).
 * On fusionne tables et plages bloquées en une liste de créneaux,
 * puis on cherche ce qui se passe maintenant ou prochainement.
 */
function calculerStatut(salle: Salle, now: Date): StatutSalle {
  // Construire la liste de tous les créneaux (tables + plages bloquées)
  const creneaux: Creneau[] = [
    ...salle.tables.map(t => ({
      label: t.titre,
      debut: new Date(t.debut),
      fin: new Date(t.fin),
      type: 'table' as const,
    })),
    ...salle.plagesBloquees.map(p => ({
      label: p.motif ?? 'Créneau bloqué',
      debut: new Date(p.debut),
      fin: new Date(p.fin),
      type: 'plage' as const,
    })),
  ]

  // Est-ce qu'un créneau est en cours maintenant ?
  const enCours = creneaux.find(c => c.debut <= now && c.fin > now)
  if (enCours) {
    return {
      statut: 'occupee',
      prochain: enCours,
      description: `Jusqu'à ${formatInTimeZone(enCours.fin, 'Europe/Paris', 'HH:mm', { locale: fr })}`,
    }
  }

  // Trier les créneaux futurs par date de début
  const futurs = creneaux
    .filter(c => c.debut > now)
    .sort((a, b) => a.debut.getTime() - b.debut.getTime())

  if (futurs.length === 0) {
    // Aucun créneau à venir
    return { statut: 'libre', prochain: null, description: 'Libre' }
  }

  const suivant = futurs[0]
  const diffMs = suivant.debut.getTime() - now.getTime()
  const diffMin = Math.floor(diffMs / 60_000)

  // Dans moins d'une heure
  if (diffMin < 60) {
    return {
      statut: 'bientot',
      prochain: suivant,
      description: `Dans ${diffMin} min`,
    }
  }

  // Même jour calendaire (en heure Paris)
  const debutParis = formatInTimeZone(suivant.debut, 'Europe/Paris', 'yyyy-MM-dd')
  const nowParis = formatInTimeZone(now, 'Europe/Paris', 'yyyy-MM-dd')

  if (debutParis === nowParis) {
    return {
      statut: 'aujourd-hui',
      prochain: suivant,
      description: `À ${formatInTimeZone(suivant.debut, 'Europe/Paris', 'HH:mm', { locale: fr })}`,
    }
  }

  // Occupation future mais pas aujourd'hui
  return {
    statut: 'libre',
    prochain: suivant,
    description: `Libre — prochain le ${formatInTimeZone(suivant.debut, 'Europe/Paris', 'EEE dd/MM', { locale: fr })}`,
  }
}

// ─── Couleurs par statut ──────────────────────────────────────────────────────

const STATUT_STYLE: Record<Statut, { border: string; badge: string; dot: string; label: string }> = {
  occupee: { border: '#e55353', badge: 'var(--danger, #e55353)', dot: '#e55353', label: 'Occupée' },
  bientot: { border: '#e8a020', badge: 'var(--warning, #e8a020)', dot: '#e8a020', label: 'Bientôt occupée' },
  'aujourd-hui': { border: '#c9914a', badge: 'var(--accent, #c9914a)', dot: '#c9914a', label: 'Occupée ce jour' },
  libre: { border: '#4caf7d', badge: '#4caf7d', dot: '#4caf7d', label: 'Libre' },
}

// ─── Composant principal ──────────────────────────────────────────────────────

export default function AdminSallesClient({
  salles: initial,
  convStart,
  convEnd,
}: {
  salles: Salle[]
  convStart: Date
  convEnd: Date
}) {
  const router = useRouter()
  const [salles, setSalles] = useState(initial)
  const [now, setNow] = useState(new Date())
  const [selected, setSelected] = useState<Salle | null>(null)

  // États du formulaire "ajouter une salle"
  const [showForm, setShowForm] = useState(false)
  const [nom, setNom] = useState('')
  const [lieu, setLieu] = useState('')
  const [capacite, setCapacite] = useState('')
  const [loading, setLoading] = useState(false)

  // États du panneau "modifier la salle sélectionnée"
  const [editing, setEditing] = useState(false)
  const [editNom, setEditNom] = useState('')
  const [editLieu, setEditLieu] = useState('')
  const [editCapacite, setEditCapacite] = useState('')

  // États du formulaire "ajouter une plage bloquée"
  const [showPlageForm, setShowPlageForm] = useState(false)
  const [startDay, setStartDay] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endDay, setEndDay] = useState('')
  const [endTime, setEndTime] = useState('')
  const [plageMotif, setPlageMotif] = useState('')

  // Rafraîchir l'heure toutes les minutes pour mettre à jour les statuts
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(interval)
  }, [])

  function handleStartDayChange(newStartDay: string) {
    setStartDay(newStartDay)
    if (endDay == '' || endDay.localeCompare(newStartDay) < 0) {
      setEndDay(newStartDay)
    }
  }

  // ─── Actions API ────────────────────────────────────────────────────────────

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

  async function addPlage(salleId: number) {
    if (!startDay || !startTime || !endDay || !endTime) return
    setLoading(true)
    const startDatetime = new Date(`${startDay}T${startTime}:00`)
    const endDatetime = new Date(`${endDay}T${endTime}:00`)
    const res = await fetch(`/api/admin/salles/${salleId}/plages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        debut: startDatetime.toISOString(),
        fin: endDatetime.toISOString(),
        motif: plageMotif || null,
      }),
    })
    if (res.ok) {
      const newPlage = await res.json()
      // Mise à jour locale sans rechargement de page
      const updater = (s: Salle) =>
        s.id === salleId ? { ...s, plagesBloquees: [...s.plagesBloquees, newPlage] } : s
      setSalles(prev => prev.map(updater))
      setSelected(prev => prev ? updater(prev) : prev)
      setStartDay('')
      setStartTime('')
      setEndDay('')
      setEndTime('')
      setPlageMotif('')
      setShowPlageForm(false)
    }
    setLoading(false)
  }

  async function deletePlage(salleId: number, plageId: number) {
    await fetch(`/api/admin/salles/${salleId}/plages/${plageId}`, { method: 'DELETE' })
    const updater = (s: Salle) =>
      s.id === salleId ? { ...s, plagesBloquees: s.plagesBloquees.filter(p => p.id !== plageId) } : s
    setSalles(prev => prev.map(updater))
    setSelected(prev => prev ? updater(prev) : prev)
  }

  // Ouvrir le formulaire d'édition pré-rempli
  function openEdit(s: Salle) {
    setEditing(true)
    setEditNom(s.nom)
    setEditLieu(s.lieu ?? '')
    setEditCapacite(s.capacite?.toString() ?? '')
  }

  // ─── Rendu ──────────────────────────────────────────────────────────────────

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Bouton + formulaire de création */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button className="btn btn-primary" onClick={() => setShowForm(v => !v)}>
          {showForm ? 'Annuler' : '+ Ajouter une salle'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={createSalle} className="card fade-in">
          <h2 style={{ fontSize: '1rem', marginBottom: '1rem' }}>Nouvelle salle</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem' }}>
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

      {/* Grille de cartes — responsive via auto-fill */}
      <div style={{
        display: 'grid',
        // Sur mobile : 1 colonne. Sur desktop : autant de colonnes que possible à 260px min.
        gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
        gap: '1rem',
      }}>
        {salles.filter(salle => !selected || salle.id === selected.id).map(salle => {
          const { statut, prochain, description } = calculerStatut(salle, now)
          const style = STATUT_STYLE[statut]
          const isSelected = selected?.id === salle.id

          return (
            <button
              key={salle.id}
              onClick={() => setSelected(isSelected ? null : salle)}
              style={{
                // Réinitialiser les styles par défaut du <button>
                all: 'unset',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '.5rem',
                padding: '1rem',
                borderRadius: 'var(--radius)',
                background: 'var(--bg-card)',
                // Bordure gauche colorée = indicateur visuel principal du statut
                borderLeft: `4px solid ${style.border}`,
                // Légère surbrillance si sélectionnée
                boxShadow: isSelected
                  ? `0 0 0 2px ${style.border}`
                  : '0 1px 3px rgba(0,0,0,.15)',
                transition: 'box-shadow .15s ease',
                textAlign: 'left',
              }}
            >
              {/* Ligne 1 : nom + dot de statut */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: '1rem', fontWeight: 600 }}>
                  {salle.nom}
                </span>
                {/* Petit rond coloré */}
                <span style={{
                  width: 10, height: 10, borderRadius: '50%',
                  background: style.dot, flexShrink: 0,
                }} />
              </div>

              {/* Ligne 2 : capacité */}
              {salle.capacite != null && (
                <span className="text-muted text-sm">
                  {salle.capacite} place{salle.capacite > 1 ? 's' : ''}
                  {salle.lieu ? ` · ${salle.lieu}` : ''}
                </span>
              )}

              {/* Ligne 3 : badge de statut + description temporelle */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '.4rem', flexWrap: 'wrap' }}>
                <span style={{
                  fontSize: '.75rem', fontWeight: 600, padding: '.15rem .5rem',
                  borderRadius: '999px', background: style.badge, color: '#fff',
                  lineHeight: 1.4,
                }}>
                  {style.label}
                </span>
                <span className="text-muted text-sm">{description}</span>
              </div>

              {/* Ligne 4 : aperçu du prochain créneau (label) */}
              {prochain && (
                <span style={{ fontSize: '.8rem', color: 'var(--text-secondary, var(--text-muted))', fontStyle: 'italic' }}>
                  {prochain.label}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* ── Panneau détail (affiché sous la grille quand une carte est sélectionnée) ── */}
      {selected && (() => {
        // On recalcule le statut pour la salle sélectionnée
        const { statut, description } = calculerStatut(selected, now)
        const style = STATUT_STYLE[statut]

        // Fusionner et trier tous les créneaux pour les afficher dans le détail
        const tousCreneaux: Creneau[] = [
          ...selected.tables.map(t => ({
            label: t.titre, debut: new Date(t.debut), fin: new Date(t.fin), type: 'table' as const,
          })),
          ...selected.plagesBloquees.map(p => ({
            label: p.motif ?? 'Créneau bloqué', debut: new Date(p.debut), fin: new Date(p.fin), type: 'plage' as const,
          })),
        ].sort((a, b) => a.debut.getTime() - b.debut.getTime())

        return (
          <div className="card fade-in" style={{ borderLeft: `4px solid ${style.border}` }}>
            {/* En-tête du panneau */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '.5rem' }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)} style={{ marginTop: '.25rem' }}>
                ← Toutes les salles
              </button>
              <div>
                <h2 style={{ fontSize: '1.1rem', marginBottom: '.2rem' }}>{selected.nom}</h2>
                <span className="text-muted text-sm">{description}</span>
              </div>
              <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
                {/* Bouton 1 : modifier les infos de la salle */}
                <button className="btn btn-outline btn-sm" onClick={() => openEdit(selected)}>
                  ✏️ Modifier cette salle
                </button>
                {/* Bouton 2 : ajouter/modifier une réservation (plage bloquée) */}
                <button className="btn btn-outline btn-sm" onClick={() => setShowPlageForm(v => !v)}>
                  🔒 {showPlageForm ? 'Annuler' : 'Ajouter une réservation'}
                </button>
                {/* Fermer le panneau */}
                <button className="btn btn-ghost btn-sm" onClick={() => { setSelected(null); setEditing(false); setShowPlageForm(false) }}>
                  ✕
                </button>
              </div>
            </div>

            {/* Formulaire d'édition des infos de la salle */}
            {editing && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '.5rem', padding: '.75rem', background: 'var(--bg-raised)', borderRadius: 'var(--radius)', marginBottom: '1rem' }}>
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

            {/* Formulaire d'ajout d'une plage bloquée */}
            {showPlageForm && (
              <div style={{ padding: '.75rem', background: 'var(--bg-raised)', borderRadius: 'var(--radius)', marginBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
                <h3 style={{ fontSize: '.85rem', fontFamily: 'var(--font-display)', color: 'var(--text-muted)', marginBottom: '.25rem' }}>
                  Nouvelle réservation
                </h3>
                <DateTimeGrid
                  convStart={convStart}
                  convEnd={convEnd}
                  startDay={startDay}
                  startTime={startTime}
                  endDay={endDay}
                  endTime={endTime}
                  onStartDayChange={handleStartDayChange}
                  onStartTimeChange={setStartTime}
                  onEndDayChange={setEndDay}
                  onEndTimeChange={setEndTime}
                />
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Motif (optionnel)</label>
                  <input value={plageMotif} onChange={e => setPlageMotif(e.target.value)} placeholder="Ex: Réunion orga" />
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => addPlage(selected.id)} disabled={loading || !startDay || !startTime || !endDay || !endTime}>
                  {loading ? '…' : 'Bloquer ce créneau'}
                </button>
              </div>
            )}

            {/* Liste de tous les créneaux (tables + plages bloquées) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
              {tousCreneaux.length === 0 && (
                <p className="text-muted text-sm">Aucun créneau pour cette salle.</p>
              )}
              {tousCreneaux.map((c, i) => {
                // Est-ce que ce créneau est en cours maintenant ?
                const enCours = c.debut <= now && c.fin > now
                return (
                  <div key={i} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    gap: '.5rem', padding: '.5rem .75rem',
                    background: enCours ? 'rgba(229,83,83,.08)' : 'var(--bg-raised)',
                    borderRadius: 'var(--radius)',
                    borderLeft: `3px solid ${enCours ? '#e55353' : c.type === 'plage' ? '#e8a020' : 'var(--accent)'}`,
                  }}>
                    <div>
                      {/* Label + type de créneau */}
                      <div style={{ fontSize: '.9rem', display: 'flex', gap: '.4rem', alignItems: 'center' }}>
                        <span>{c.type === 'plage' ? '🔒' : '🎲'}</span>
                        <span>{c.label}</span>
                        {enCours && <span style={{ fontSize: '.7rem', fontWeight: 700, color: '#e55353' }}>EN COURS</span>}
                      </div>
                      {/* Horaires */}
                      <div className="text-muted text-sm">
                        {formatInTimeZone(c.debut, 'Europe/Paris', 'EEE dd MMM HH:mm', { locale: fr })}
                        {' → '}
                        {formatInTimeZone(c.fin, 'Europe/Paris', 'HH:mm', { locale: fr })}
                        {/* Durée calculée */}
                        {' · '}
                        {Math.round((c.fin.getTime() - c.debut.getTime()) / 60_000)} min
                      </div>
                    </div>
                    {/* Supprimer uniquement les plages bloquées (pas les tables) */}
                    {c.type === 'plage' && (
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          // Retrouver l'id de la plage à partir de la date de début (clé unique fiable)
                          const plage = selected.plagesBloquees.find(p => new Date(p.debut).getTime() === c.debut.getTime())
                          if (plage) deletePlage(selected.id, plage.id)
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })()}
    </div>
  )
}