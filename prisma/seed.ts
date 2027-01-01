// prisma/seed.ts
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

// Le seed utilise la connexion directe (pas le pooler PgBouncer)
const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DIRECT_URL } },
})

async function main() {
  console.log('🌱 Seeding database...')

  // Labels système (non supprimables)
  const systemLabels = [
    { nom: 'Urgent', couleur: '#EF4444', isSystem: true },
    { nom: 'Liste d\'attente ouverte', couleur: '#F59E0B', isSystem: true },
  ]

  // Labels par défaut suggérés
  const defaultLabels = [
    { nom: 'Débutants bienvenus', couleur: '#10B981', isSystem: false },
    { nom: 'Ambiance sombre', couleur: '#6B21A8', isSystem: false },
    { nom: 'Ambiance légère', couleur: '#FCD34D', isSystem: false },
    { nom: 'Jeu narratif', couleur: '#3B82F6', isSystem: false },
    { nom: 'Jeu tactique', couleur: '#EF4444', isSystem: false },
    { nom: 'One-shot', couleur: '#8B5CF6', isSystem: false },
    { nom: 'Convention exclusive', couleur: '#EC4899', isSystem: false },
    { nom: 'Adultes uniquement', couleur: '#64748B', isSystem: false },
    { nom: 'Terreur', couleur: '#1C1917', isSystem: false },
    { nom: 'Heroic Fantasy', couleur: '#92400E', isSystem: false },
    { nom: 'Science-Fiction', couleur: '#0EA5E9', isSystem: false },
    { nom: 'Contemporain', couleur: '#84CC16', isSystem: false },
  ]

  for (const label of [...systemLabels, ...defaultLabels]) {
    await prisma.label.upsert({
      where: { nom: label.nom },
      update: {},
      create: label,
    })
  }

  console.log(`✅ ${systemLabels.length + defaultLabels.length} labels créés`)

  // Admin initial : le mot de passe vient de l'environnement, jamais du dépôt.
  const adminPassword = process.env.SEED_ADMIN_PASSWORD
  const adminExists = await prisma.user.findUnique({ where: { pseudo: 'admin' } })
  if (!adminExists && (!adminPassword || adminPassword.length < 12)) {
    console.log("⚠️  Admin non créé : définis SEED_ADMIN_PASSWORD (12 caractères minimum) dans l'environnement")
  } else if (!adminExists && adminPassword) {
    const hash = await bcrypt.hash(adminPassword, 12)
    await prisma.user.create({
      data: {
        pseudo: 'admin',
        email: 'admin@critiquest.fr',
        passwordHash: hash,
        isAdmin: true,
      },
    })
    console.log('✅ Admin créé (pseudo: admin)')
  }

  // Quelques salles d'exemple
  const sallesExistantes = await prisma.salle.count()
  if (sallesExistantes === 0) {
    await prisma.salle.createMany({
      data: [
        { nom: 'Salle 1', lieu: 'Bâtiment principal', capacite: 8 },
        { nom: 'Salle 2', lieu: 'Bâtiment principal', capacite: 8 },
        { nom: 'Salle 3', lieu: 'Bâtiment principal', capacite: 6 },
        { nom: 'Salle 4', lieu: 'Bâtiment annexe', capacite: 10 },
        { nom: 'Salle 5', lieu: 'Bâtiment annexe', capacite: 6 },
      ],
    })
    console.log('✅ 5 salles exemple créées')
  }

  console.log('🎲 Seed terminé !')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(async () => { await prisma.$disconnect() })
