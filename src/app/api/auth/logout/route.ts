// src/app/api/auth/logout/route.ts
import { NextResponse } from 'next/server'
import { clearSessionCookie } from '@/lib/auth/session'

export async function POST() {
  // Nettoyer la session
  await clearSessionCookie()
  
  // Retourner une réponse avec un header pour indiquer au client de nettoyer
  return NextResponse.json(
    { success: true }, 
    { 
      headers: {
        'Clear-Site-Data': '"cookies", "storage"'
      }
    }
  )
}