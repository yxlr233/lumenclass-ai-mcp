const HOST_KEY_STORAGE = 'lumen.hostKey'
const STUDENT_NAME_STORAGE = 'lumen.studentName'
const STUDENT_ID_STORAGE = 'lumen.participantId'

export function getHostKey(): string {
  try {
    return localStorage.getItem(HOST_KEY_STORAGE) || ''
  }
  catch {
    return ''
  }
}

export function setHostKey(key: string): void {
  try {
    localStorage.setItem(HOST_KEY_STORAGE, key)
  }
  catch {
    // Storage can be unavailable in hardened browser profiles.
  }
}

export function clearHostKey(): void {
  try {
    localStorage.removeItem(HOST_KEY_STORAGE)
  }
  catch {
    // Ignore.
  }
}

/** Allow quick unlocking with /teach?key=... then remove the key from the address bar. */
export function captureHostKeyFromUrl(): void {
  if (typeof window === 'undefined')
    return
  if (!window.location.pathname.startsWith('/teach') && !window.location.pathname.startsWith('/integrations'))
    return
  const params = new URLSearchParams(window.location.search)
  const key = params.get('key')?.trim()
  if (!key)
    return
  setHostKey(key)
  params.delete('key')
  const query = params.toString()
  window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`)
}

export function getStudentName(): string {
  try {
    return localStorage.getItem(STUDENT_NAME_STORAGE) || ''
  }
  catch {
    return ''
  }
}

export function saveStudentName(name: string): void {
  try {
    localStorage.setItem(STUDENT_NAME_STORAGE, name)
  }
  catch {
    // Ignore.
  }
}

export function getOrCreateParticipantId(): string {
  try {
    const existing = localStorage.getItem(STUDENT_ID_STORAGE)
    if (existing && /^[A-Za-z0-9_-]{6,64}$/.test(existing))
      return existing
    const bytes = new Uint8Array(9)
    crypto.getRandomValues(bytes)
    const id = `stu_${Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')}`
    localStorage.setItem(STUDENT_ID_STORAGE, id)
    return id
  }
  catch {
    return `stu_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  }
}
