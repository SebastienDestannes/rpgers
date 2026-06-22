'use client'

import { type LabelConflict } from '@/lib/business/labelConflicts'

interface Label {
  id: number
  nom: string
  couleur: string
}

interface Props {
  labels: Label[]
  selectedLabels: number[]
  activeConflicts: LabelConflict[]
  onToggle: (id: number) => void
}

export default function LabelSelector({ labels, selectedLabels, activeConflicts, onToggle }: Props) {
  if (labels.length === 0) return null

  return (
    <div className="form-group">
      <label>Labels</label>
      <div className="flex flex-wrap gap-1" style={{ marginTop: '.25rem' }}>
        {labels.map(label => {
          const selected = selectedLabels.includes(label.id)
          const enConflit = selected && activeConflicts.some(
            c => c.labelA === label.nom || c.labelB === label.nom
          )
          return (
            <button
              key={label.id}
              type="button"
              onClick={() => onToggle(label.id)}
              className="badge"
              style={{
                cursor: 'pointer',
                color: enConflit ? 'var(--color-error, #ef4444)' : label.couleur,
                borderColor: enConflit
                  ? 'var(--color-error, #ef4444)'
                  : label.couleur + (selected ? 'cc' : '44'),
                background: enConflit
                  ? '#ef444422'
                  : selected ? label.couleur + '33' : label.couleur + '11',
                transition: 'all .15s',
                fontSize: '.8rem',
                padding: '.25rem .7rem',
              }}
            >
              {enConflit ? '⚠️ ' : selected ? '✓ ' : ''}{label.nom}
            </button>
          )
        })}
      </div>

      {activeConflicts.length > 0 && (
        <div style={{
          marginTop: '.5rem',
          padding: '.5rem .75rem',
          borderRadius: '6px',
          background: '#ef444415',
          border: '1px solid #ef444440',
          color: 'var(--color-error, #ef4444)',
          fontSize: '.85rem',
        }}>
          ⚠️ Labels incompatibles :{' '}
          {activeConflicts.map((c, i) => (
            <span key={i}>
              {i > 0 && ', '}
              <strong>&quot;{c.labelA}&quot;</strong> et <strong>&quot;{c.labelB}&quot;</strong>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
