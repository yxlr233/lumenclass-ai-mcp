<script setup lang="ts">
/**
 * LumenClass deck ⇄ classroom server bridge (Slidev global layer).
 *
 * Runs once for the whole deck. It is intentionally invisible: all real-time
 * UI (poll overlays, annotation canvas, captions) is owned by the outer app.
 *
 * Protocol:
 *   → { type: 'join', roomId, role: 'deck', deckRole, hostKey? }
 *   → { type: 'deck:state', page, total }            (host only, after join)
 *   ← { type: 'room:snapshot', snapshot: { page } }
 *   ← { type: 'deck:command', action: 'go', page }
 *
 * The server is authoritative for the page. A host's local arrow-key presses
 * are forwarded, but echoes of our own page changes must never yank the deck
 * back while the lecturer is moving faster than the server round-trip.
 */
import { onMounted, onUnmounted, watch } from 'vue'
import { useNav } from '@slidev/client'

type DeckRole = 'host' | 'audience'

const MAX_PAGE = 12
const RECONNECT_DELAY_MS = 1500
const SELF_ECHO_TTL_MS = 900

// Keys that would let a focused audience iframe navigate or alter the deck.
// Shortcuts with Ctrl / Cmd / Alt stay untouched so browser features keep
// working. The audience view is normally covered by the app's pointer shield;
// this is the keyboard half of the same protection.
const AUDIENCE_BLOCKED_KEYS = new Set([
  ' ',
  'Spacebar',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  'g',
  'o',
  'd',
  'f',
  '`',
  'Escape',
])

const nav = useNav()

let socket: WebSocket | null = null
let joined = false
let disposed = false
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let stopNavWatch: (() => void) | null = null
let keydownHandler: ((event: KeyboardEvent) => void) | null = null

let room = 'lumen-101'
let deckRole: DeckRole = 'audience'
let hostKey = ''
let lastRequestedPage = 0
let navigatingTo: number | null = null
/** Pages this host sent to the server recently, used to recognise own echoes. */
const ownPageEchoes = new Map<number, number>()

function currentPage(): number {
  return Number(nav.currentSlideNo.value) || 1
}

function isValidPage(page: unknown): page is number {
  return typeof page === 'number' && Number.isInteger(page) && page >= 1 && page <= MAX_PAGE
}

function send(payload: Record<string, unknown>): boolean {
  const ws = socket
  if (!ws || ws.readyState !== WebSocket.OPEN || disposed)
    return false
  try {
    ws.send(JSON.stringify(payload))
    return true
  }
  catch {
    return false
  }
}

function rememberOwnPage(page: number): void {
  ownPageEchoes.set(page, Date.now())
}

function isOwnEcho(page: number): boolean {
  const now = Date.now()
  for (const [sentPage, at] of ownPageEchoes) {
    if (now - at > SELF_ECHO_TTL_MS)
      ownPageEchoes.delete(sentPage)
  }
  return ownPageEchoes.has(page)
}

async function goToServerPage(page: number): Promise<void> {
  lastRequestedPage = page
  if (currentPage() === page || navigatingTo === page)
    return
  navigatingTo = page
  try {
    await nav.go(page)
  }
  catch (error) {
    console.warn('[lumen] could not move the deck to page', page, error)
  }
  finally {
    if (navigatingTo === page)
      navigatingTo = null
  }
}

function handleServerPage(rawPage: unknown): void {
  const page = Number(rawPage)
  if (!isValidPage(page))
    return
  // Already there: confirm and make sure the next local move is forwarded.
  if (currentPage() === page) {
    lastRequestedPage = page
    return
  }
  // The server is echoing a page this host has already moved past. Ignore it
  // and let the newer local page win; the next snapshot will confirm it.
  if (deckRole === 'host' && isOwnEcho(page))
    return
  void goToServerPage(page)
}

