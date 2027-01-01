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
  past?: string
}

export default async function HomePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await getSession()
  const params = await searchParams

  // On récupère les labels
  const labels = await prisma.label.findMany({
    where: {
      isSystem: false,
      ...(session?.isAdult ? {} : { isAdult: false }),
    },
    orderBy: { nom: 'asc' },
    include: {
      conflictsAsA: { select: { labelIdB: true } },
      conflictsAsB: { select: { labelIdA: true } },
    },
  })

  const labelsAvecConflits = labels.map(l => ({
    id: l.id,
    nom: l.nom,
    couleur: l.couleur,
    conflictsWith: [
      ...l.conflictsAsA.map(c => c.labelIdB),
      ...l.conflictsAsB.map(c => c.labelIdA),
    ],
    isAdult: l.isAdult,
  }))

  const userIsAdult = session?.isAdult ?? false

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
      // Seule l'inscription du lecteur sort de la base : la liste complète des
      // identifiants partait sinon dans la charge RSC de chaque visiteur.
      registrations: {
        where: { statut: 'confirmed', userId: session?.userId ?? -1 },
        select: { userId: true, statut: true },
      },
      _count: { select: { registrations: { where: { statut: 'confirmed' } } } },
    },
    orderBy: { startDatetime: 'asc' },
  })

  // ── Calcul des places, une seule fois par tablée ─────────────────────────
  // On calcule ici toutes les infos "places" dont on aura besoin plus loin
  // dans le fichier (filtre "complet", catégorisation par section, etc).
  // Avant, ces calculs étaient refaits 3 fois à des endroits différents,
  // avec des formules légèrement différentes -> source de bugs.
  const tablesEnrichies = tables.map(table => {
    const confirmed = table._count.registrations

    // Places libres en comptant absolument toutes les places (admin incluses)
    const placesLibresTotal = table.maxPlayers - confirmed

    // Places accessibles à un joueur "normal" : on retire les places réservées aux admins.
    // (Une fois à moins d'1h du début, la tablée passe "urgente" - cf plus bas -
    // et ce champ n'est alors plus utilisé pour la catégorisation : les places
    // admin sont gérées séparément via la section "urgentes".)
    const placesLibresPubliques = table.maxPlayers - table.adminPlaces - confirmed

    // Une tablée est "complète" si plus aucune place n'est libre (même les places admin),
    // ou si son statut en base le dit explicitement
    const estComplete = placesLibresTotal <= 0 || table.statut === 'full'

    // Une tablée n'a "que des places admin" si elle n'est pas complète,
    // mais que les places publiques, elles, sont épuisées
    // -> ces places sont à aller chercher directement à la tente JDR
    const estPlacesAdminUniquement = !estComplete && placesLibresPubliques <= 0

    return {
      ...table,
      confirmed,
      placesLibresTotal,
      placesLibresPubliques,
      estComplete,
      estPlacesAdminUniquement,
    }
  })

  // ── Filtre "afficher les tablées complètes" ──────────────────────────────
  // Important : on ne retire ici QUE les tablées vraiment complètes.
  // On garde bien les tablées "places admin uniquement", qui doivent pouvoir
  // s'afficher dans leur propre section plus bas.
  const afterFullFilter = params.full === '1' || (params.mygame === '1' && session)
    ? tablesEnrichies
    : tablesEnrichies.filter(t => !t.estComplete)

  // Filtre "mes parties" (MJ ou PJ)
  const filteredTables = params.mygame === '1' && session
    ? afterFullFilter.filter(t =>
      t.ownerId === session.userId ||
      t.registrations.some(r => r.userId === session.userId)
    )
    : afterFullFilter

  // ── Calculer l'urgence côté serveur ──────────────────────────────────────
  const maintenant = new Date()
  const dansUneHeure = new Date(maintenant.getTime() + 60 * 60 * 1000)
  const vendrediMatin = new Date(convention.start.getTime() + 60 * 60 * 1000 * 3)

  const tablesSansTerminees = params.past === '1'
    ? filteredTables
    : filteredTables.filter(table => {
      if (table.statut === 'finished') return false
      const startTime = new Date(table.startDatetime)
      const aCommence = startTime < maintenant
      if (aCommence) {
        const quinzeMin = new Date(startTime.getTime() + 30 * 60 * 1000)
        const dansFenetre = maintenant < quinzeMin
        return !table.estComplete && dansFenetre
      }
      return true
    })

  const tablesVisibles = userIsAdult
    ? tablesSansTerminees
    : tablesSansTerminees.filter(table =>
      !table.labels.some(tl => tl.label.isAdult)
    )

  const tablesAvecUrgence = tablesVisibles.map(table => {
    const startTime = new Date(table.startDatetime)
    // On exclut explicitement les tablées complètes de l'urgence : si le statut
    // en base n'est pas encore synchronisé à 'full', on ne veut pas qu'une
    // tablée complète apparaisse comme "urgente" (donc comme recherchant des joueurs).
    const devraitEtreUrgent =
      table.statut === 'open' &&
      !table.estComplete &&
      startTime <= dansUneHeure &&
      startTime > maintenant &&
      startTime > vendrediMatin
    return {
      ...table,
      statut: devraitEtreUrgent ? 'urgent' : table.statut
    }
  })

  // ── Catégorisation en sections d'affichage ────────────────────────────────
  const urgentes = tablesAvecUrgence.filter(t => t.statut === 'urgent')
  const normales = tablesAvecUrgence.filter(t => t.statut !== 'urgent')

  const recherchentJoueurs = normales.filter(t => !t.estComplete && !t.estPlacesAdminUniquement)
  const placesAdminOnly = normales.filter(t => !t.estComplete && t.estPlacesAdminUniquement)
  // Ne sera jamais peuplée tant que le toggle "afficher complètes" (full=1)
  // ou "mes parties" (mygame=1) n'est pas actif, car afterFullFilter retire
  // déjà les tablées complètes sinon.
  const tablesCompletes = normales.filter(t => t.estComplete)

  const myRegistrations = session
    ? new Set(
      tablesAvecUrgence
        .filter(t => t.registrations.some(r => r.userId === session.userId))
        .map(t => t.id)
    )
    : new Set<number>()

  const allMJs = await prisma.user.findMany({
    where: { ownedTables: { some: { statut: { not: 'canceled' } } } },
    select: { pseudo: true },
    orderBy: { pseudo: 'asc' },
  })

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
              {tablesAvecUrgence.length} tablée{tablesAvecUrgence.length > 1 ? 's' : ''}
              {tablesAvecUrgence.length !== tables.length && (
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
        labels={labelsAvecConflits}
        UserIsAdult={session?.isAdult ?? false}
        mjs={allMJs.map(u => u.pseudo)}
        convDays={convDays.map(d => d.toISOString())}
      />

      {tablesAvecUrgence.length === 0 ? (
        <div className="card text-center" style={{ padding: '3rem' }}>
          <div className="ornament">🎲</div>
          <p className="text-muted mt-2">Aucune tablée ne correspond à ces filtres.</p>
          <Link href="/" className="btn btn-ghost" style={{ marginTop: '1rem' }}>
            Réinitialiser les filtres
          </Link>
        </div>
      ) : (
        <>
          {urgentes.length > 0 && (
            <>
              <div className="urgent-section-title">Tables qui commencent dans l&apos;heure !</div>
              <div className="tables-grid">
                {urgentes.map(table => (
                  <TableCard key={table.id} table={table} isRegistered={myRegistrations.has(table.id)} currentUserId={session?.userId} />
                ))}
              </div>
            </>
          )}

          {recherchentJoueurs.length > 0 && (
            <>
              <div className="urgent-section-title">Tablées qui recherchent encore des joueurs / joueuses</div>
              <div className="tables-grid">
                {recherchentJoueurs.map(table => (
                  <TableCard key={table.id} table={table} isRegistered={myRegistrations.has(table.id)} currentUserId={session?.userId} />
                ))}
              </div>
            </>
          )}

          {placesAdminOnly.length > 0 && (
            <>
              <div className="urgent-section-title">Tables dont les places sont disponibles à la tente JDR</div>
              <div className="tables-grid">
                {placesAdminOnly.map(table => (
                  <TableCard key={table.id} table={table} isRegistered={myRegistrations.has(table.id)} currentUserId={session?.userId} />
                ))}
              </div>
            </>
          )}

          {tablesCompletes.length > 0 && (
            <>
              <div className="urgent-section-title">Tables complètes</div>
              <div className="tables-grid">
                {tablesCompletes.map(table => (
                  <TableCard key={table.id} table={table} isRegistered={myRegistrations.has(table.id)} currentUserId={session?.userId} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </>
  )
}