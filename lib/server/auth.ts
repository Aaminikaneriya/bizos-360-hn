import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import type { NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/db/mongoose'
import { MembershipModel, type MembershipDoc, type WorkspaceRole } from '@/lib/models/membership'
import { SubscriptionModel, type SubscriptionDoc } from '@/lib/models/subscription'
import { UserModel, type UserDoc } from '@/lib/models/user'
import { WorkspaceModel, type WorkspaceDoc } from '@/lib/models/workspace'
import { ApiError } from './api-response'

export const SESSION_COOKIE = 'bizos_session'

export type SessionPayload = {
  sub: string
  workspaceId: string
  rememberMe?: boolean
  emailVerified?: boolean
}

function getJwtSecretBytes() {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET environment variable must be set in production.')
    }
    return new TextEncoder().encode('bizos360_local_dev_fallback_secret_change_me')
  }
  return new TextEncoder().encode(secret)
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12)
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash)
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 999999))
}

export function generateSecureToken() {
  return crypto.randomBytes(32).toString('hex')
}

export function hashSecretToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function makeInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'U'
  )
}

export async function signSessionToken(payload: SessionPayload, rememberMe = true) {
  return new SignJWT({
    workspaceId: payload.workspaceId,
    rememberMe,
    emailVerified: payload.emailVerified ?? true,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(rememberMe ? '30d' : '1d')
    .sign(getJwtSecretBytes())
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes())
    if (!payload.sub || typeof payload.workspaceId !== 'string') return null
    return {
      sub: payload.sub,
      workspaceId: payload.workspaceId,
      rememberMe: Boolean(payload.rememberMe),
      emailVerified: payload.emailVerified === undefined ? true : Boolean(payload.emailVerified),
    }
  } catch {
    return null
  }
}

export function attachSessionCookie(res: NextResponse, token: string, rememberMe = true) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24,
  })
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
}

export type AuthContext = {
  user: UserDoc
  workspace: WorkspaceDoc
  membership: MembershipDoc
  subscription: SubscriptionDoc | null
}

export async function getOptionalAuthContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies()
  const raw = cookieStore.get(SESSION_COOKIE)?.value
  if (!raw) return null

  const payload = await verifySessionToken(raw)
  if (!payload || payload.emailVerified === false) return null

  await connectToDatabase()

  const user = (await UserModel.findById(payload.sub)) as UserDoc | null
  if (!user || !user.emailVerified) return null
  if (user.status && user.status !== 'active') return null

  const workspaceId = user.activeWorkspaceId?.toString() || payload.workspaceId
  const membership = (await MembershipModel.findOne({
    workspaceId,
    userId: user._id,
  })) as MembershipDoc | null

  if (!membership) return null

  const workspace = (await WorkspaceModel.findById(workspaceId)) as WorkspaceDoc | null
  if (!workspace || workspace.status === 'suspended') return null

  const subscription = (await SubscriptionModel.findOne({ workspaceId: workspace._id })) as SubscriptionDoc | null

  return { user, workspace, membership, subscription }
}

export async function requireAuth(options?: { roles?: WorkspaceRole[]; allowUnverified?: boolean }): Promise<AuthContext> {
  const ctx = await getOptionalAuthContext()
  if (!ctx) {
    throw new ApiError('Authentication required. Please sign in.', 401)
  }
  if (!options?.allowUnverified && !ctx.user.emailVerified) {
    throw new ApiError('Please verify your email address before continuing.', 403)
  }
  if (options?.roles && !options.roles.includes(ctx.membership.role as WorkspaceRole)) {
    throw new ApiError(`Insufficient permissions. Required role: ${options.roles.join(' or ')}.`, 403)
  }
  return ctx
}
