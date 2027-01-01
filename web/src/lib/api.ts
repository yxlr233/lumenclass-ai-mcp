export class ApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export async function apiJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (!headers.has('Accept'))
    headers.set('Accept', 'application/json')
  const response = await fetch(path, { ...init, headers })
  if (!response.ok) {
    let message = `请求失败（${response.status}）`
    let code: string | undefined
    try {
      const data = await response.json() as { error?: string; message?: string; code?: string }
      message = data.error || data.message || message
      code = data.code
    }
    catch {
      // Keep the status-based fallback message.
    }
    throw new ApiError(message, response.status, code)
  }
  return await response.json() as T
}

export async function hostFetch<T>(path: string, hostKey: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('x-host-key', hostKey)
  if (init.body !== undefined && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json')
  return await apiJson<T>(path, { ...init, headers })
}

export async function hostJson<T>(path: string, hostKey: string, method: string, body?: unknown): Promise<T> {
  return await hostFetch<T>(path, hostKey, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error)
    return error.message
  return '操作没有成功，请稍后重试'
}
