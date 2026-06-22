'use client'

import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'
import { getDays } from '@/lib/dates'

interface Props {
  convStart: Date
  convEnd: Date
  startDay: string
  startTime: string
  endDay: string
  endTime: string
  onStartDayChange: (day: string) => void
  onStartTimeChange: (time: string) => void
  onEndDayChange: (day: string) => void
  onEndTimeChange: (time: string) => void
}

export default function DateTimeGrid({
  convStart, convEnd,
  startDay, startTime, endDay, endTime,
  onStartDayChange, onStartTimeChange, onEndDayChange, onEndTimeChange,
}: Props) {
  const days = getDays(convStart, convEnd)

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(8em, 1fr))', gap: '1rem' }}>
      <div className="form-group">
        <label>Jour de début *</label>
        <select value={startDay} onChange={e => onStartDayChange(e.target.value)} required>
          <option value="">— Choisir —</option>
          {days.map(d => {
            const val = formatInTimeZone(d, 'Europe/Paris', 'yyyy-MM-dd', { locale: fr })
            const label = formatInTimeZone(d, 'Europe/Paris', 'EEEE d MMM', { locale: fr })
            return <option key={val} value={val}>{label}</option>
          })}
        </select>
      </div>
      <div className="form-group">
        <label>Heure de début *</label>
        <input type="time" value={startTime} onChange={e => onStartTimeChange(e.target.value)} required />
      </div>
      <div className="form-group">
        <label>Jour de fin *</label>
        <select value={endDay} onChange={e => onEndDayChange(e.target.value)} required>
          <option value="">— Choisir —</option>
          {days.map(d => {
            const val = formatInTimeZone(d, 'Europe/Paris', 'yyyy-MM-dd', { locale: fr })
            const label = formatInTimeZone(d, 'Europe/Paris', 'EEEE d MMM', { locale: fr })
            return <option key={val} value={val}>{label}</option>
          })}
        </select>
      </div>
      <div className="form-group">
        <label>Heure de fin *</label>
        <input type="time" value={endTime} onChange={e => onEndTimeChange(e.target.value)} required />
      </div>
    </div>
  )
}
