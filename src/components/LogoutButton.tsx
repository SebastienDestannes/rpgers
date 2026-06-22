// 'use client'

// import { useSearchFilters } from '@/hooks/useSearchFilters'

// export function LogoutButton() {
//   const { resetFilters } = useSearchFilters()

//   const handleLogout = async () => {
//     resetFilters() // 🧹 Nettoie URL + localStorage
//     await fetch('/api/auth/logout', { method: 'POST' })
//     window.location.href = '/' // Redirige vers la homepage
//   }

//   return (
//     <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
//       Déconnexion
//     </button>
//   )
// }