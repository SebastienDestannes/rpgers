// src/app/(app)/layout.tsx
import { getSession } from '@/lib/auth/session'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import UrgentBanner from '@/components/UrgentBanner'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  if (!session) redirect('/login')

  return (
    <>
      <Navbar pseudo={session.pseudo} isAdmin={session.isAdmin} isAdult={session.isAdult} />
      <UrgentBanner userId={session.userId} />
      <main>
        <div className="container">
          {children}
        </div>
      </main>
    </>
  )
}
