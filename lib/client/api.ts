export class ApiClientError extends Error {
  status: number
  details?: unknown

  constructor(message: string, status: number, details?: unknown) {
    super(message)
    this.status = status
    this.details = details
  }
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers ?? {}),
    },
  })

  const json = (await res.json().catch(() => null)) as
    | { ok: true; data: T }
    | { ok: false; error?: string; details?: unknown }
    | null

  if (!res.ok || !json || !json.ok) {
    const message = json && !json.ok && json.error ? json.error : `Request failed (${res.status})`
    throw new ApiClientError(message, res.status, json && !json.ok ? json.details : undefined)
  }

  return json.data
}
