'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { unregisterFromTable } from "@/lib/business/registrations.client";

interface Props {
  tableId: number
  user: { id: number; pseudo: string }
}

export default function AdminUnregisterButton({ tableId, user }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  async function handleUnregister() {
    if (!confirm(`Désinscrire ${ user.pseudo } de cette tablée ?`)) return
    setLoading(true)
    try {
      await unregisterFromTable(tableId, user.id)
      router.refresh()
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Erreur réseau.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      style={{ color: 'var(--red, #ef4444)' }}
      onClick={ handleUnregister }
      disabled={ loading }
      title={ `Désinscrire ${ user.pseudo }` }
      aria-label={ `Désinscrire ${ user.pseudo }` }
    >
      { loading ? '…' : 'Désinscrire' }
    </button>
  )
}