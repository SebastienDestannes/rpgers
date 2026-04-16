// src/lib/convention.ts
// Les dates de la convention sont en dur dans le .env — pas de table en base.

export const convention = {
  name: process.env.CONVENTION_NAME ?? 'Critiquest',
  start: new Date(process.env.CONVENTION_START ?? '2025-10-17T18:00:00Z'),
  end: new Date(process.env.CONVENTION_END ?? '2025-10-19T23:00:00Z'),
}

/**
 * Vérifie qu'un créneau [debut, fin] est entièrement dans les bornes de la convention.
 */
export function isInConvention(debut: Date, fin: Date): boolean {
  return debut >= convention.start && fin <= convention.end && debut < fin
}

/**
 * Retourne true si la date est dans la convention (utilisé pour les checks UI).
 */
export function isConventionActive(): boolean {
  const now = new Date()
  return now >= convention.start && now <= convention.end
}
