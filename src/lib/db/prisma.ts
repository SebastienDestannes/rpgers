import { PrismaClient } from '@prisma/client'

console.log('DIRECT_URL:', process.env.DIRECT_URL?.slice(0, 30))

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

const datasources = process.env.DIRECT_URL
  ? { db: { url: process.env.DIRECT_URL } }
  : undefined

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['error', 'warn'],
    datasources,
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

export default prisma