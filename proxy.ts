import { NextResponse, type NextRequest } from 'next/server'
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/server/admin-auth'
import { SESSION_COOKIE, verifySessionToken } from '@/lib/server/auth'

const PROTECTED_PREFIXES = [
  '/overview',
  '/actions',
  '/clients',
  '/projects',
  '/tasks',
  '/team',
  '/hr',
  '/finance',
  '/payroll',
  '/invoices',
  '/attendance',
  '/reports',
  '/announcements',
  '/notifications',
  '/settings',
  '/checkout',
]

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (pathname.startsWith('/admin/')) {
    const adminToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value
    const adminPayload = adminToken ? await verifyAdminSessionToken(adminToken) : null
    if (!adminPayload) {
      return NextResponse.redirect(new URL('/admin', request.url))
    }
    return NextResponse.next()
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )

  if (!isProtected) {
    return NextResponse.next()
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value
  const payload = token ? await verifySessionToken(token) : null

  if (!payload) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  if (payload.emailVerified === false) {
    return NextResponse.redirect(new URL('/verify-email', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/overview/:path*',
    '/actions/:path*',
    '/clients/:path*',
    '/projects/:path*',
    '/tasks/:path*',
    '/team/:path*',
    '/hr/:path*',
    '/finance/:path*',
    '/payroll/:path*',
    '/invoices/:path*',
    '/attendance/:path*',
    '/reports/:path*',
    '/announcements/:path*',
    '/notifications/:path*',
    '/settings/:path*',
    '/checkout/:path*',
  ],
}
