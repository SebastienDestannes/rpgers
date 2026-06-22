// src/app/planning/page.tsx
// Page Planning — Affiche les tablées de la personne connectée (en tant que MJ ou joueur·se)
import { getSession } from '@/lib/auth/session'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import PlanningView from '@/components/PlanningView'

export default async function PlanningPage() {
    const session = await getSession()
    if (!session) redirect('/login')

    return (
        <>
            <Navbar pseudo={session.pseudo} isAdmin={session.isAdmin} isAdult={session.isAdult} />
            <main className="container">
                {/* Passe l'id et le pseudo de la personne connectée */}
                <PlanningView userId={session.userId} pseudo={session.pseudo} />
            </main>
        </>
    )
}