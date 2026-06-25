// src/lib/business/registrations.client.ts
// Fonctions appelables depuis des composants client ('use client')
// Aucune de ces fonctions ne doit importer prisma directement —
// elles passent uniquement par fetch() vers les routes API.

export async function unregisterFromTable(tableId: number, userId?: number) {
  let res: Response
  try {
    res = await fetch(`/api/tables/${tableId}/register`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userId ? { userId } : {}),
    })
  } catch (e) {
    throw new Error('Erreur réseau.', { cause: e })
  }
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.message || data.error || 'Erreur inconnue')
  }
  return data
}