import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  ANNOTATION_COLORS,
  type AiMessage,
  type Annotation,
  type AnnotationColor,
  type AnnotationSource,
  type Narration,
  type NarrationSource,
  type NormalizedPoint,
  type NormalizedRect,
  type ParticipantView,
  type PollDefinition,
  type PollView,
  type QuestionStatus,
  type QuestionView,
  type RoomSnapshot,
} from '../../shared/types'
import { POLLS, SLIDES_META, getPollForSlide } from './course-data'
import { AppError } from './errors'

export interface ServiceChange {
  kind: 'page' | 'annotations' | 'poll' | 'questions' | 'narration' | 'aiMessage' | 'participants' | 'reset'
  pageChanged?: boolean
  actor?: string
}

interface QuestionRecord {
  id: string
  participantId: string
  author: string
  text: string
  createdAt: string
  status: QuestionStatus
  upvoterIds: string[]
}

interface ParticipantRecord {
  id: string
  name: string
  joinedAt: string
  handRaised: boolean
}

interface ActivePollRecord {
  pollId: string
  status: 'open' | 'revealed'
  votes: Record<string, string>
  openedAt: string
  revealedAt: string | null
}

interface PersistedRoomState {
  version: 1
  roomId: string
  page: number
  startedAt: string
  revision: number
  annotations: Annotation[]
  questions: QuestionRecord[]
  poll: ActivePollRecord | null
  narrations: Narration[]
  aiMessages: AiMessage[]
  participants: ParticipantRecord[]
}

export interface Presence {
  onlineParticipantIds: ReadonlySet<string>
  hostOnline: boolean
  deckOnline: boolean
}

export interface SnapshotOptions {
  role: 'host' | 'student' | 'deck'
  participantId?: string
  presence?: Presence
}

export interface NewAnnotationInput {
  kind: 'highlight' | 'pen' | 'text'
  page?: number
  color?: AnnotationColor
  rect?: NormalizedRect
  points?: NormalizedPoint[]
  label?: string
  x?: number
  y?: number
  text?: string
}

export interface NarrationInput {
  id?: string
  source: NarrationSource
  author?: string
  text: string
  slide?: number
}

export interface ClassroomServiceOptions {
  roomId: string
  dataDir?: string
  persist?: boolean
}

const MAX_ANNOTATIONS = 300
const MAX_QUESTIONS = 120
const MAX_NARRATIONS = 40
const MAX_AI_MESSAGES = 80
const STUDENT_ASK_COOLDOWN_MS = 2500

function nowIso(): string {
  return new Date().toISOString()
}

