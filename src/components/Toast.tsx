'use client'

import { useState, useRef, useCallback } from 'react'

type ToastType = 'error' | 'success'

interface ToastState {
  message: string
  type: ToastType
  visible: boolean
}

export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const showToast = useCallback((message: string, type: ToastType = 'error') => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ message, type, visible: true })
    toastTimer.current = setTimeout(() => setToast(null), 4000)
  }, [])

  const closeToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast(null)
  }, [])

  return { toast, showToast, closeToast }
}

export function Toast({ message, type, onClose }: {
  message: string
  type: ToastType
  onClose: () => void
}) {
  const isError = type === 'error'

  return (
    <>
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9998,
          background: 'rgba(0,0,0,.55)',
          animation: 'toastIn .2s ease-out',
        }}
      />
      <div
        role="alert"
        aria-live="assertive"
        style={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 9999,
          width: '480px',
          maxWidth: '90vw',
          padding: '2rem 2.5rem',
          borderRadius: '14px',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '1rem',
          boxShadow: '0 8px 40px rgba(0,0,0,.5)',
          background: isError ? '#2a1010' : '#0f2a18',
          border: `2px solid ${isError ? '#ef4444' : '#22c55e'}`,
          color: isError ? '#fca5a5' : '#86efac',
          fontSize: '1.1rem',
          lineHeight: '1.6',
          animation: 'toastIn .2s ease-out',
        }}
      >
        <span style={{ fontSize: '1.8rem', flexShrink: 0 }}>
          {isError ? '⚠️' : '✓'}
        </span>
        <span style={{ flex: 1 }}>{message}</span>
        <button
          onClick={onClose}
          aria-label="Fermer la notification"
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'inherit',
            opacity: .7,
            fontSize: '1rem',
            padding: '0 .2rem',
            flexShrink: 0,
            lineHeight: 1,
          }}
        >
          ✕
        </button>
      </div>
      <style jsx global>{`
        @keyframes toastIn {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </>
  )
}
