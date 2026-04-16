'use client'
// src/components/TableCard.tsx

import Link from 'next/link'
import clsx from 'clsx'
import { useState, useEffect } from 'react'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'

interface Label { id: number; nom: string; couleur: string }
interface TableCardProps {
  table: {
    id: number
    titre: string
    description: string
    systemeJeu: string
    statut: string
    startDatetime: string | Date
    endDatetime: string | Date
    maxPlayers: number
    reservedByHost: number
    adminPlaces: number
    owner: { id: number; pseudo: string }
    salle: { nom: string; lieu?: string | null } | null
    labels: Array<{ label: Label }>
    registrations: Array<{ userId: number; statut: string }>
    _count: { registrations: number }
  }
  isRegistered: boolean
  currentUserId?: number
}

export default function TableCard({ table, isRegistered, currentUserId }: TableCardProps) {
  const confirmed = table._count.registrations
  const waiting = table.registrations.filter(r => r.statut === 'waiting').length
  const pct = Math.min((confirmed / table.maxPlayers) * 100, 100)
  const isUrgent = table.statut === 'urgent'
  const isFull = table.statut === 'full'
  const isOwner = currentUserId === table.owner.id

  const start = new Date(table.startDatetime)
  const end = new Date(table.endDatetime)

  const [sameDay, setSameDay] = useState(false)
  useEffect(() => {
    const now = new Date()
    setSameDay(
      now.getFullYear() === start.getFullYear() &&
      now.getMonth() === start.getMonth() &&
      now.getDate() === start.getDate()
    )
  }, [start])

  // Durée

  const durationMs = end.getTime() - start.getTime()
  const durationH = Math.floor(durationMs / 3600000)
  const durationMin = Math.floor((durationMs % 3600000) / 60000)
  const durationLabel = durationMin > 0 ? `${durationH}h${String(durationMin).padStart(2, '0')}` : `${durationH}h`

  function statusBadge() {
    if (isUrgent) return <span className="badge badge-urgent">🚨 Urgent</span>
    if (isFull && waiting === 0) return <span className="badge badge-full">Complet</span>
    if (isFull && waiting < 3) return <span className="badge badge-waiting">Liste d&apos;attente</span>
    if (!sameDay && confirmed >= table.maxPlayers - table.reservedByHost - table.adminPlaces)
      return <span className="badge badge-waiting">Places admin</span>
    return <span className="badge badge-open">Ouvert</span>
  }

  return (
    <Link href={`/tables/${table.id}`} style={{ textDecoration: 'none' }}>
      <article className={clsx('card table-card', { urgent: isUrgent })}>
        <div className="table-card-header">
          <h3 className="table-card-title">{table.titre}</h3>
          {statusBadge()}
        </div>

        <div className="table-card-meta">
          <span>🎲 {table.systemeJeu}</span>
          <span>👤 MJ : {table.owner.pseudo}</span>
          {table.salle && <span>📍 {table.salle.nom}</span>}
          <span>
            {'Départ : '}
            {formatInTimeZone(start, 'Europe/Paris', 'EEE dd MMM HH:mm', { locale: fr })}
          </span>
          <span>
            {' Durée : '}
            <dd>{durationLabel}</dd>
          </span>
        </div>

        <p style={{ fontSize: '.9rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          {table.description.length > 120
            ? table.description.slice(0, 120) + '…'
            : table.description}
        </p>

        {table.labels.length > 0 && (
          <div className="table-card-labels">
            {table.labels.map(({ label }) => (
              <span
                key={label.id}
                className="badge"
                style={{ color: label.couleur, borderColor: label.couleur + '55', background: label.couleur + '18' }}
              >
                {label.nom}
              </span>
            ))}
          </div>
        )}

        <div className="table-card-footer">
          <div className="players-bar" style={{ flex: 1, marginRight: '1rem' }}>
            <div className="flex justify-between text-sm text-muted" style={{ marginBottom: '.3rem' }}>
              <span>{confirmed} / {table.maxPlayers} joueurs</span>
              {waiting > 0 && <span>{waiting} en attente</span>}
            </div>
            <div className="players-bar-track">
              <div
                className={clsx('players-bar-fill', { full: isFull, urgent: isUrgent })}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {isRegistered && (
            <span style={{ fontSize: '.8rem', color: 'var(--green-light)', fontFamily: 'var(--font-display)', letterSpacing: '.04em' }}>
              ✓ Inscrit
            </span>
          )}
          {isOwner && (
            <span style={{ fontSize: '.8rem', color: 'var(--gold)', fontFamily: 'var(--font-display)', letterSpacing: '.04em' }}>
              ⚔ MJ
            </span>
          )}
        </div>
      </article>
    </Link>
  )
}
