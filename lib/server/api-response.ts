import { NextResponse } from 'next/server'
import { ZodError } from 'zod'

export class ApiError extends Error {
  status: number
  details?: unknown

  constructor(message: string, status = 400, details?: unknown) {
    super(message)
    this.status = status
    this.details = details
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status })
}

export function created<T>(data: T) {
  return NextResponse.json({ ok: true, data }, { status: 201 })
}

export function fail(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ ok: false, error: message, ...(details ? { details } : {}) }, { status })
}

export function handleApiError(err: unknown) {
  if (err instanceof ApiError) {
    return fail(err.message, err.status, err.details)
  }
  if (err instanceof ZodError) {
    const first = err.issues[0]
    return fail(first?.message || 'Validation failed', 400, err.flatten())
  }
  if (typeof err === 'object' && err !== null && 'code' in err && (err as { code?: number }).code === 11000) {
    return fail('A record with that unique identifier already exists.', 409)
  }
  if (err instanceof Error && err.name === 'CastError') {
    return fail('Invalid resource identifier.', 400)
  }
  console.error('[BizOS API Error]', err)
  return fail('An unexpected server error occurred.', 500)
}
