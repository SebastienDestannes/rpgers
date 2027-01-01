// src/lib/auth/attempts.ts
// Compteur de tentatives de connexion. En mémoire du processus : il ralentit un script
// et repart à zéro au redémarrage. Un vrai limiteur partagé demanderait un stockage commun.

const MAX_ATTEMPTS = 5
const WINDOW_MS = 15 * 60 * 1000

type Attempt = { count: number; firstAt: number }

const attempts = new Map<string, Attempt>()

export function isThrottled(key: string): boolean {
  const k = key.trim().toLowerCase()
  const entry = attempts.get(k)
  if (!entry) return false
  if (Date.now() - entry.firstAt > WINDOW_MS) {
    attempts.delete(k)
    return false
  }
  return entry.count >= MAX_ATTEMPTS
}

export function recordFailure(key: string): void {
  const k = key.trim().toLowerCase()
  const entry = attempts.get(k)
  if (!entry || Date.now() - entry.firstAt > WINDOW_MS) {
    attempts.set(k, { count: 1, firstAt: Date.now() })
    return
  }
  entry.count += 1
}

export function resetAttempts(key: string): void {
  attempts.delete(key.trim().toLowerCase())
}
