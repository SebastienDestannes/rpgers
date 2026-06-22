// src/app/admin/layout.tsx
import { getSession } from '@/lib/auth/session'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Navbar from '@/components/Navbar'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  if (!session?.isAdmin) redirect('/')

  return (
    <>
      <Navbar pseudo={session.pseudo} isAdmin={session.isAdmin} isAdult={session.isAdult} />
      <main>
        <div className="container" style={{ paddingTop: '1.5rem' }}>
          <div className="admin-grid">
            <nav className="admin-nav">
              <p style={{
                fontFamily: 'var(--font-display)',
                fontSize: '.7rem',
                letterSpacing: '.08em',
                color: 'var(--text-faint)',
                textTransform: 'uppercase',
                padding: '.5rem .75rem .25rem',
                marginBottom: '.25rem'
              }}>
                Administration
              </p>
              <Link href="/admin">Tableau de bord</Link>
              <Link href="/admin/labels">Labels</Link>
              <Link href="/admin/users">Joueurs</Link>
              <Link href="/admin/salles">Salles</Link>
              <Link href="/admin/signalements">Signalements</Link>
              <Link href="/admin/salles/attribution">Attribution des salles</Link>
            </nav>
            <div>{children}</div>
          </div>
        </div>
      </main>
    </>
  )
}
