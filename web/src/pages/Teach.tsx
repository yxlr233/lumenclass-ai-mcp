import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eraser,
  ExternalLink,
  Hand,
  Highlighter,
  List,
  LoaderCircle,
  Lock,
  MessageCircle,
  MousePointer2,
  Pencil,
  Plug,
  Presentation,
  Radio,
  Send,
  Settings2,
  Sparkles,
  Type,
  Users,
  Vote,
  X,
} from 'lucide-react'
import {
  ANNOTATION_COLORS,
  type AiMessage,
  type AiSettingsView,
  type AnnotationColor,
  type CourseInfo,
  type NormalizedPoint,
  type NormalizedRect,
  type PollDefinition,
  type PollView,
  type QuestionStatus,
  type QuestionView,
  type SlideDetail,
} from '../../../shared/types'
import { AnnotationLayer, type AnnotationDraft } from '../components/AnnotationLayer'
import { AiSettingsDialog } from '../components/AiSettingsDialog'
import { BrandMark } from '../components/Brand'
import { HostGate } from '../components/HostGate'
import { Markdown } from '../components/Markdown'
import { ApiError, errorMessage, hostFetch, hostJson } from '../lib/api'
import { clearHostKey, getHostKey, setHostKey } from '../lib/auth'
import { consumeSse } from '../lib/sse'
import { copyText, formatClock, initials, percent, relativeTime } from '../lib/format'
import { useClassroom } from '../lib/useClassroom'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
const COLOR_NAMES: Record<AnnotationColor, string> = {
  amber: '琥珀黄',
  coral: '珊瑚橙',
  mint: '薄荷绿',
  sky: '天空蓝',
  ink: '墨色',
}
const SUGGESTIONS = ['解释这一页', '把重点圈出来', '出随堂题', '总结全课']

type DrawMode = 'pointer' | 'pen' | 'highlight' | 'text'

interface HostCourseData {
  course: CourseInfo
  slides: SlideDetail[]
  polls: PollDefinition[]
}

interface ToolChip {
  id: number
  name: string
  title: string
  status: 'running' | 'done' | 'error'
  message?: string
}

interface AiStreamState {
  text: string
  tools: ToolChip[]
}

interface ToastState {
  id: number
  message: string
}

interface DrawState {
  pointerId: number
  kind: 'pen' | 'highlight'
  start: NormalizedPoint
  points: NormalizedPoint[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function rectFrom(a: NormalizedPoint, b: NormalizedPoint): NormalizedRect {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) }
}

function padPage(page: number): string {
  return String(page).padStart(2, '0')
}

export default function Teach() {
  const [hostKey, setKeyState] = useState(() => getHostKey())
  const lock = useCallback(() => {
    clearHostKey()
    setKeyState('')
  }, [])

  useEffect(() => {
    document.title = '讲师工作台 · LumenClass'
  }, [])

  if (!hostKey) {
    return (
      <HostGate
        eyebrow="TEACHING STUDIO"
        title="讲师工作台"
        subtitle="输入讲师密钥，开始一堂可以被 AI 接管的实时课。"
        onUnlocked={(key) => { setHostKey(key); setKeyState(key) }}
      />
    )
  }

  return (
    <TeachStudio
      hostKey={hostKey}
      onLock={lock}
    />
  )
}