function handleServerMessage(raw: unknown): void {
  let data: any
  try {
    data = JSON.parse(String(raw))
  }
  catch {
    return
  }
  if (!data || typeof data !== 'object')
    return

  if (data.type === 'room:snapshot') {
    const snapshot = data.snapshot
    if (!snapshot || typeof snapshot !== 'object')
      return
    // A snapshot is the server's confirmation that our join succeeded.
    joined = true
    handleServerPage(snapshot.page)
    return
  }

  if (data.type === 'deck:command' && data.action === 'go') {
    handleServerPage(data.page)
    return
  }

  if (data.type === 'error')
    console.warn('[lumen] deck sync:', data.message ?? data.code ?? 'server error')
}

function scheduleReconnect(): void {
  if (disposed || reconnectTimer)
    return
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    connect()
  }, RECONNECT_DELAY_MS)
}

function connect(): void {
  if (disposed)
    return

  let ws: WebSocket
  try {
    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws'
    ws = new WebSocket(`${scheme}://${window.location.host}/ws`)
  }
  catch {
    scheduleReconnect()
    return
  }

  socket = ws
  joined = false
  ownPageEchoes.clear()
  navigatingTo = null

  ws.onopen = () => {
    if (socket !== ws || disposed)
      return
    send({
      type: 'join',
      roomId: room,
      role: 'deck',
      deckRole,
      hostKey: deckRole === 'host' ? hostKey : undefined,
    })
  }

  ws.onmessage = (event) => {
    if (socket !== ws || disposed)
      return
    handleServerMessage(event.data)
  }

  ws.onerror = () => {
    // A close event always follows; reconnect is scheduled there.
  }

  ws.onclose = () => {
    if (socket !== ws)
      return
    socket = null
    joined = false
    navigatingTo = null
    ownPageEchoes.clear()
    if (!disposed)
      scheduleReconnect()
  }
}

function installAudienceKeyGuard(): void {
  keydownHandler = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey)
      return
    if (!AUDIENCE_BLOCKED_KEYS.has(event.key))
      return
    // Capture phase: stop Slidev's window-level shortcuts before they fire.
    event.preventDefault()
    event.stopImmediatePropagation()
    event.stopPropagation()
  }
  window.addEventListener('keydown', keydownHandler, true)
}

onMounted(() => {
  const params = new URLSearchParams(window.location.search)
  // AI-generated lecture decks are driven by their own page URL (hash routing)
  // and do not join the legacy live-classroom bridge.
  if (params.get('standalone') === '1')
    return
  room = params.get('room')?.trim() || 'lumen-101'
  deckRole = params.get('deckRole') === 'host' ? 'host' : 'audience'
  hostKey = params.get('key') ?? ''
  lastRequestedPage = currentPage()

  if (deckRole === 'audience')
    installAudienceKeyGuard()

  stopNavWatch = watch(
    [() => nav.currentSlideNo.value, () => nav.total.value],
    ([pageValue, totalValue]) => {
      const page = Number(pageValue) || 1
      const total = Number(totalValue) || MAX_PAGE
      if (disposed || deckRole !== 'host' || !joined)
        return
      // Remote navigation (or its echo) has already been requested by us.
      if (page === lastRequestedPage)
        return
      if (!send({ type: 'deck:state', page, total }))
        return
      lastRequestedPage = page
      rememberOwnPage(page)
    },
  )

  connect()
})

onUnmounted(() => {
  disposed = true

  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }

  stopNavWatch?.()
  stopNavWatch = null

  if (keydownHandler) {
    window.removeEventListener('keydown', keydownHandler, true)
    keydownHandler = null
  }

  const ws = socket
  socket = null
  joined = false
  if (ws) {
    ws.onopen = null
    ws.onmessage = null
    ws.onclose = null
    ws.onerror = null
    try {
      ws.close()
    }
    catch {
      // Already closed.
    }
  }
})
</script>

<template>
  <span style="display: none" aria-hidden="true" data-lumen-deck-bridge />
</template>
