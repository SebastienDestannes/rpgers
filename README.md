# Critiquest — Next.js

Application de gestion des tablées de JDR pour la convention RPGers 2026.

## Stack

- **Next.js 15** (App Router) — frontend + API routes
- **Prisma** — ORM et migrations
- **PostgreSQL** (Supabase) — base de données
- **JWT** (jose) — authentification, pas d'email requis
- **bcryptjs** — hashage des mots de passe

## Installation

```bash
# 1. Installer les dépendances
npm install

# 2. Configurer l'environnement
cp .env.example .env.local
# → Remplir DATABASE_URL, DIRECT_URL, JWT_SECRET, SEED_ADMIN_PASSWORD, dates de convention

# 3. Appliquer le schéma en base
npm run db:push

# 4. Seeder les données initiales (labels + admin + salles exemple)
npx ts-node --compiler-options '{"module":"CommonJS"}' prisma/seed.ts

# 5. Lancer en développement
npm run dev
```

## Structure

```
src/
├── app/
│   ├── api/              — API routes (auth, tables, inscriptions, signalements, urgent)
│   ├── (auth)/           — Pages login / register / change-password
│   ├── (app)/            — Pages protégées (liste tables, profil, signalement)
│   └── admin/            — Dashboard admin
├── lib/
│   ├── auth/session.ts   — JWT sessions (cookies httpOnly)
│   ├── convention.ts     — Dates convention depuis .env
│   ├── db/prisma.ts      — Client Prisma singleton
│   └── business/
│       ├── registrations.ts  — Règles d'inscription, chevauchements, liste d'attente
│       ├── salles.ts         — Attribution automatique de salle
│       └── urgent.ts         — Alertes urgence
└── middleware.ts         — Protection des routes
```

## Compte administrateur (seed)

Le seed crée le compte `admin` seulement quand `SEED_ADMIN_PASSWORD` contient au moins 12 caractères. Sans cette variable, aucun administrateur n'est créé et le seed continue.

⚠️ **Définir SEED_ADMIN_PASSWORD dans l'environnement, jamais dans le dépôt.**

## Reset de mot de passe

Aucun email requis. Un admin génère un token temporaire (8 caractères, valable 24h) depuis le dashboard admin. Le joueur se connecte avec son pseudo + ce token et est forcé de changer son mot de passe immédiatement.

## Convention

Les dates de l'événement sont dans `.env.local` — pas en base de données.  
Exemple :
```
CONVENTION_START="2025-10-17T18:00:00Z"
CONVENTION_END="2025-10-19T23:00:00Z"
```

## Règles d'inscription

| Situation               | Comportement                                                   |
|-------------------------|----------------------------------------------------------------|
| Chevauchement confirmed | Bloqué                                                         |
| 2 premières places      | Ouvertes dès la création                                       |
| Places restantes        | Ouvertes 3h avant la partie                                    |
| Table pleine            | Plus de nouvelles inscriptions (sauf via admin)                |
| < 1h avant              | Désinscription impossible                                      |
| Admin                   | Passe outre toutes les limites (avec warning si chevauchement) |
| Owner sur sa table      | Inscrit par pseudo, ignore les limites de slots/3h             |

## Déploiement

```bash
npm run build
npm run start
```

Compatible avec Vercel, Railway, ou tout VPS avec Node.js.
