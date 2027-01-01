// Types shared by the server, the browser client, and the Slidev bridge.

export type AnnotationColor = 'amber' | 'coral' | 'mint' | 'sky' | 'ink'
export type AnnotationKind = 'highlight' | 'pen' | 'text'
export type AnnotationSource = 'host' | 'ai' | 'mcp'

export const ANNOTATION_COLORS: Record<AnnotationColor, string> = {
  amber: '#ffb224',
  coral: '#ff6b4a',
  mint: '#2fb89b',
  sky: '#3b82f6',
  ink: '#13251f',
}

export interface NormalizedPoint {
  x: number
  y: number
}

export interface NormalizedRect {
  x: number
  y: number
  w: number
  h: number
}

interface AnnotationBase {
  id: string
  page: number
  color: AnnotationColor
  source: AnnotationSource
  createdAt: string
}

export interface HighlightAnnotation extends AnnotationBase {
  kind: 'highlight'
  rect: NormalizedRect
  label?: string
}

export interface PenAnnotation extends AnnotationBase {
  kind: 'pen'
  points: NormalizedPoint[]
}

export interface TextAnnotation extends AnnotationBase {
  kind: 'text'
  x: number
  y: number
  text: string
}

export type Annotation = HighlightAnnotation | PenAnnotation | TextAnnotation

export interface PollOption {
  id: string
  label: string
}

export interface PollDefinition {
  id: string
  slide: number
  question: string
  options: PollOption[]
  /** Omit for opinion polls with no right answer. */
  correctOption?: string
  explanation: string
}

export interface PollView extends PollDefinition {
  status: 'open' | 'revealed'
  counts: Record<string, number> | null
  totalVotes: number
  myVote?: string | null
  openedAt: string
  revealedAt?: string | null
}

export type QuestionStatus = 'pending' | 'answered'

export interface QuestionView {
  id: string
  author: string
  text: string
  createdAt: string
  status: QuestionStatus
  upvotes: number
  myUpvote: boolean
}

export type NarrationSource = 'ai' | 'mcp' | 'host'

export interface Narration {
  id: string
  source: NarrationSource
  author: string
  text: string
  slide: number
  createdAt: string
}

export interface AiMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  mode?: 'demo' | 'model'
  error?: boolean
  toolsUsed?: string[]
  createdAt: string
}

export interface ParticipantView {
  id: string
  name: string
  online: boolean
  handRaised: boolean
  joinedAt: string
}

export interface CourseOutlineItem {
  index: number
  title: string
  section: string
  chapter: string
  summary: string
  keyPoints: string[]
  durationMinutes: number
  hasPoll: boolean
}

export interface SlideDetail extends CourseOutlineItem {
  body: string
  notes: string
  pollId?: string
}

export interface CourseInfo {
  id: string
  title: string
  subtitle: string
  description: string
  eyebrow: string
  level: string
  audience: string
  totalSlides: number
  totalMinutes: number
  slides: CourseOutlineItem[]
}

export interface RoomSnapshot {
  roomId: string
  revision: number
  page: number
  totalSlides: number
  startedAt: string
  serverTime: string
  annotations: Annotation[]
  questions: QuestionView[]
  pendingQuestionCount: number
  poll: PollView | null
  narrations: Narration[]
  participants: ParticipantView[]
  onlineCount: number
  handCount: number
  hostOnline: boolean
  deckOnline: boolean
  /** Present only in snapshots delivered to the teacher studio. */
  aiMessages?: AiMessage[]
}

export interface PublicOverview {
  roomId: string
  course: CourseInfo
  currentPage: number
  totalSlides: number
  currentTitle: string
  hostOnline: boolean
  deckOnline: boolean
  onlineCount: number
  live: boolean
  startedAt: string
}

export type ReactionEmoji = '👏' | '👍' | '❤️' | '😮' | '🤔' | '🎉'
export const REACTION_EMOJIS: ReactionEmoji[] = ['👏', '👍', '❤️', '😮', '🤔', '🎉']

export interface AiSettingsView {
  providerName: string
  baseUrl: string
  model: string
  hasKey: boolean
  keyHint: string
  mode: 'demo' | 'model'
}

export interface TeachingToolInfo {
  name: string
  title: string
  description: string
}

export interface McpClientInfo {
  id: string
  name: string
  version: string
  transport: string
  firstSeen: string
  lastSeen: string
  calls: number
}

export interface McpActivity {
  id: string
  at: string
  client: string
  tool: string
  ok: boolean
  durationMs: number
  summary?: string
}

export interface IntegrationInfo {
  roomId: string
  mcp: {
    httpUrl: string
    stdioPath: string
    stdioBuilt: boolean
    token: string
    tools: TeachingToolInfo[]
  }
  clients: McpClientInfo[]
  activity: McpActivity[]
  ai: AiSettingsView
}

// ── WebSocket protocol ──────────────────────────────────────────────────

export type WsClientMessage =
  | { type: 'join'; roomId: string; role: 'host'; hostKey: string }
  | { type: 'join'; roomId: string; role: 'student'; participantId: string; name: string }
  | { type: 'join'; roomId: string; role: 'deck'; deckRole: 'host' | 'audience'; hostKey?: string }
  | { type: 'student:ask'; text: string }
  | { type: 'student:vote'; pollId: string; optionId: string }
  | { type: 'student:hand'; raised: boolean }
  | { type: 'student:upvote'; questionId: string }
  | { type: 'student:react'; emoji: string }
  | { type: 'deck:state'; page: number; total?: number }

export type WsServerMessage =
  | { type: 'room:snapshot'; snapshot: RoomSnapshot }
  | { type: 'error'; message: string; code?: string }
  | { type: 'deck:command'; action: 'go'; page: number }
  | { type: 'narration:start'; id: string; source: NarrationSource; author: string }
  | { type: 'narration:delta'; id: string; delta: string }
  | { type: 'narration:end'; id: string; cancelled?: boolean }
  | { type: 'reaction'; id: string; emoji: string; name: string }

export interface ApiErrorBody {
  error: string
}
