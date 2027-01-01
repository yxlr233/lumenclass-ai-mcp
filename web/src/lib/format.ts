export function relativeTime(iso: string | undefined | null): string {
  if (!iso)
    return '—'
  const time = new Date(iso).getTime()
  if (!Number.isFinite(time))
    return '—'
  const seconds = Math.max(0, Math.round((Date.now() - time) / 1000))
  if (seconds < 5)
    return '刚刚'
  if (seconds < 60)
    return `${seconds} 秒前`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60)
    return `${minutes} 分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24)
    return `${hours} 小时前`
  return new Date(time).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}

export function formatClock(iso: string | undefined | null): string {
  if (!iso)
    return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime()))
    return ''
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
}

export function initials(name: string): string {
  const trimmed = name.trim()
  if (!trimmed)
    return '?'
  const parts = trimmed.split(/\s+/)
  if (parts.length > 1)
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
  return Array.from(trimmed).slice(0, 1).join('').toUpperCase()
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  }
  catch {
    // Fall through to the legacy copy path.
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
  catch {
    return false
  }
}

export function percent(count: number, total: number): number {
  if (!total)
    return 0
  return Math.round((count / total) * 100)
}
