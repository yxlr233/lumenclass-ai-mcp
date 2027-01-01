import { randomUUID } from 'node:crypto'
import type { IncomingMessage, Server } from 'node:http'
import type { Duplex } from 'node:stream'
import { WebSocketServer, WebSocket as WSWebSocket } from 'ws'
import {
  REACTION_EMOJIS,
  type NarrationSource,
  type PublicOverview,
  type ReactionEmoji,
  type RoomSnapshot,
  type WsClientMessage,
  type WsServerMessage,
} from '../../shared/types'
import type { ClassroomService, Presence, ServiceChange } from './classroom'
import { secretsMatch, type AppConfig } from './config'
import type { CourseRepository } from './course'
import { AppError } from './errors'

interface StudentConn {
  participantId: string
  name: string
  lastReactAt: number
}

interface DeckConn {
  deckRole: 'host' | 'audience'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export class ClassroomHub {
  private readonly wss: WebSocketServer
  private readonly hostSockets = new Set<WSWebSocket>()
  private readonly students = new Map<WSWebSocket, StudentConn>()
  private readonly decks = new Map<WSWebSocket, DeckConn>()
  private readonly alive = new WeakSet<WSWebSocket>()
  private readonly heartbeat: NodeJS.Timeout
  private lastDeckPage: number
  private readonly onServiceChange: (change: ServiceChange) => void

  constructor(
    server: Server,
    private readonly service: ClassroomService,
    private readonly config: AppConfig,
    private readonly course: CourseRepository,
  ) {
    this.lastDeckPage = service.currentPage
    this.wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 })
    server.on('upgrade', (req, socket, head) => this.handleUpgrade(req, socket, head))
    this.wss.on('connection', ws => this.handleConnection(ws))

    this.onServiceChange = (change) => {
      if (this.service.currentPage !== this.lastDeckPage || change.kind === 'reset') {
        this.lastDeckPage = this.service.currentPage
        this.broadcastDeckCommand(this.lastDeckPage)
      }
      this.broadcastSnapshots()
    }
    this.service.on('change', this.onServiceChange)

