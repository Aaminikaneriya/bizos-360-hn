import crypto from 'node:crypto'
import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import type { NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/db/mongoose'
import { AdminConfigModel, type AdminConfigDoc } from '@/lib/models/admin-config'
import { AdminLogModel } from '@/lib/models/admin-log'
import { ApiError } from './api-response'
import { verifyPassword } from './auth'

export const ADMIN_SESSION_COOKIE = 'bizos_admin_session'

export type AdminSessionPayload = {
  sub: 'super_admin'
  jti: string
  email: string
}

function getAdminJwtSecretBytes() {
  const secret = process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET environment variable must be set in production.')
    }
    return new TextEncoder().encode('bizos360_local_dev_admin_secret_change_me')
  }
  return new TextEncoder().encode(`super_admin:${secret}`)
}

function timingSafeMatch(input: string, expected: string) {
  const a = crypto.createHash('sha256').update(input).digest()
  const b = crypto.createHash('sha256').update(expected).digest()
  return crypto.timingSafeEqual(a, b)
}

export async function getOrCreateAdminConfig(): Promise<AdminConfigDoc> {
  await connectToDatabase()
  let cfg = (await AdminConfigModel.findOne({ key: 'singleton' }).select('+passwordHash')) as AdminConfigDoc | null
  if (!cfg) {
    cfg = (await AdminConfigModel.create({ key: 'singleton' })) as AdminConfigDoc
  }
  return cfg
}

export async function verifySuperAdminCredential(passwordInput: string, cfg?: AdminConfigDoc | null) {
  if (!passwordInput) return false
  if (cfg?.passwordHash) {
    return verifyPassword(passwordInput, cfg.passwordHash)
  }
  const envPass = process.env.SUPER_ADMIN_PASSWORD
  if (!envPass) {
    throw new ApiError('SUPER_ADMIN_PASSWORD is not configured on the server.', 503)
  }
  return timingSafeMatch(passwordInput, envPass)
}

export async function signAdminSessionToken(payload: AdminSessionPayload) {
  return new SignJWT({ email: payload.email, role: 'super_admin' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject('super_admin')
    .setJti(payload.jti)
    .setIssuedAt()
    .setExpirationTime('12h')
    .sign(getAdminJwtSecretBytes())
}

export async function verifyAdminSessionToken(token: string): Promise<AdminSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAdminJwtSecretBytes())
    if (payload.sub !== 'super_admin' || payload.role !== 'super_admin' || typeof payload.jti !== 'string') {
      return null
    }
    return {
      sub: 'super_admin',
      jti: payload.jti,
      email: typeof payload.email === 'string' ? payload.email : 'owner@bizos360.com',
    }
  } catch {
    return null
  }
}

export function attachAdminSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12,
  })
}

export function clearAdminSessionCookie(res: NextResponse) {
  res.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
}

export async function requireAdminAuth() {
  const cookieStore = await cookies()
  const raw = cookieStore.get(ADMIN_SESSION_COOKIE)?.value
  if (!raw) {
    throw new ApiError('Super Admin authentication required.', 401)
  }

  const payload = await verifyAdminSessionToken(raw)
  if (!payload) {
    throw new ApiError('Invalid or expired Super Admin session.', 401)
  }

  const cfg = await getOrCreateAdminConfig()
  const sess = cfg.sessions.find((s) => s.sessionId === payload.jti)
  if (sess && sess.revoked) {
    throw new ApiError('Super Admin session has been revoked.', 401)
  }

  return { config: cfg, sessionId: payload.jti, email: cfg.ownerEmail || payload.email }
}

export async function logAdminAction({
  actor,
  action,
  target,
  category,
  ipAddress = '0.0.0.0',
}: {
  actor: string
  action: string
  target: string
  category: 'Auth' | 'User' | 'Workspace' | 'Plan' | 'Subscription' | 'Settings'
  ipAddress?: string
}) {
  try {
    await connectToDatabase()
    await AdminLogModel.create({ actor, action, target, category, ipAddress })
  } catch {
    // Non-blocking audit log write
  }
}
