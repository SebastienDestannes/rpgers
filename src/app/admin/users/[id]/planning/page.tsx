// src/app/admin/users/[id]/planning/page.tsx
// Page admin : affiche le planning d'un utilisateur spécifique
// Accessible uniquement aux admins

import { getSession } from '@/lib/auth/session'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import PlanningView from '@/components/PlanningView'
import prisma from '@/lib/db/prisma'
import Link from 'next/link'

export default async function AdminUserPlanningPage({
    params,
}: {
    // Next.js 15 : params est une Promise, il faut l'awaiter
    params: Promise<{ id: string }>
}) {
    const session = await getSession()
    if (!session) redirect('/login')
    if (!session.isAdmin) redirect('/')  // Seuls les admins peuvent accéder

    const { id } = await params
    // Convertit l'id URL (string) en number pour Prisma et PlanningView
    const userId = parseInt(id, 10)
    if (isNaN(userId)) redirect('/admin/users')

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { pseudo: true },
    })

    if (!user) redirect('/admin/users')  // Utilisateur introuvable → retour à la liste

    return (
        <>
            <Navbar pseudo={session.pseudo} isAdmin={session.isAdmin} isAdult={session.isAdult} />
            <main className="container">
                {/* Lien retour vers la liste des utilisateurs */}
                <div style={{ maxWidth: '720px', margin: '0 auto', padding: '2rem 1rem 0' }}>
                    <Link href="/admin/users" style={{ fontSize: '0.9rem', color: 'var(--text-muted, #888)' }}>
                        ← Retour aux joueurs
                    </Link>
                </div>
                <PlanningView userId={userId} pseudo={user.pseudo} />
            </main>
        </>
    )
}