function round(value: number): number {
  return Math.round(value * 10000) / 10000
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function cleanSingleLine(value: unknown, field: string, max: number): string {
  if (typeof value !== 'string')
    throw new AppError(`${field} 必须是文本`)
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!cleaned)
    throw new AppError(`${field} 不能为空`)
  if (cleaned.length > max)
    throw new AppError(`${field} 过长（最多 ${max} 个字符）`)
  return cleaned
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export class ClassroomService extends EventEmitter {
  readonly totalSlides = SLIDES_META.length
  private state: PersistedRoomState
  private readonly persistFile?: string

  constructor(private readonly options: ClassroomServiceOptions) {
    super()
    const { roomId, dataDir, persist = true } = options
    if (persist && dataDir)
      this.persistFile = path.join(dataDir, `room-${roomId}.json`)
    this.state = {
      version: 1,
      roomId,
      page: 1,
      startedAt: nowIso(),
      revision: 0,
      annotations: [],
      questions: [],
      poll: null,
      narrations: [],
      aiMessages: [],
      participants: [],
    }
    this.load()
  }

  private load(): void {
    if (!this.persistFile || !existsSync(this.persistFile))
      return
    try {
      const saved = JSON.parse(readFileSync(this.persistFile, 'utf8')) as Partial<PersistedRoomState>
      if (saved.version !== 1 || saved.roomId !== this.options.roomId)
        return
      this.state = {
        ...this.state,
        page: Number.isInteger(saved.page) ? clamp(saved.page as number, 1, this.totalSlides) : 1,
        startedAt: typeof saved.startedAt === 'string' ? saved.startedAt : this.state.startedAt,
        revision: Number.isFinite(saved.revision) ? Number(saved.revision) : 0,
        annotations: Array.isArray(saved.annotations) ? saved.annotations : [],
        questions: Array.isArray(saved.questions) ? saved.questions : [],
        poll: saved.poll ?? null,
        narrations: Array.isArray(saved.narrations) ? saved.narrations : [],
        aiMessages: Array.isArray(saved.aiMessages) ? saved.aiMessages : [],
        participants: Array.isArray(saved.participants) ? saved.participants : [],
      }
      if (this.state.poll && !POLLS.some(p => p.id === this.state.poll?.pollId))
        this.state.poll = null
    }
    catch {
      // Ignore corrupt persisted state and start a clean session.
    }
  }

  private persist(): void {
    if (!this.persistFile)
      return
    try {
      mkdirSync(path.dirname(this.persistFile), { recursive: true })
      writeFileSync(this.persistFile, JSON.stringify(this.state), 'utf8')
    }
    catch (error) {
      console.error('[lumen] Failed to persist classroom state:', error)
    }
  }

  private touch(change: ServiceChange): void {
    this.state.revision += 1
    this.persist()
    this.emit('change', change)
  }

  get roomId(): string {
    return this.state.roomId
  }

  get revision(): number {
    return this.state.revision
  }

  get currentPage(): number {
    return this.state.page
  }

  get startedAt(): string {
    return this.state.startedAt
  }

  get activePollId(): string | null {
    return this.state.poll?.pollId ?? null
  }

  getParticipantRecords(): ParticipantRecord[] {
    return this.state.participants.map(p => ({ ...p }))
  }

  getMessages(): AiMessage[] {
    return this.state.aiMessages.map(m => ({ ...m }))
  }

  // ── Navigation ─────────────────────────────────────────────────────────

  goToPage(page: number, actor = 'host'): { page: number; changed: boolean } {
    if (!Number.isInteger(page) || page < 1 || page > this.totalSlides)
      throw new AppError(`页码必须在 1–${this.totalSlides} 之间`, { status: 400, code: 'INVALID_PAGE' })
    if (page === this.state.page)
      return { page, changed: false }
    this.state.page = page
    this.touch({ kind: 'page', pageChanged: true, actor })
    return { page, changed: true }
  }

  next(step = 1, actor = 'host'): { page: number; changed: boolean; boundary?: 'end' } {
    if (!Number.isInteger(step) || step < 1 || step > 20)
      throw new AppError('step 必须是 1–20 的整数')
    const target = Math.min(this.totalSlides, this.state.page + step)
    if (target === this.state.page)
      return { page: this.state.page, changed: false, boundary: 'end' }
    return this.goToPage(target, actor)
  }

  prev(step = 1, actor = 'host'): { page: number; changed: boolean; boundary?: 'start' } {
    if (!Number.isInteger(step) || step < 1 || step > 20)
      throw new AppError('step 必须是 1–20 的整数')
    const target = Math.max(1, this.state.page - step)
    if (target === this.state.page)
      return { page: this.state.page, changed: false, boundary: 'start' }
    return this.goToPage(target, actor)
  }

  /** Page changes initiated inside the host Slidev iframe via keyboard / built-in controls. */
  syncFromHostDeck(page: number, actor = 'deck'): { page: number; changed: boolean } {
    if (!Number.isInteger(page) || page < 1 || page > this.totalSlides)
      return { page: this.state.page, changed: false }
    return this.goToPage(page, actor)
  }

  // ── Annotations ────────────────────────────────────────────────────────

  addAnnotation(input: NewAnnotationInput, source: AnnotationSource): Annotation {
    if (this.state.annotations.length >= MAX_ANNOTATIONS)
      throw new AppError('标注数量已达上限，请先清除部分标注', { status: 409, code: 'ANNOTATION_LIMIT' })
    const page = input.page ?? this.state.page
    if (!Number.isInteger(page) || page < 1 || page > this.totalSlides)
      throw new AppError(`标注页码必须在 1–${this.totalSlides} 之间`)
    const base = {
      id: `ann_${randomUUID().slice(0, 10)}`,
      page,
      source,
      createdAt: nowIso(),
    }
    let annotation: Annotation

    if (input.kind === 'highlight') {
      const color = this.validateColor(input.color, 'amber', ['amber', 'coral', 'mint', 'sky', 'ink'])
      if (!input.rect || !['x', 'y', 'w', 'h'].every(k => isFiniteNumber((input.rect as unknown as Record<string, unknown>)[k])))
        throw new AppError('highlight 类型需要 rect: { x, y, w, h }，取值为 0–1 的归一化坐标')
      const x1 = clamp(Math.min(input.rect.x, input.rect.x + input.rect.w), 0, 1)
      const y1 = clamp(Math.min(input.rect.y, input.rect.y + input.rect.h), 0, 1)
      const x2 = clamp(Math.max(input.rect.x, input.rect.x + input.rect.w), 0, 1)
      const y2 = clamp(Math.max(input.rect.y, input.rect.y + input.rect.h), 0, 1)
      if (x2 - x1 < 0.015 || y2 - y1 < 0.015)
        throw new AppError('高亮区域太小或完全位于画面之外')
      const label = input.label ? cleanSingleLine(input.label, '标注文字', 60) : undefined
      annotation = { ...base, kind: 'highlight', color, rect: { x: round(x1), y: round(y1), w: round(x2 - x1), h: round(y2 - y1) }, ...(label ? { label } : {}) }
    }
    else if (input.kind === 'pen') {
      const color = this.validateColor(input.color, 'coral', ['amber', 'coral', 'mint', 'sky', 'ink'])
      if (!Array.isArray(input.points) || input.points.length < 2)
        throw new AppError('pen 类型需要至少 2 个点：points: [{ x, y }, ...]')
      if (input.points.length > 500)
        throw new AppError('手绘笔迹最多 500 个点，请简化路径')
      const points: NormalizedPoint[] = input.points.map((point, index) => {
        if (!point || !isFiniteNumber(point.x) || !isFiniteNumber(point.y))
          throw new AppError(`points[${index}] 需要数值 x、y`)
        return { x: round(clamp(point.x, 0, 1)), y: round(clamp(point.y, 0, 1)) }
      })
      annotation = { ...base, kind: 'pen', color, points }
    }
    else if (input.kind === 'text') {
      const color = this.validateColor(input.color, 'ink', ['amber', 'coral', 'mint', 'sky', 'ink'])
      if (!isFiniteNumber(input.x) || !isFiniteNumber(input.y))
        throw new AppError('text 类型需要 x、y 坐标（0–1 的归一化值）')
      if (input.x < 0 || input.x > 1 || input.y < 0 || input.y > 1)
        throw new AppError('x、y 必须在 0–1 之间')
      const text = cleanSingleLine(input.text, '标注文本', 90)
      annotation = { ...base, kind: 'text', color, x: round(input.x), y: round(input.y), text }
    }
    else {
      throw new AppError('kind 仅支持 highlight、pen、text')
    }

    this.state.annotations.push(annotation)
    this.touch({ kind: 'annotations', actor: source })
    return annotation
  }

  private validateColor<T extends AnnotationColor>(color: unknown, fallback: T, allowed: readonly AnnotationColor[]): AnnotationColor {
    if (color === undefined)
      return fallback
    if (typeof color !== 'string' || !allowed.includes(color as AnnotationColor) || !(color in ANNOTATION_COLORS))
      throw new AppError(`color 仅支持：${allowed.join('、')}`)
    return color as AnnotationColor
  }

  clearAnnotations(options: { page?: number; all?: boolean } = {}, actor = 'host'): { removed: number } {
    const before = this.state.annotations.length
    if (options.all) {
      this.state.annotations = []
    }
    else {
      const page = options.page ?? this.state.page
      if (!Number.isInteger(page) || page < 1 || page > this.totalSlides)
        throw new AppError(`页码必须在 1–${this.totalSlides} 之间`)
      this.state.annotations = this.state.annotations.filter(a => a.page !== page)
    }
    const removed = before - this.state.annotations.length
    if (removed > 0)
      this.touch({ kind: 'annotations', actor })
    return { removed }
  }

  // ── Polls ──────────────────────────────────────────────────────────────

  openPoll(pollId: string, actor = 'host'): { poll: PollDefinition; pageChanged: boolean } {
    const poll = POLLS.find(p => p.id === pollId)
    if (!poll)
      throw new AppError(`没有找到投票 ${pollId}。可用投票：${POLLS.map(p => p.id).join('、')}`, { code: 'POLL_NOT_FOUND' })
    const pageChanged = this.state.page !== poll.slide
    this.state.page = poll.slide
    this.state.poll = {
      pollId: poll.id,
      status: 'open',
      votes: {},
      openedAt: nowIso(),
      revealedAt: null,
    }
    this.touch({ kind: 'poll', pageChanged, actor })
    return { poll, pageChanged }
  }

  revealPoll(actor = 'host'): { revealed: boolean } {
    if (!this.state.poll)
      throw new AppError('当前没有进行中的投票', { code: 'NO_ACTIVE_POLL' })
    if (this.state.poll.status === 'revealed')
      return { revealed: false }
    this.state.poll.status = 'revealed'
    this.state.poll.revealedAt = nowIso()
    this.touch({ kind: 'poll', actor })
    return { revealed: true }
  }

  vote(participantId: string, pollId: string, optionId: string): { pollId: string; optionId: string } {
    if (!this.state.poll || this.state.poll.pollId !== pollId)
      throw new AppError('投票已结束或已更换，请刷新页面', { status: 409, code: 'POLL_CLOSED' })
    if (this.state.poll.status !== 'open')
      throw new AppError('答案已经公布，本轮投票已截止', { status: 409, code: 'POLL_REVEALED' })
    const poll = POLLS.find(p => p.id === pollId)
    if (!poll)
      throw new AppError('投票不存在', { status: 404, code: 'POLL_NOT_FOUND' })
    if (!poll.options.some(o => o.id === optionId))
      throw new AppError('选项不存在')
    this.state.poll.votes[participantId] = optionId
    this.touch({ kind: 'poll', actor: 'student' })
    return { pollId, optionId }
  }

  // ── Questions & presence-related state ────────────────────────────────

  joinParticipant(participantId: string, name: string): ParticipantRecord {
    if (typeof participantId !== 'string' || !/^[A-Za-z0-9_-]{6,64}$/.test(participantId))
      throw new AppError('参与者标识无效', { code: 'INVALID_PARTICIPANT' })
    const cleanedName = cleanSingleLine(name, '昵称', 24)
    const existing = this.state.participants.find(p => p.id === participantId)
    if (existing) {
      if (existing.name !== cleanedName) {
        existing.name = cleanedName
        this.touch({ kind: 'participants', actor: 'student' })
      }
      return { ...existing }
    }
    const record: ParticipantRecord = { id: participantId, name: cleanedName, joinedAt: nowIso(), handRaised: false }
    this.state.participants.push(record)
    if (this.state.participants.length > 500)
      this.state.participants = this.state.participants.slice(-500)
    this.touch({ kind: 'participants', actor: 'student' })
    return { ...record }
  }

  setHand(participantId: string, raised: boolean): { raised: boolean; changed: boolean } {
    const participant = this.state.participants.find(p => p.id === participantId)
    if (!participant)
      throw new AppError('请先加入课堂', { status: 404, code: 'PARTICIPANT_NOT_FOUND' })
    if (participant.handRaised === raised)
      return { raised, changed: false }
    participant.handRaised = raised
    this.touch({ kind: 'participants', actor: 'student' })
    return { raised, changed: true }
  }

  addQuestion(participantId: string, text: string): QuestionView {
    const participant = this.state.participants.find(p => p.id === participantId)
    if (!participant)
      throw new AppError('请先加入课堂', { status: 404, code: 'PARTICIPANT_NOT_FOUND' })
    const cleaned = cleanSingleLine(text, '问题', 240)
    if (cleaned.length < 2)
      throw new AppError('问题太短了，至少写 2 个字')
    if (this.state.questions.length >= MAX_QUESTIONS)
      throw new AppError('提问数量已达上限，请等待讲师清理', { status: 409, code: 'QUESTION_LIMIT' })
    const recent = this.state.questions.find(q => q.participantId === participantId && Date.now() - new Date(q.createdAt).getTime() < STUDENT_ASK_COOLDOWN_MS)
    if (recent)
      throw new AppError('提问太快了，先等两秒再发', { status: 429, code: 'ASK_COOLDOWN' })
    const record: QuestionRecord = {
      id: `q_${randomUUID().slice(0, 10)}`,
      participantId,
      author: participant.name,
      text: cleaned,
      createdAt: nowIso(),
      status: 'pending',
      upvoterIds: [],
    }
    this.state.questions.push(record)
    this.touch({ kind: 'questions', actor: 'student' })
    return this.viewQuestion(record, participantId)
  }

  upvoteQuestion(participantId: string, questionId: string): { upvoted: boolean } {
    if (!this.state.participants.some(p => p.id === participantId))
      throw new AppError('请先加入课堂', { status: 404, code: 'PARTICIPANT_NOT_FOUND' })
    const question = this.state.questions.find(q => q.id === questionId)
    if (!question)
      throw new AppError('问题不存在', { status: 404, code: 'QUESTION_NOT_FOUND' })
    const index = question.upvoterIds.indexOf(participantId)
    let upvoted: boolean
    if (index === -1) {
      question.upvoterIds.push(participantId)
      upvoted = true
    }
    else {
      question.upvoterIds.splice(index, 1)
      upvoted = false
    }
    this.touch({ kind: 'questions', actor: 'student' })
    return { upvoted }
  }

  setQuestionStatus(questionId: string, status: QuestionStatus, actor = 'host'): { changed: boolean } {
    if (status !== 'pending' && status !== 'answered')
      throw new AppError('status 仅支持 pending 或 answered')
    const question = this.state.questions.find(q => q.id === questionId)
    if (!question)
      throw new AppError('问题不存在', { status: 404, code: 'QUESTION_NOT_FOUND' })
    if (question.status === status)
      return { changed: false }
    question.status = status
    this.touch({ kind: 'questions', actor })
    return { changed: true }
  }

  // ── Narration & AI transcript ──────────────────────────────────────────

  addNarration(input: NarrationInput): Narration {
    if (typeof input.text !== 'string')
      throw new AppError('讲解内容必须是文本')
    const text = input.text.trim()
    if (!text)
      throw new AppError('讲解内容不能为空')
    if (text.length > 12000)
      throw new AppError('单次讲解内容过长（最多 12000 字）')
    const slide = input.slide ?? this.state.page
    const source = input.source
    const author = (input.author || (source === 'ai' ? 'AI 助教' : source === 'mcp' ? '外部 AI' : '讲师')).slice(0, 60)
    const narration: Narration = {
      id: input.id || `nar_${randomUUID().slice(0, 10)}`,
      source,
      author,
      text,
      slide: clamp(slide, 1, this.totalSlides),
      createdAt: nowIso(),
    }
    this.state.narrations.push(narration)
    if (this.state.narrations.length > MAX_NARRATIONS)
      this.state.narrations = this.state.narrations.slice(-MAX_NARRATIONS)
    this.touch({ kind: 'narration', actor: source })
    return narration
  }

  addUserMessage(text: string): AiMessage {
    const cleaned = cleanSingleLine(text, '消息', 1500)
    const message: AiMessage = {
      id: `msg_${randomUUID().slice(0, 10)}`,
      role: 'user',
      content: cleaned,
      createdAt: nowIso(),
    }
    this.pushAiMessage(message)
    return message
  }

  addAssistantMessage(input: { content: string; mode: 'demo' | 'model'; error?: boolean; toolsUsed?: string[] }): AiMessage {
    const message: AiMessage = {
      id: `msg_${randomUUID().slice(0, 10)}`,
      role: 'assistant',
      content: input.content.slice(0, 20000),
      mode: input.mode,
      error: input.error ?? false,
      toolsUsed: input.toolsUsed?.length ? [...input.toolsUsed] : undefined,
      createdAt: nowIso(),
    }
    this.pushAiMessage(message)
    return message
  }

  private pushAiMessage(message: AiMessage): void {
    this.state.aiMessages.push(message)
    if (this.state.aiMessages.length > MAX_AI_MESSAGES)
      this.state.aiMessages = this.state.aiMessages.slice(-MAX_AI_MESSAGES)
    this.touch({ kind: 'aiMessage' })
  }

  /** Conversation history sent to a model; UI-only error notices are skipped. */
  getAiHistory(limit = 14): AiMessage[] {
    return this.state.aiMessages
      .filter(m => !(m.role === 'assistant' && m.error))
      .slice(-limit)
      .map(m => ({ ...m }))
  }

  // ── Views ──────────────────────────────────────────────────────────────

  private viewQuestion(record: QuestionRecord, participantId?: string): QuestionView {
    return {
      id: record.id,
      author: record.author,
      text: record.text,
      createdAt: record.createdAt,
      status: record.status,
      upvotes: record.upvoterIds.length,
      myUpvote: participantId ? record.upvoterIds.includes(participantId) : false,
    }
  }

  getQuestionViews(participantId?: string): QuestionView[] {
    return this.state.questions.map(q => this.viewQuestion(q, participantId))
  }

  buildPollView(role: 'host' | 'student' | 'deck', participantId?: string): PollView | null {
    const active = this.state.poll
    if (!active)
      return null
    const definition = POLLS.find(p => p.id === active.pollId)
    if (!definition)
      return null
    const counts: Record<string, number> = {}
    for (const option of definition.options)
      counts[option.id] = 0
    for (const optionId of Object.values(active.votes)) {
      if (optionId in counts)
        counts[optionId] += 1
    }
    const visible = role === 'host' || active.status === 'revealed'
    const view: PollView = {
      ...definition,
      status: active.status,
      counts: visible ? counts : null,
      totalVotes: Object.keys(active.votes).length,
      openedAt: active.openedAt,
      revealedAt: active.revealedAt,
    }
    if (!visible) {
      delete view.correctOption
      view.explanation = ''
    }
    if (role === 'student' && participantId)
      view.myVote = active.votes[participantId] ?? null
    return view
  }

  getSnapshot(options: SnapshotOptions): RoomSnapshot {
    const { role, participantId, presence } = options
    const online = presence?.onlineParticipantIds ?? new Set<string>()
    const participants: ParticipantView[] = this.state.participants
      .filter(p => role === 'host' || online.has(p.id))
      .map(p => ({ id: p.id, name: p.name, online: online.has(p.id), handRaised: p.handRaised && online.has(p.id), joinedAt: p.joinedAt }))
    const questions = this.state.questions.map(q => this.viewQuestion(q, participantId))
    const snapshot: RoomSnapshot = {
      roomId: this.roomId,
      revision: this.state.revision,
      page: this.state.page,
      totalSlides: this.totalSlides,
      startedAt: this.state.startedAt,
      serverTime: nowIso(),
      annotations: this.state.annotations.map(a => ({ ...a })),
      questions,
      pendingQuestionCount: questions.filter(q => q.status === 'pending').length,
      poll: this.buildPollView(role, participantId),
      narrations: this.state.narrations.slice(-30).map(n => ({ ...n })),
      participants,
      onlineCount: online.size,
      handCount: participants.filter(p => p.online && p.handRaised).length,
      hostOnline: presence?.hostOnline ?? false,
      deckOnline: presence?.deckOnline ?? false,
    }
    if (role === 'host')
      snapshot.aiMessages = this.state.aiMessages.slice(-40).map(m => ({ ...m }))
    return snapshot
  }

  /** Compact state used by MCP and the built-in assistant. */
  getToolState(presence?: Presence): Record<string, unknown> {
    const online = presence?.onlineParticipantIds ?? new Set<string>()
    const poll = this.buildPollView('host')
    const definition = this.state.poll ? POLLS.find(p => p.id === this.state.poll?.pollId) : null
    return {
      roomId: this.roomId,
      currentPage: this.state.page,
      totalSlides: this.totalSlides,
      currentSlide: SLIDES_META[this.state.page - 1] ? {
        index: this.state.page,
        title: SLIDES_META[this.state.page - 1].title,
        section: SLIDES_META[this.state.page - 1].section,
        summary: SLIDES_META[this.state.page - 1].summary,
        keyPoints: SLIDES_META[this.state.page - 1].keyPoints,
        hasPoll: Boolean(getPollForSlide(this.state.page)),
      } : null,
      activePoll: poll && definition ? {
        id: poll.id,
        slide: poll.slide,
        question: poll.question,
        status: poll.status,
        options: poll.options,
        counts: poll.counts,
        totalVotes: poll.totalVotes,
        correctOption: poll.correctOption,
        explanation: poll.explanation,
      } : null,
      pendingQuestions: this.state.questions
        .filter(q => q.status === 'pending')
        .sort((a, b) => b.upvoterIds.length - a.upvoterIds.length)
        .slice(0, 8)
        .map(q => ({ id: q.id, author: q.author, text: q.text, upvotes: q.upvoterIds.length, createdAt: q.createdAt })),
      onlineParticipants: this.state.participants.filter(p => online.has(p.id)).map(p => ({ name: p.name, handRaised: p.handRaised })),
      annotationsOnCurrentPage: this.state.annotations.filter(a => a.page === this.state.page).length,
      recentNarrations: this.state.narrations.slice(-3).map(n => ({ author: n.author, slide: n.slide, text: n.text.slice(0, 600), createdAt: n.createdAt })),
    }
  }

  reset(actor = 'host'): void {
    this.state.page = 1
    this.state.startedAt = nowIso()
    this.state.annotations = []
    this.state.questions = []
    this.state.poll = null
    this.state.narrations = []
    this.state.aiMessages = []
    for (const participant of this.state.participants)
      participant.handRaised = false
    this.touch({ kind: 'reset', pageChanged: true, actor })
  }
}

export { MAX_AI_MESSAGES, MAX_ANNOTATIONS, MAX_NARRATIONS, MAX_QUESTIONS }
