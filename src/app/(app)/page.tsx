// src/app/(app)/page.tsx
import { getSession } from '@/lib/auth/session'
import prisma from '@/lib/db/prisma'
import Link from 'next/link'
import TableCard from '@/components/TableCard'
import { convention } from '@/lib/convention'
import { formatInTimeZone } from 'date-fns-tz'
import { fr } from 'date-fns/locale'
import TableFilters from '@/components/TableFilters'

export const dynamic = 'force-dynamic'

interface SearchParams {
  q?: string
  date?: string
  label?: string | string[]
  mj?: string
  full?: string
  mygame?: string
}

export default async function HomePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await getSession()
  const params = await searchParams

  // ── Construire le filtre Prisma ──────────────────────────────────────────
  const where: NonNullable<Parameters<typeof prisma.table.findMany>[0]>['where'] = {
    statut: { not: 'canceled' },
  }

  // Recherche texte (titre, système de jeu, pseudo MJ)
  if (params.q?.trim()) {
    const q = params.q.trim()
    where.OR = [
      { titre: { contains: q, mode: 'insensitive' } },
      { systemeJeu: { contains: q, mode: 'insensitive' } },
      { owner: { pseudo: { contains: q, mode: 'insensitive' } } },
    ]
  }

  // Filtre par MJ (pseudo exact)
  if (params.mj?.trim()) {
    where.owner = { pseudo: { contains: params.mj.trim(), mode: 'insensitive' } }
  }

  // Filtre par date (jour de la convention)
  if (params.date) {
    const day = new Date(params.date)
    const nextDay = new Date(day)
    nextDay.setDate(nextDay.getDate() + 1)
    where.startDatetime = { gte: day, lt: nextDay }
  }

  // Filtre par labels (plusieurs possibles)
  if (params.label) {
    const labelIds = (Array.isArray(params.label) ? params.label : [params.label])
      .map(Number)
      .filter(Boolean)
    if (labelIds.length > 0) {
      where.labels = { some: { labelId: { in: labelIds } } }
    }
  }

  // ── Fetch tablées filtrées ───────────────────────────────────────────────
  const tables = await prisma.table.findMany({
    where,
    include: {
      owner: { select: { id: true, pseudo: true } },
      salle: { select: { nom: true, lieu: true } },
      labels: { include: { label: true } },
      registrations: {
        where: { statut: { in: ['confirmed', 'waiting'] } },
        select: { userId: true, statut: true },
      },
      _count: { select: { registrations: { where: { statut: 'confirmed' } } } },
    },
    orderBy: { startDatetime: 'asc' },
  })

  // Filtre "parties pleines"
  const afterFullFilter = params.full === '1' || (params.mygame === '1' && session)
    ? tables
    : tables.filter(t => {
      const confirmed = t._count.registrations
      const free = t.maxPlayers - t.reservedByHost - t.adminPlaces - confirmed
      return free > 0 && t.statut !== 'full'
    })

  // Filtre "mes parties" (MJ ou PJ)
  const filteredTables = params.mygame === '1' && session
    ? afterFullFilter.filter(t =>
      t.ownerId === session.userId ||
      t.registrations.some(r => r.userId === session.userId)
    )
    : afterFullFilter

  const myRegistrations = session
    ? new Set(
      filteredTables
        .filter(t => t.registrations.some(r => r.userId === session.userId))
        .map(t => t.id)
    )
    : new Set<number>()

  // ── Labels pour les filtres ──────────────────────────────────────────────
  const allLabels = await prisma.label.findMany({
    where: { isSystem: false },
    orderBy: { nom: 'asc' },
  })

  // ── MJs distincts pour l'autocomplétion ─────────────────────────────────
  const allMJs = await prisma.user.findMany({
    where: { ownedTables: { some: { statut: { not: 'canceled' } } } },
    select: { pseudo: true },
    orderBy: { pseudo: 'asc' },
  })

  // ── Jours de la convention ───────────────────────────────────────────────
  const convDays: Date[] = []
  const cursor = new Date(convention.start)
  cursor.setHours(0, 0, 0, 0)
  const endDay = new Date(convention.end)
  endDay.setHours(0, 0, 0, 0)
  while (cursor <= endDay) {
    convDays.push(new Date(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }

  return (
    <>
      <div className="page-header">
        <div className="page-header-inner">
          <div>
            <h1>{convention.name}</h1>
            <p className="text-muted" style={{ marginTop: '.4rem' }}>
              {'Du '}
              {formatInTimeZone(convention.start, 'Europe/Paris', 'dd MMM', { locale: fr })}
              {' au '}
              {formatInTimeZone(convention.end, 'Europe/Paris', 'dd MMM yyyy', { locale: fr })}
              {' · '}
              {filteredTables.length} tablée{filteredTables.length > 1 ? 's' : ''}
              {filteredTables.length !== tables.length && (
                <span style={{ color: 'var(--text-faint)' }}> (sur {tables.length} au total)</span>
              )}
            </p>
          </div>
          <Link href="/tables/new" className="btn btn-primary">
            + Proposer une tablée
          </Link>
        </div>
      </div>

      <TableFilters
        labels={allLabels}
        mjs={allMJs.map(u => u.pseudo)}
        convDays={convDays.map(d => d.toISOString())}
        currentParams={params}
      />

      {filteredTables.length === 0 ? (
        <div className="card text-center" style={{ padding: '3rem' }}>
          <div className="ornament">🎲</div>
          <p className="text-muted mt-2">
            Aucune tablée ne correspond à ces filtres.
          </p>
          <Link href="/" className="btn btn-ghost" style={{ marginTop: '1rem' }}>
            Réinitialiser les filtres
          </Link>
        </div>
      ) : (
        <div className="tables-grid">
          {filteredTables.map(table => (
            <TableCard
              key={table.id}
              table={table}
              isRegistered={myRegistrations.has(table.id)}
              currentUserId={session?.userId}
            />
          ))}
        </div>
      )}
    </>
  )
}