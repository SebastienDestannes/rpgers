'use client'
// src/components/Navbar.tsx

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'

interface NavbarProps {
  pseudo: string
  isAdmin: boolean
}

export default function Navbar({ pseudo, isAdmin }: NavbarProps) {
  const pathname = usePathname()
  const router = useRouter()

  async function handleLogout() {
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
          <Link href="/" className="navbar-logo">⚔ RPGers 2026</Link>

          <ul className="navbar-links">
            <li><Link href="/" className={pathname === '/' ? 'active' : ''}>Tablées</Link></li>
            <li><Link href="/signalement" className={isActive('/signalement')}>Signaler</Link></li>
            {isAdmin && (
              <li><Link href="/admin" className={isActive('/admin')}>Admin</Link></li>
            )}
          </ul>

          <div className="flex items-center gap-2">
            <span className="text-muted text-sm font-display" style={{letterSpacing:'.04em'}}>
              {pseudo}
            </span>
            <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
              Déconnexion
            </button>
          </div>
        </div>
      </div>
    </nav>
  )
}