function TeachStudio({ hostKey, onLock }: { hostKey: string; onLock: () => void }) {
  const location = useLocation()
  const roomId = useMemo(() => (new URLSearchParams(location.search).get('room') || 'lumen-101').toLowerCase(), [location.search])
  const [courseData, setCourseData] = useState<HostCourseData | null>(null)
  const [aiSettings, setAiSettings] = useState<AiSettingsView | null>(null)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [toast, setToast] = useState<ToastState | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  const classroom = useClassroom({ enabled: true, role: 'host', roomId, hostKey })
  const { snapshot, status, fatalError, notice, reactions, showNotice } = classroom

  const [rightTab, setRightTab] = useState<'ai' | 'interact'>('ai')
  const [outlineOpen, setOutlineOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [aiInput, setAiInput] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiStream, setAiStream] = useState<AiStreamState | null>(null)
  const [aiError, setAiError] = useState('')
  const [mode, setMode] = useState<DrawMode>('pointer')
  const [color, setColor] = useState<AnnotationColor>('amber')
  const [textDraft, setTextDraft] = useState('')
  const [draft, setDraft] = useState<AnnotationDraft | null>(null)

  const drawRef = useRef<DrawState | null>(null)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const chatScrollRef = useRef<HTMLDivElement>(null)
  const toolSeq = useRef(0)

  const notify = useCallback((message: string) => {
    setToast({ id: Date.now() + Math.random(), message })
    if (toastTimerRef.current)
      window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200)
  }, [])

  useEffect(() => () => {
    if (toastTimerRef.current)
      window.clearTimeout(toastTimerRef.current)
  }, [])

  useEffect(() => {
    let alive = true
    setLoadError('')
    Promise.all([
      hostFetch<HostCourseData>('/api/host/course', hostKey),
      hostFetch<AiSettingsView>('/api/host/ai/settings', hostKey),
    ])
      .then(([course, settings]) => {
        if (!alive)
          return
        setCourseData(course)
        setAiSettings(settings)
      })
      .catch((error) => {
        if (!alive)
          return
        if (error instanceof ApiError && error.status === 401) {
          onLock()
          return
        }
        setLoadError(errorMessage(error))
      })
    return () => { alive = false }
  }, [hostKey, loadAttempt, onLock])

  const handleApiError = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      onLock()
      return
    }
    notify(errorMessage(error))
  }, [notify, onLock])

  const control = useCallback(async (action: 'next' | 'prev' | 'go', page?: number) => {
    try {
      await hostJson('/api/host/control', hostKey, 'POST', { action, page })
    }
    catch (error) {
      handleApiError(error)
    }
  }, [handleApiError, hostKey])

  const messages = snapshot?.aiMessages ?? []
  const streamText = aiStream?.text ?? ''
  const streamToolCount = aiStream?.tools.length ?? 0

  useEffect(() => {
    const el = chatScrollRef.current
    if (el)
      el.scrollTop = el.scrollHeight
  }, [messages.length, streamText, streamToolCount])

  // Arrow keys control the class when focus is on the studio page (not typing or inside the iframe).
  useEffect(() => {
    if (settingsOpen || outlineOpen)
      return
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable))
        return
      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault()
        void control('next')
      }
      else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        void control('prev')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [control, settingsOpen, outlineOpen])

  const sendAi = useCallback(async (rawText?: string) => {
    const text = (rawText ?? aiInput).trim()
    if (!text || aiBusy)
      return
    setAiBusy(true)
    setAiError('')
    setAiInput('')
    setAiStream({ text: '', tools: [] })
    setRightTab('ai')
    try {
      const response = await fetch('/api/host/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-host-key': hostKey },
        body: JSON.stringify({ text }),
      })
      if (!response.ok) {
        let message = `AI 请求失败（${response.status}）`
        try {
          const data = await response.json() as { error?: string }
          message = data.error || message
        }
        catch {
          // Keep the status-based fallback.
        }
        throw new Error(message)
      }
      await consumeSse(response, {
        onEvent: (event, data) => {
          if (event === 'delta' && isRecord(data) && typeof data.text === 'string') {
            const piece = data.text
            setAiStream(prev => ({ text: (prev?.text ?? '') + piece, tools: prev?.tools ?? [] }))
          }
          else if (event === 'tool' && isRecord(data)) {
            const name = String(data.name ?? '')
            const title = String(data.title ?? name)
            const chipStatus = data.status === 'running' ? 'running' : data.status === 'error' ? 'error' : 'done'
            const message = typeof data.message === 'string' ? data.message : undefined
            setAiStream((prev) => {
              const base = prev ?? { text: '', tools: [] }
              if (chipStatus === 'running') {
                const chip: ToolChip = { id: ++toolSeq.current, name, title, status: 'running' }
                return { ...base, tools: [...base.tools, chip] }
              }
              const tools = [...base.tools]
              for (let i = tools.length - 1; i >= 0; i--) {
                if (tools[i].name === name && tools[i].status === 'running') {
                  tools[i] = { ...tools[i], status: chipStatus, message }
                  break
                }
              }
              return { ...base, tools }
            })
          }
          else if (event === 'error' && isRecord(data)) {
            setAiError(String(data.message ?? 'AI 助教暂时不可用'))
          }
        },
      })
    }
    catch (error) {
      setAiError(errorMessage(error))
    }
    finally {
      setAiBusy(false)
      setAiStream(null)
    }
  }, [aiBusy, aiInput, hostKey])

  const handleAiSubmit = (event: FormEvent) => {
    event.preventDefault()
    void sendAi()
  }

  const onAiSaved = (saved: AiSettingsView, message: string) => {
    setAiSettings(saved)
    notify(message)
  }

  const openPoll = async (pollId: string) => {
    try {
      await hostJson('/api/host/polls/open', hostKey, 'POST', { pollId })
    }
    catch (error) {
      handleApiError(error)
    }
  }

  const revealPoll = async () => {
    try {
      await hostJson('/api/host/polls/reveal', hostKey, 'POST', {})
    }
    catch (error) {
      handleApiError(error)
    }
  }

  const changeQuestionStatus = async (questionId: string, next: QuestionStatus) => {
    try {
      await hostJson(`/api/host/questions/${questionId}`, hostKey, 'PATCH', { status: next })
    }
    catch (error) {
      handleApiError(error)
    }
  }

  const copyInvite = async () => {
    const url = `${window.location.origin}/live?room=${encodeURIComponent(roomId)}`
    if (await copyText(url))
      notify('学员邀请链接已复制')
    else
      notify('复制失败，请手动复制地址栏中的链接')
  }

  const addAnnotation = async (payload: Record<string, unknown>): Promise<boolean> => {
    try {
      await hostJson('/api/host/annotations', hostKey, 'POST', payload)
      return true
    }
    catch (error) {
      handleApiError(error)
      return false
    }
  }

  const clearPageAnnotations = async () => {
    if (!snapshot)
      return
    try {
      await hostJson('/api/host/annotations/clear', hostKey, 'POST', { page: snapshot.page })
    }
    catch (error) {
      handleApiError(error)
    }
  }

  const chooseMode = (nextMode: DrawMode) => {
    setMode(nextMode)
    setDraft(null)
    drawRef.current = null
    if (nextMode === 'pen')
      setColor('coral')
    else if (nextMode === 'highlight')
      setColor('amber')
    else if (nextMode === 'text')
      setColor('ink')
  }

  const normalizePoint = (event: ReactPointerEvent<HTMLDivElement>): NormalizedPoint => {
    const rect = surfaceRef.current?.getBoundingClientRect()
    if (!rect)
      return { x: 0, y: 0 }
    return {
      x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
    }
  }

  const onDrawPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (mode === 'pointer' || !snapshot)
      return
    event.preventDefault()
    const point = normalizePoint(event)
    if (mode === 'text') {
      const text = textDraft.trim()
      if (!text) {
        notify('请先在工具栏输入便签文字，再点击幻灯片放置')
        return
      }
      void addAnnotation({ kind: 'text', page: snapshot.page, x: point.x, y: point.y, text, color }).then((ok) => {
        if (ok) {
          setTextDraft('')
          chooseMode('pointer')
        }
      })
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    drawRef.current = { pointerId: event.pointerId, kind: mode, start: point, points: [point] }
    if (mode === 'pen')
      setDraft({ kind: 'pen', color, points: [point] })
    else
      setDraft({ kind: 'highlight', color, rect: { x: point.x, y: point.y, w: 0, h: 0 } })
  }

  const onDrawPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drawRef.current
    if (!state || state.pointerId !== event.pointerId)
      return
    const point = normalizePoint(event)
    if (state.kind === 'pen') {
      const last = state.points[state.points.length - 1]
      if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.0025)
        return
      if (state.points.length >= 500)
        return
      state.points.push(point)
      setDraft({ kind: 'pen', color, points: [...state.points] })
    }
    else {
      setDraft({ kind: 'highlight', color, rect: rectFrom(state.start, point) })
    }
  }

  const onDrawPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drawRef.current
    if (!state || !snapshot)
      return
    drawRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId)
    const page = snapshot.page
    if (state.kind === 'pen') {
      setDraft(null)
      if (state.points.length >= 2)
        void addAnnotation({ kind: 'pen', page, points: state.points, color })
      return
    }
    const rect = rectFrom(state.start, normalizePoint(event))
    setDraft(null)
    if (rect.w < 0.02 || rect.h < 0.02) {
      notify('按住鼠标拖动，圈出想强调的区域')
      return
    }
    void addAnnotation({ kind: 'highlight', page, rect, color })
    setMode('pointer')
  }

  const onDrawPointerCancel = () => {
    drawRef.current = null
    setDraft(null)
  }

  if (loadError) {
    return (
      <div className="studio-state">
        <div className="studio-state__card">
          <div className="studio-state__icon"><AlertCircle size={24} /></div>
          <h1>无法载入课堂数据</h1>
          <p>{loadError}</p>
          <div className="studio-state__actions">
            <button type="button" className="btn btn--ink" onClick={() => setLoadAttempt(v => v + 1)}>重试</button>
            <button type="button" className="btn btn--ghost" onClick={onLock}>重新输入密钥</button>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'error' && fatalError) {
    return (
      <div className="studio-state">
        <div className="studio-state__card">
          <div className="studio-state__icon"><Lock size={24} /></div>
          <h1>实时连接被拒绝</h1>
          <p>{fatalError}。如果服务刚刚更换过密钥，请重新解锁工作台。</p>
          <div className="studio-state__actions">
            <button type="button" className="btn btn--ink" onClick={onLock}>重新输入密钥</button>
            <Link to="/" className="btn btn--ghost">返回首页</Link>
          </div>
        </div>
      </div>
    )
  }

  if (!snapshot || !courseData || !aiSettings) {
    return (
      <div className="studio-state studio-state--loading">
        <BrandMark size={46} />
        <LoaderCircle size={26} className="spin" />
        <h1>正在连接讲师工作台</h1>
        <p>{status === 'reconnecting' ? '实时服务正在重连，请稍候…' : '正在同步课堂、课件与 AI 助教…'}</p>
      </div>
    )
  }

  const currentSlide = courseData.slides.find(s => s.index === snapshot.page) ?? courseData.slides[0]
  const pageAnnotations = snapshot.annotations.filter(a => a.page === snapshot.page)
  const hasHighlight = pageAnnotations.some(a => a.kind === 'highlight')
  const hostConnected = status === 'connected'
  const hasKey = aiSettings.hasKey
  const sortedQuestions = [...snapshot.questions].sort((a, b) => {
    if (a.status !== b.status)
      return a.status === 'pending' ? -1 : 1
    if (b.upvotes !== a.upvotes)
      return b.upvotes - a.upvotes
    return a.createdAt.localeCompare(b.createdAt)
  })
  const people = [...snapshot.participants].sort((a, b) => {
    if (a.online !== b.online)
      return a.online ? -1 : 1
    if (a.handRaised !== b.handRaised)
      return a.handRaised ? -1 : 1
    return a.joinedAt.localeCompare(b.joinedAt)
  })
  const deckSrc = `/deck/?room=${encodeURIComponent(roomId)}&deckRole=host&key=${encodeURIComponent(hostKey)}`
  const visibleToast = toast?.message ?? notice?.message ?? ''
  const inviteUrl = `${window.location.origin}/live?room=${encodeURIComponent(roomId)}`

  return (
    <div className="studio">
      <aside className="studio-rail">
        <Link to="/" className="studio-rail__brand" title="返回课堂首页"><BrandMark size={38} /></Link>
        <nav className="studio-rail__nav" aria-label="工作台导航">
          <button type="button" className="rail-btn is-active" title="课堂">
            <Presentation size={20} /><span>课堂</span>
          </button>
          <button type="button" className="rail-btn" title="课程目录" onClick={() => setOutlineOpen(true)}>
            <List size={20} /><span>目录</span>
          </button>
          <button type="button" className="rail-btn" title="课堂互动" onClick={() => setRightTab('interact')}>
            <MessageCircle size={20} /><span>互动</span>
            {snapshot.pendingQuestionCount > 0 && <i className="rail-btn__badge">{snapshot.pendingQuestionCount}</i>}
          </button>
          <Link to="/integrations" className="rail-btn" title="MCP 集成">
            <Plug size={20} /><span>集成</span>
          </Link>
        </nav>
        <div className="studio-rail__bottom">
          <div className={`rail-engine ${hasKey ? 'is-model' : ''}`} title={hasKey ? `${aiSettings.providerName} · ${aiSettings.model}` : '本地导学模式'}>
            <span />
            <small>{hasKey ? '模型' : '导学'}</small>
          </div>
          <button type="button" className="rail-btn" title="锁定工作台" onClick={onLock}>
            <Lock size={19} /><span>锁定</span>
          </button>
        </div>
      </aside>

      <div className="studio-body">
        <header className="studio-topbar">
          <div className="studio-topbar__title">
            <span className={`studio-live ${hostConnected ? 'is-live' : ''}`}>
              <i />{hostConnected ? (snapshot.hostOnline ? '正在直播' : '连接中') : status === 'reconnecting' ? '重连中' : '连接中'}
            </span>
            <span className="studio-topbar__sep" />
            <div className="studio-topbar__course">
              <strong>{courseData.course.title}</strong>
              <span>{courseData.course.subtitle}</span>
            </div>
          </div>
          <div className="studio-topbar__right">
            <span className="studio-stat" title="在线学员"><Users size={15} /> {snapshot.onlineCount}</span>
            {snapshot.handCount > 0 && <span className="studio-stat studio-stat--hand" title="举手的学员"><Hand size={15} /> {snapshot.handCount}</span>}
            <span className="studio-roomcode" title="课堂码">{roomId.toUpperCase()}</span>
            <button type="button" className="btn btn--ghost btn--sm studio-topbar__invite" onClick={() => { void copyInvite() }}>
              <Copy size={15} /> 复制邀请链接
            </button>
            <a href={inviteUrl} target="_blank" rel="noreferrer" className="btn btn--ink btn--sm">
              <ExternalLink size={15} /> 学员视角
            </a>
          </div>
        </header>

        <div className="studio-grid">
          <main className="studio-main">
            <section className="stage-card">
              <div className="stage-card__head">
                <div className="stage-card__title">
                  <span className="stage-card__kicker">{currentSlide.section}</span>
                  <h1>{currentSlide.title}</h1>
                </div>
                <div className="stage-nav">
                  <button type="button" className="stage-nav__btn" onClick={() => { void control('prev') }} disabled={snapshot.page <= 1} aria-label="上一页">
                    <ChevronLeft size={20} />
                  </button>
                  <div className="stage-nav__page">
                    <strong>{padPage(snapshot.page)}</strong>
                    <span>/ {padPage(snapshot.totalSlides)}</span>
                  </div>
                  <button type="button" className="stage-nav__btn" onClick={() => { void control('next') }} disabled={snapshot.page >= snapshot.totalSlides} aria-label="下一页">
                    <ChevronRight size={20} />
                  </button>
                </div>
              </div>

              <div className="host-stage">
                <iframe
                  title="Slidev 实时课件（讲师端）"
                  src={deckSrc}
                  allow="fullscreen"
                  loading="eager"
                />
                <AnnotationLayer annotations={snapshot.annotations} page={snapshot.page} draft={draft} />
                <div
                  ref={surfaceRef}
                  className={`draw-surface ${mode === 'pointer' ? 'is-passive' : 'is-drawing'}`}
                  onPointerDown={onDrawPointerDown}
                  onPointerMove={onDrawPointerMove}
                  onPointerUp={onDrawPointerUp}
                  onPointerCancel={onDrawPointerCancel}
                >
                  {mode === 'pen' && <div className="draw-hint">按住鼠标，在幻灯片上书写 · 松开完成一笔</div>}
                  {mode === 'highlight' && <div className="draw-hint">按住并拖动，圈出要强调的区域</div>}
                  {mode === 'text' && <div className="draw-hint">点击幻灯片，放置你的文字便签</div>}
                </div>
                <div className="reaction-layer" aria-hidden="true">
                  {reactions.map((reaction, index) => (
                    <span
                      key={reaction.id}
                      className="reaction-float"
                      style={{ '--rx': `${16 + ((index * 37) % 62)}%`, '--rd': `${(index % 4) * 0.08}s` } as CSSProperties}
                    >
                      <b>{reaction.emoji}</b>
                      <small>{reaction.name}</small>
                    </span>
                  ))}
                </div>
              </div>

              <div className="annotation-bar">
                <div className="annotation-bar__tools" role="group" aria-label="标注工具">
                  <button type="button" className={`tool-btn ${mode === 'pointer' ? 'is-active' : ''}`} onClick={() => chooseMode('pointer')} title="指针：保留 Slidev 键盘翻页">
                    <MousePointer2 size={16} /><span>指针</span>
                  </button>
                  <button type="button" className={`tool-btn ${mode === 'pen' ? 'is-active' : ''}`} onClick={() => chooseMode('pen')} title="画笔：手写或画下划线">
                    <Pencil size={16} /><span>画笔</span>
                  </button>
                  <button type="button" className={`tool-btn ${mode === 'highlight' ? 'is-active' : ''}`} onClick={() => chooseMode('highlight')} title="高亮：拖拽圈出重点区域">
                    <Highlighter size={16} /><span>高亮</span>
                  </button>
                  <button type="button" className={`tool-btn ${mode === 'text' ? 'is-active' : ''}`} onClick={() => chooseMode('text')} title="便签：在幻灯片上贴一段文字">
                    <Type size={16} /><span>便签</span>
                  </button>
                </div>
                {mode !== 'pointer' && (
                  <div className="annotation-bar__palette" role="group" aria-label="标注颜色">
                    {(Object.keys(ANNOTATION_COLORS) as AnnotationColor[]).map(c => (
                      <button
                        key={c}
                        type="button"
                        className={`color-dot ${color === c ? 'is-active' : ''}`}
                        style={{ '--swatch': ANNOTATION_COLORS[c] } as CSSProperties}
                        onClick={() => setColor(c)}
                        title={COLOR_NAMES[c]}
                        aria-label={COLOR_NAMES[c]}
                      />
                    ))}
                  </div>
                )}
                {mode === 'text' && (
                  <div className="annotation-text-entry">
                    <Type size={15} />
                    <input
                      autoFocus
                      value={textDraft}
                      onChange={event => setTextDraft(event.target.value)}
                      maxLength={90}
                      placeholder="输入便签文字，再点击幻灯片放置"
                    />
                  </div>
                )}
                <div className="annotation-bar__spacer" />
                <button type="button" className="tool-btn tool-btn--danger" onClick={() => { void clearPageAnnotations() }} disabled={pageAnnotations.length === 0} title="清除本页全部标注">
                  <Eraser size={16} /><span>清除本页</span>{pageAnnotations.length > 0 && <em>{pageAnnotations.length}</em>}
                </button>
              </div>
            </section>

            <div className="studio-notes">
              <section className="notes-card">
                <div className="notes-card__head">
                  <span className="notes-card__icon"><BookOpen size={16} /></span>
                  <h3>本页要点</h3>
                  <span className="notes-card__tag">课堂目标</span>
                </div>
                <ul className="keypoints">
                  {currentSlide.keyPoints.map(point => (
                    <li key={point}><span><Check size={12} /></span>{point}</li>
                  ))}
                </ul>
              </section>
              <section className="notes-card notes-card--speaker">
                <div className="notes-card__head">
                  <span className="notes-card__icon notes-card__icon--coral"><MessageCircle size={15} /></span>
                  <h3>讲师备注</h3>
                  <span className="notes-card__tag notes-card__tag--soft">仅讲师可见</span>
                </div>
                <div className="speaker-notes">
                  {currentSlide.notes ? <Markdown>{currentSlide.notes}</Markdown> : <p>这一页还没有讲师备注。</p>}
                </div>
              </section>
            </div>
          </main>

          <aside className="studio-side">
            <div className="side-tabs" role="tablist" aria-label="助教与互动">
              <button type="button" role="tab" aria-selected={rightTab === 'ai'} className={rightTab === 'ai' ? 'is-active' : ''} onClick={() => setRightTab('ai')}>
                <Sparkles size={17} /> AI 助教
                {aiBusy && <span className="side-tabs__busy"><i /><i /><i /></span>}
              </button>
              <button type="button" role="tab" aria-selected={rightTab === 'interact'} className={rightTab === 'interact' ? 'is-active' : ''} onClick={() => setRightTab('interact')}>
                <MessageCircle size={17} /> 课堂互动
                {snapshot.pendingQuestionCount > 0 && <span className="side-tabs__badge">{snapshot.pendingQuestionCount}</span>}
                {snapshot.poll && <span className={`side-tabs__poll ${snapshot.poll.status === 'open' ? 'is-live' : ''}`} title="投票进行中" />}
              </button>
            </div>

            {rightTab === 'ai' && (
              <div className="ai-panel">
                <div className="ai-engine">
                  <div className="ai-engine__left">
                    <span className={`ai-engine__dot ${hasKey ? 'is-model' : ''}`} />
                    <div>
                      <strong>{hasKey ? aiSettings.providerName : '本地导学模式'}</strong>
                      <small>{hasKey ? aiSettings.model : '无需密钥 · 离线也能上课'}</small>
                    </div>
                  </div>
                  <button type="button" className="icon-btn icon-btn--dark" title="配置 AI 引擎" onClick={() => setSettingsOpen(true)}>
                    <Settings2 size={17} />
                  </button>
                </div>

                {snapshot.pendingQuestionCount > 0 && (
                  <button type="button" className="ai-questions-hint" onClick={() => setRightTab('interact')}>
                    <MessageCircle size={14} /> 有 {snapshot.pendingQuestionCount} 个学员问题等待回答
                    <span>去看看 →</span>
                  </button>
                )}

                <div className="ai-chat" ref={chatScrollRef}>
                  {messages.length === 0 && !aiBusy && (
                    <div className="ai-welcome">
                      <div className="ai-welcome__orb"><Sparkles size={25} /></div>
                      <h3>这一页，想怎么讲？</h3>
                      <p>我是你的 AI 授课助教。我会一边讲解，一边帮你翻页、圈重点、发起投票，并把讲解实时同步到每位学员的屏幕上。</p>
                      <div className="ai-welcome__tips">
                        <span><strong>说得具体一点</strong>“用生活的例子解释注意力”</span>
                        <span><strong>让我动手</strong>“翻到第 8 页，圈出 MCP 的重点”</span>
                        <span><strong>接住学员的问题</strong>“请回答学员的最新问题”</span>
                      </div>
                    </div>
                  )}
                  {messages.map(message => (
                    <ChatMessage key={message.id} message={message} />
                  ))}
                  {aiBusy && aiStream && (
                    <div className="chat-msg chat-msg--assistant is-streaming">
                      <div className="chat-msg__avatar"><Sparkles size={15} /></div>
                      <div className="chat-msg__bubble">
                        {aiStream.tools.length > 0 && (
                          <div className="tool-trace">
                            {aiStream.tools.map(tool => (
                              <span key={tool.id} className={`tool-chip is-${tool.status}`} title={tool.message}>
                                {tool.status === 'running' ? <LoaderCircle size={12} className="spin" /> : tool.status === 'done' ? <Check size={12} /> : <X size={12} />}
                                {tool.title}
                              </span>
                            ))}
                          </div>
                        )}
                        {aiStream.text
                          ? <><Markdown>{aiStream.text}</Markdown><span className="typing-caret" aria-hidden="true" /></>
                          : <div className="chat-thinking" aria-label="AI 正在思考"><i /><i /><i /><span>正在组织讲解…</span></div>}
                      </div>
                    </div>
                  )}
                  {aiError && (
                    <div className="ai-error" role="alert">
                      <AlertCircle size={16} />
                      <span>{aiError}</span>
                      <button type="button" onClick={() => setAiError('')} aria-label="关闭错误提示"><X size={14} /></button>
                    </div>
                  )}
                </div>

                <div className="ai-suggest">
                  {SUGGESTIONS.map(suggestion => (
                    <button key={suggestion} type="button" disabled={aiBusy} onClick={() => { void sendAi(suggestion) }}>
                      {suggestion}
                    </button>
                  ))}
                </div>

                <form className="ai-composer" onSubmit={handleAiSubmit}>
                  <textarea
                    rows={2}
                    value={aiInput}
                    onChange={event => setAiInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault()
                        if (!aiBusy)
                          void sendAi()
                      }
                    }}
                    maxLength={1500}
                    placeholder={aiBusy ? 'AI 助教正在讲解，请稍候…' : '让 AI 助教解释、翻页、圈重点或出题…'}
                    disabled={aiBusy}
                    aria-label="给 AI 助教发消息"
                  />
                  <div className="ai-composer__foot">
                    <span><Radio size={13} /> 讲解会同步到学员端 · Enter 发送</span>
                    <button type="submit" className="ai-send" disabled={aiBusy || !aiInput.trim()} aria-label="发送">
                      {aiBusy ? <LoaderCircle size={17} className="spin" /> : <Send size={17} />}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {rightTab === 'interact' && (
              <div className="interact-panel">
                <div className="interact-scroll">
                  <section className="side-section">
                    <div className="side-section__head">
                      <h3><Vote size={16} /> 随堂投票</h3>
                      {snapshot.poll && <span className={`side-section__state ${snapshot.poll.status === 'revealed' ? 'is-done' : 'is-live'}`}>{snapshot.poll.status === 'revealed' ? '已公布' : '进行中'}</span>}
                    </div>
                    {snapshot.poll ? (
                      <HostPoll
                        poll={snapshot.poll}
                        onReveal={() => { void revealPoll() }}
                        onRestart={() => { void openPoll(snapshot.poll!.id) }}
                      />
                    ) : (
                      <p className="side-hint">还没有进行中的投票。选一道备好的题，向学员发起；直播画面会自动翻到对应页。</p>
                    )}
                    <div className="poll-prep">
                      {courseData.polls.map(poll => {
                        const active = snapshot.poll?.id === poll.id
                        return (
                          <div key={poll.id} className={`poll-prep__item ${active ? 'is-active' : ''}`}>
                            <div className="poll-prep__body">
                              <span>第 {poll.slide} 页 · {poll.options.length} 个选项</span>
                              <strong>{poll.question}</strong>
                            </div>
                            <button type="button" className="btn btn--sm btn--outline" onClick={() => { void openPoll(poll.id) }}>
                              {active ? '重新发起' : '发起'}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </section>

                  <section className="side-section">
                    <div className="side-section__head">
                      <h3><MessageCircle size={16} /> 学员提问</h3>
                      <span className="side-section__count">{snapshot.pendingQuestionCount} 个待回答</span>
                    </div>
                    {sortedQuestions.length === 0 ? (
                      <div className="side-empty">
                        <div><MessageCircle size={19} /></div>
                        <strong>还没有学员提问</strong>
                        <span>把邀请链接发给学员，他们的问题会出现在这里。</span>
                      </div>
                    ) : (
                      <div className="host-questions">
                        {sortedQuestions.map(question => (
                          <article key={question.id} className={`host-question ${question.status === 'answered' ? 'is-answered' : ''}`}>
                            <div className="host-question__head">
                              <span className={`avatar avatar--sm avatar--tone${question.author.length % 4}`}>{initials(question.author)}</span>
                              <strong>{question.author}</strong>
                              <span>{relativeTime(question.createdAt)}</span>
                              {question.upvotes > 0 && <em>▲ {question.upvotes}</em>}
                              {question.status === 'answered' && <i>已解答</i>}
                            </div>
                            <p>{question.text}</p>
                            <div className="host-question__actions">
                              {question.status === 'pending' && (
                                <button
                                  type="button"
                                  className="mini-btn mini-btn--accent"
                                  disabled={aiBusy}
                                  onClick={() => { setRightTab('ai'); void sendAi('请回答学员的最新问题') }}
                                >
                                  <Sparkles size={13} /> 让 AI 回答
                                </button>
                              )}
                              <button
                                type="button"
                                className="mini-btn"
                                onClick={() => { void changeQuestionStatus(question.id, question.status === 'pending' ? 'answered' : 'pending') }}
                              >
                                {question.status === 'pending' ? <><Check size={13} /> 标记已答</> : <>重新打开</>}
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="side-section">
                    <div className="side-section__head">
                      <h3><Users size={16} /> 在线学员</h3>
                      <span className="side-section__count">{snapshot.onlineCount} 人在线{snapshot.handCount > 0 ? ` · ${snapshot.handCount} 人举手` : ''}</span>
                    </div>
                    {people.length === 0 ? (
                      <div className="side-empty">
                        <div><Users size={19} /></div>
                        <strong>教室里还没有学员</strong>
                        <span>复制邀请链接，邀请大家加入这堂课。</span>
                      </div>
                    ) : (
                      <div className="host-people">
                        {people.map(person => (
                          <div key={person.id} className={`host-person ${person.online ? '' : 'is-offline'} ${person.handRaised ? 'is-raised' : ''}`}>
                            <span className={`avatar avatar--sm avatar--tone${person.name.length % 4}`}>{initials(person.name)}</span>
                            <strong>{person.name}</strong>
                            {person.handRaised && <span className="host-person__hand"><Hand size={13} /> 举手</span>}
                            <i>{person.online ? '在线' : '离开'}</i>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>

      {outlineOpen && (
        <div className="outline-layer" role="dialog" aria-modal="true" aria-label="课程目录">
          <div className="outline-layer__scrim" onClick={() => setOutlineOpen(false)} />
          <aside className="outline-drawer">
            <div className="outline-drawer__head">
              <div>
                <div className="eyebrow">COURSE OUTLINE</div>
                <h2>课程目录</h2>
                <p>{courseData.course.title} · 共 {courseData.course.totalSlides} 页 · {courseData.course.totalMinutes} 分钟</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setOutlineOpen(false)} aria-label="关闭目录"><X size={19} /></button>
            </div>
            <div className="outline-drawer__body">
              {[...new Set(courseData.slides.map(s => s.chapter))].map((chapter) => {
                const chapterSlides = courseData.slides.filter(s => s.chapter === chapter)
                return (
                  <div key={chapter} className="outline-chapter">
                    <h3><span>{chapter}</span><em>{chapterSlides.length} 页</em></h3>
                    {chapterSlides.map(slide => (
                      <button
                        key={slide.index}
                        type="button"
                        className={`outline-slide ${slide.index === snapshot.page ? 'is-current' : ''}`}
                        onClick={() => { void control('go', slide.index); setOutlineOpen(false) }}
                      >
                        <span className="outline-slide__num">{padPage(slide.index)}</span>
                        <span className="outline-slide__main">
                          <strong>{slide.title}</strong>
                          <small>{slide.summary}</small>
                        </span>
                        <span className="outline-slide__meta">
                          {slide.hasPoll && <i title="配套随堂投票"><Vote size={13} /></i>}
                          <em>{slide.durationMinutes}′</em>
                        </span>
                        {slide.index === snapshot.page && <span className="outline-slide__now">当前</span>}
                      </button>
                    ))}
                  </div>
                )
              })}
            </div>
            <div className="outline-drawer__foot"><Radio size={14} /> 点击任意一页，讲师端、学员端与所有预览会同步切换。</div>
          </aside>
        </div>
      )}

      <AiSettingsDialog
        open={settingsOpen}
        settings={aiSettings}
        hostKey={hostKey}
        onClose={() => setSettingsOpen(false)}
        onSaved={onAiSaved}
      />

      {visibleToast && <div className="studio-toast" role="status">{visibleToast}</div>}
    </div>
  )
}

function ChatMessage({ message }: { message: AiMessage }) {
  if (message.role === 'user') {
    return (
      <div className="chat-msg chat-msg--user">
        <div className="chat-msg__bubble">
          <p>{message.content}</p>
          <time>{formatClock(message.createdAt)}</time>
        </div>
      </div>
    )
  }
  return (
    <div className={`chat-msg chat-msg--assistant ${message.error ? 'is-error' : ''}`}>
      <div className="chat-msg__avatar"><Sparkles size={15} /></div>
      <div className="chat-msg__bubble">
        <Markdown>{message.content}</Markdown>
        <div className="chat-msg__meta">
          <span>{message.mode === 'demo' ? '本地导学' : 'AI 助教'} · {formatClock(message.createdAt)}</span>
          {message.toolsUsed && message.toolsUsed.length > 0 && <em>已操作课堂 · {message.toolsUsed.length} 个工具</em>}
        </div>
      </div>
    </div>
  )
}

function HostPoll({ poll, onReveal, onRestart }: { poll: PollView; onReveal: () => void; onRestart: () => void }) {
  const counts = poll.counts ?? {}
  return (
    <div className="host-poll">
      <h4>{poll.question}</h4>
      <p className="host-poll__meta">{poll.status === 'revealed' ? '结果已公布给所有学员' : '等待学员在各自的屏幕上作答'} · 共 {poll.totalVotes} 票</p>
      <div className="host-poll__options">
        {poll.options.map((option, index) => {
          const count = counts[option.id] ?? 0
          const pct = percent(count, poll.totalVotes)
          const correct = poll.correctOption === option.id
          return (
            <div key={option.id} className={`host-option ${correct ? 'is-correct' : ''}`}>
              <div className="host-option__row">
                <span className="host-option__letter">{LETTERS[index] ?? index + 1}</span>
                <span className="host-option__label">{option.label}</span>
                {correct && <CheckCircle2 size={15} className="host-option__check" />}
                <strong>{pct}%</strong>
                <em>{count} 票</em>
              </div>
              <div className="host-option__bar"><i style={{ width: `${pct}%` }} /></div>
            </div>
          )
        })}
      </div>
      {poll.status === 'open' ? (
        <div className="host-poll__actions">
          <button type="button" className="mini-btn mini-btn--accent" onClick={onReveal}><Check size={13} /> 公布答案与票数</button>
          <button type="button" className="mini-btn" onClick={onRestart}>重置票数</button>
        </div>
      ) : (
        <div className="host-poll__result">
          <p>{poll.explanation}</p>
          <button type="button" className="mini-btn" onClick={onRestart}>再发起一次</button>
        </div>
      )}
    </div>
  )
}

function _QuestionTypeCheck(_question: QuestionView) {
  return null
}
