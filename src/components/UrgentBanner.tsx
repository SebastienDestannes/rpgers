'use client'
// src/components/UrgentBanner.tsx

import { useEffect, useState } from 'react'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'

interface UrgentAlert {
  id: number
  reponse: string
  table: {
    id: number
    titre: string
    systemeJeu: string
    startDatetime: string
    endDatetime: string
    salle: { nom: string } | null
  }
}

export default function UrgentBanner({ userId }: { userId: number }) {
  const [alerts, setAlerts] = useState<UrgentAlert[]>([])
  const [dismissed, setDismissed] = useState<Set<number>>(new Set())

  useEffect(() => {
    fetch('/api/urgent')
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setAlerts(data) })
      .catch(() => {})
  }, [userId])

  async function respond(alertId: number, reponse: 'yes' | 'no') {
    await fetch(`/api/urgent/${alertId}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reponse }),
    })
    setDismissed(prev => new Set([...prev, alertId]))
  }

  const visible = alerts.filter(a => !dismissed.has(a.id))
  if (visible.length === 0) return null

  return (
    <div className="container" style={{ paddingTop: '1rem' }}>
      <div className="urgent-banner fade-in">
        <div className="urgent-banner-title">
          🚨 Place{visible.length > 1 ? 's' : ''} disponible{visible.length > 1 ? 's' : ''} en urgence
        </div>

        {visible.map(alert => (
          <div key={alert.id} className="urgent-alert-item">
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '.95rem', color: 'var(--gold-light)' }}>
                {alert.table.titre}
              </div>
              <div className="text-muted text-sm" style={{ marginTop: '.2rem' }}>
                {alert.table.systemeJeu} — {alert.table.salle?.nom ?? 'Salle à confirmer'} —{' '}
                {formatInTimeZone(new Date(alert.table.startDatetime), 'Europe/Paris', 'HH:mm', { locale: fr })}
                {' → '}
                {formatInTimeZone(new Date(alert.table.endDatetime), 'Europe/Paris', 'HH:mm', { locale: fr })}
              </div>
            </div>
            <div className="flex gap-1">
              <button
                className="btn btn-primary btn-sm"
                onClick={() => respond(alert.id, 'yes')}
              >
                ✓ J&apos;y vais
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => respond(alert.id, 'no')}
              >
                ✗ Non merci
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
