'use client'
// src/components/Navbar.tsx

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { clearStoredFilters } from '@/hooks/useSearchFilters'

interface NavbarProps {
  pseudo: string
  isAdmin: boolean
  isAdult: boolean
}

export default function Navbar({ pseudo, isAdmin, isAdult }: NavbarProps) {
  const pathname = usePathname()
  const router = useRouter()

  async function handleLogout() {
    clearStoredFilters()
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
  }

  function isActive(href: string) {
    return pathname.startsWith(href) ? 'active' : ''
  }

  return (
    <nav className="navbar">
      <div className="container">
        <div className="navbar-inner">
          <Link href="/" className="navbar-logo">⚔ Critiquest - {pseudo}</Link>

          <ul className="navbar-links">
            <li><Link href="/" className={pathname === '/' ? 'active' : ''}>Tablées</Link></li>
            <li><Link href="/planning" className={pathname === '/planning' ? 'active' : ''}>Mes Parties</Link></li>
            <li><Link href="/signalement" className={isActive('/signalement')}>Signaler</Link></li>
            <li><Link href="/faq" className={pathname === '/faq' ? 'active' : ''}>FAQ</Link></li>
            {!isAdult && (
              <li>Enfant</li>
            )}
            {isAdmin && (
              <li><Link href="/admin" className={isActive('/admin')}>Admin</Link></li>
            )}
          </ul>

          <div className="flex items-center gap-2">
            <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
              Déconnexion
            </button>
          </div>
        </div>
      </div>
    </nav>
  )
}