    this.heartbeat = setInterval(() => {
      for (const ws of this.wss.clients) {
        if (!this.alive.has(ws)) {
          ws.terminate()
          continue
        }
        this.alive.delete(ws)
        try {
          ws.ping()
        }
        catch {
          // The close handler cleans up terminated sockets.
        }
      }
    }, 30_000)
    this.heartbeat.unref()
  }

  private handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    let pathname = ''
    try {
      pathname = new URL(req.url ?? '/', 'http://localhost').pathname
    }
    catch {
      socket.destroy()
      return
    }
    if (pathname !== '/ws')
      return
    this.wss.handleUpgrade(req, socket, head, ws => this.wss.emit('connection', ws, req))
  }

  private handleConnection(ws: WSWebSocket): void {
    this.alive.add(ws)
    ws.on('pong', () => this.alive.add(ws))
    let role: 'host' | 'student' | 'deck' | null = null
    let deckRole: 'host' | 'audience' | null = null
    let studentId: string | null = null
    const joinTimer = setTimeout(() => {
      if (!role)
        this.fail(ws, '加入课堂超时', 'JOIN_TIMEOUT', 4008)
    }, 15_000)

    ws.on('message', (data) => {
      let raw: unknown
      try {
        raw = JSON.parse(data.toString())
      }
      catch {
        this.send(ws, { type: 'error', message: '消息格式不是有效的 JSON', code: 'INVALID_JSON' })
        return
      }
      if (!isRecord(raw) || typeof raw.type !== 'string') {
        this.send(ws, { type: 'error', message: '缺少消息类型', code: 'INVALID_MESSAGE' })
        return
      }
      const msg = raw as unknown as WsClientMessage

      if (!role) {
        if (msg.type !== 'join') {
          this.fail(ws, '请先加入课堂', 'NOT_JOINED', 4001)
          return
        }
        clearTimeout(joinTimer)
        try {
          const joined = this.join(ws, msg)
          role = joined.role
          deckRole = joined.deckRole ?? null
          studentId = joined.studentId ?? null
        }
        catch (error) {
          const message = error instanceof AppError ? error.message : '加入课堂失败'
          const code = error instanceof AppError ? error.code : 'JOIN_FAILED'
          this.fail(ws, message, code, code === 'INVALID_HOST_KEY' ? 4003 : 4004)
        }
        return
      }

      try {
        this.handleAuthenticatedMessage(ws, role, deckRole, studentId, msg)
      }
      catch (error) {
        if (error instanceof AppError)
          this.send(ws, { type: 'error', message: error.message, code: error.code })
        else {
          console.error('[lumen] WebSocket handler failed:', error)
          this.send(ws, { type: 'error', message: '服务器处理消息时出错', code: 'INTERNAL_ERROR' })
        }
      }
    })

    ws.on('close', () => {
      clearTimeout(joinTimer)
      let changed = false
      if (this.hostSockets.delete(ws))
        changed = true
      if (this.decks.delete(ws))
        changed = true
      if (this.students.delete(ws))
        changed = true
      if (changed)
        this.broadcastSnapshots()
    })
    ws.on('error', () => {
      // 'close' always follows; no noisy stack traces for normal browser reloads.
    })
  }

  private join(ws: WSWebSocket, msg: WsClientMessage): { role: 'host' | 'student' | 'deck'; deckRole?: 'host' | 'audience'; studentId?: string } {
    if (msg.type !== 'join')
      throw new AppError('请先发送 join 消息', { code: 'NOT_A_JOIN' })
    if (msg.roomId?.toLowerCase() !== this.service.roomId)
      throw new AppError('课堂不存在或课堂码不正确', { code: 'INVALID_ROOM' })

    if (msg.role === 'host') {
      if (!secretsMatch(msg.hostKey, this.config.hostKey))
        throw new AppError('讲师密钥不正确，请检查 HOST_KEY 配置', { code: 'INVALID_HOST_KEY' })
      this.hostSockets.add(ws)
      this.broadcastSnapshots()
      return { role: 'host' }
    }

    if (msg.role === 'student') {
      const participant = this.service.joinParticipant(msg.participantId, msg.name)
      this.students.set(ws, { participantId: participant.id, name: participant.name, lastReactAt: 0 })
      this.broadcastSnapshots()
      return { role: 'student', studentId: participant.id }
    }

    if (msg.role === 'deck') {
      if (msg.deckRole !== 'host' && msg.deckRole !== 'audience')
        throw new AppError('deckRole 无效', { code: 'INVALID_DECK_ROLE' })
      if (msg.deckRole === 'host' && !secretsMatch(msg.hostKey, this.config.hostKey))
        throw new AppError('讲师密钥不正确，请检查 HOST_KEY 配置', { code: 'INVALID_HOST_KEY' })
      this.decks.set(ws, { deckRole: msg.deckRole })
      this.broadcastSnapshots()
      return { role: 'deck', deckRole: msg.deckRole }
    }

    throw new AppError('未知的加入角色', { code: 'INVALID_ROLE' })
  }

  private handleAuthenticatedMessage(
    ws: WSWebSocket,
    role: 'host' | 'student' | 'deck',
    deckRole: 'host' | 'audience' | null,
    studentId: string | null,
    msg: WsClientMessage,
  ): void {
    if (role === 'deck') {
      if (msg.type === 'deck:state' && deckRole === 'host' && Number.isInteger(msg.page))
        this.service.syncFromHostDeck(msg.page)
      return
    }

    if (role === 'student') {
      const student = this.students.get(ws)
      if (!student)
        return
      if (msg.type === 'student:ask') {
        this.service.addQuestion(student.participantId, msg.text)
        return
      }
      if (msg.type === 'student:vote') {
        this.service.vote(student.participantId, msg.pollId, msg.optionId)
        return
      }
      if (msg.type === 'student:hand') {
        this.service.setHand(student.participantId, Boolean(msg.raised))
        return
      }
      if (msg.type === 'student:upvote') {
        this.service.upvoteQuestion(student.participantId, msg.questionId)
        return
      }
      if (msg.type === 'student:react') {
        const now = Date.now()
        if (now - student.lastReactAt < 500)
          return
        if (!REACTION_EMOJIS.includes(msg.emoji as ReactionEmoji))
          throw new AppError('不支持的表情')
        student.lastReactAt = now
        this.broadcastToApps({ type: 'reaction', id: `r_${randomUUID().slice(0, 8)}`, emoji: msg.emoji, name: student.name })
        return
      }
      if (msg.type === 'deck:state' && studentId)
        return
      return
    }

    // Hosts only listen; their control actions go through the authenticated REST API.
  }

  getPresence(): Presence {
    const onlineParticipantIds = new Set<string>()
    for (const [ws, student] of this.students) {
      if (ws.readyState === WSWebSocket.OPEN)
        onlineParticipantIds.add(student.participantId)
    }
    let hostDeckOnline = false
    for (const [ws, deck] of this.decks) {
      if (ws.readyState === WSWebSocket.OPEN && deck.deckRole === 'host') {
        hostDeckOnline = true
        break
      }
    }
    return {
      onlineParticipantIds,
      hostOnline: this.hostSockets.size > 0,
      deckOnline: hostDeckOnline,
    }
  }

  buildHostSnapshot(): RoomSnapshot {
    return this.service.getSnapshot({ role: 'host', presence: this.getPresence() })
  }

  getOverview(): PublicOverview {
    const presence = this.getPresence()
    const slides = this.course.getOutline()
    return {
      roomId: this.service.roomId,
      course: this.course.getInfo(),
      currentPage: this.service.currentPage,
      totalSlides: this.service.totalSlides,
      currentTitle: slides[this.service.currentPage - 1]?.title ?? '',
      hostOnline: presence.hostOnline,
      deckOnline: presence.deckOnline,
      onlineCount: presence.onlineParticipantIds.size,
      live: presence.hostOnline || presence.deckOnline,
      startedAt: this.service.startedAt,
    }
  }

  private broadcastSnapshots(): void {
    const presence = this.getPresence()
    for (const ws of this.hostSockets) {
      if (ws.readyState === WSWebSocket.OPEN)
        this.send(ws, { type: 'room:snapshot', snapshot: this.service.getSnapshot({ role: 'host', presence }) })
    }
    for (const [ws, student] of this.students) {
      if (ws.readyState === WSWebSocket.OPEN)
        this.send(ws, { type: 'room:snapshot', snapshot: this.service.getSnapshot({ role: 'student', participantId: student.participantId, presence }) })
    }
    for (const ws of this.decks.keys()) {
      if (ws.readyState === WSWebSocket.OPEN)
        this.send(ws, { type: 'room:snapshot', snapshot: this.service.getSnapshot({ role: 'deck', presence }) })
    }
  }

  private broadcastDeckCommand(page: number): void {
    for (const ws of this.decks.keys()) {
      if (ws.readyState === WSWebSocket.OPEN)
        this.send(ws, { type: 'deck:command', action: 'go', page })
    }
  }

  private broadcastToApps(message: WsServerMessage): void {
    for (const ws of this.hostSockets) {
      if (ws.readyState === WSWebSocket.OPEN)
        this.send(ws, message)
    }
    for (const ws of this.students.keys()) {
      if (ws.readyState === WSWebSocket.OPEN)
        this.send(ws, message)
    }
  }

  broadcastNarrationStart(id: string, source: NarrationSource, author: string): void {
    this.broadcastToApps({ type: 'narration:start', id, source, author })
  }

  broadcastNarrationDelta(id: string, delta: string): void {
    if (!delta)
      return
    this.broadcastToApps({ type: 'narration:delta', id, delta })
  }

  broadcastNarrationEnd(id: string, cancelled = false): void {
    this.broadcastToApps({ type: 'narration:end', id, cancelled })
  }

  private send(ws: WSWebSocket, message: WsServerMessage): void {
    try {
      ws.send(JSON.stringify(message))
    }
    catch {
      // Socket closed between the readyState check and send.
    }
  }

  private fail(ws: WSWebSocket, message: string, code: string, closeCode: number): void {
    this.send(ws, { type: 'error', message, code })
    try {
      ws.close(closeCode, code)
    }
    catch {
      ws.terminate()
    }
  }

  close(): void {
    clearInterval(this.heartbeat)
    this.service.off('change', this.onServiceChange)
    for (const ws of this.wss.clients)
      ws.terminate()
    this.wss.close()
  }
}
