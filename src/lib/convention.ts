// src/lib/convention.ts
// Les dates de la convention sont en dur dans le .env — pas de table en base.

export const convention = {
  name: process.env.CONVENTION_NAME ?? 'Critiquest',
  start: new Date(process.env.CONVENTION_START ?? '2025-10-17T18:00:00Z'),
  end: new Date(process.env.CONVENTION_END ?? '2025-10-19T23:00:00Z'),
}

/**
 * Vérifie le debut est entièrement dans les bornes de la convention.
 */
export function isNotBeforeConvention(debut: Date): boolean {
  return debut >= convention.start
}

/**
 * Vérifie la fin est entièrement dans les bornes de la convention.
 */
export function isNotAfterConvention(fin: Date): boolean {
  return fin <= convention.end
}

/**
 * Vérifie que le début n'est pas après la fin de la partie.
 */
export function isNotATimeTravel(debut: Date, fin: Date): boolean {
  return debut < fin
}

/**
 * Retourne true si la date est dans la convention (utilisé pour les checks UI).
 */
export function isConventionActive(): boolean {
  const now = new Date()
  return now >= convention.start && now <= convention.end
}
