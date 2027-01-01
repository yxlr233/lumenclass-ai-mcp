import { existsSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import path from 'node:path'
import express, { type ErrorRequestHandler, type NextFunction, type Request, type Response } from 'express'
import type { IntegrationInfo, QuestionStatus } from '../../shared/types'
import { AiOrchestrator, type SseEvent } from './ai'
import { AiLectureService, type LectureEvent } from './ai-lecture'
import { AiSettingsStore, type AiSettingsUpdate } from './ai-settings'
import { ClassroomService } from './classroom'
import { secretsMatch, type AppConfig } from './config'
import { CourseRepository } from './course'
import { POLLS } from './course-data'
import { AppError } from './errors'
import { ClassroomHub } from './hub'
import { createAgentMcpPostHandler, createMcpMethodNotAllowedHandler, createMcpPostHandler } from './mcp-http'
import { McpRegistry } from './mcp-registry'
import { getTeachingToolInfos, type TeachingContext } from './tools'

export interface LumenRuntime {
  config: AppConfig
  app: express.Express
  server: Server
  service: ClassroomService
  hub: ClassroomHub
  course: CourseRepository
  registry: McpRegistry
  settingsStore: AiSettingsStore
  orchestrator: AiOrchestrator
  aiLectures: AiLectureService
  close: () => Promise<void>
}

function requireHost(config: AppConfig) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.get('x-host-key')
    if (!secretsMatch(key, config.hostKey)) {
      res.status(401).json({ error: '讲师密钥不正确或缺失' })
      return
    }
    next()
  }
}

function writeSse(res: Response, event: SseEvent): void {
  if (res.writableEnded || res.destroyed)
    return
  try {
    res.write(`event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`)
  }
  catch {
    // The teacher closed the page; generation still finishes for students.
  }
}

function noStore(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'no-store')
  next()
}

export function createLumenRuntime(config: AppConfig): LumenRuntime {
  const course = new CourseRepository(config.rootDir)
  const service = new ClassroomService({ roomId: config.roomId, dataDir: config.dataDir, persist: true })
  const registry = new McpRegistry()
  const settingsStore = new AiSettingsStore(config)
  const aiLectures = new AiLectureService(config, settingsStore)
  const app = express()
  app.disable('x-powered-by')
  const server = createServer(app)
  const hub = new ClassroomHub(server, service, config, course)
  const orchestrator = new AiOrchestrator(service, hub, registry, settingsStore, course, config)
  const toolContext: TeachingContext = {
    service,
    course,
    getPresence: () => hub.getPresence(),
    buildHostSnapshot: () => hub.buildHostSnapshot(),
    aiLectures,
    publicUrl: config.publicUrl,
    roomId: config.roomId,
  }

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    if (req.path.startsWith('/api/') || req.path === '/mcp')
      res.setHeader('Cache-Control', 'no-store')
    next()
  })
  app.use(express.json({ limit: '2mb' }))

  // ── Public ─────────────────────────────────────────────────────────────

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, name: 'lumen-class', time: new Date().toISOString(), mcpTools: getTeachingToolInfos().length })
  })

  app.get('/api/public/overview', (_req, res) => {
    res.json(hub.getOverview())
  })

  // ── AI-only classroom: generate slides and teach automatically ──────────

  app.get('/api/ai/lectures', (_req, res) => {
    res.json({ lectures: aiLectures.list() })
  })

  app.post('/api/ai/lectures', async (req, res) => {
    const body = req.body as { topic?: unknown; audience?: unknown; level?: unknown }
    if (typeof body.topic !== 'string' || !body.topic.trim())
      throw new AppError('请先输入想学的主题')
    const topic = body.topic.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()
    if (topic.length < 2 || topic.length > 40)
      throw new AppError('主题请控制在 2–40 个字之间')
    const audience = typeof body.audience === 'string' && body.audience.trim() ? body.audience.trim().slice(0, 40) : '对这个世界保持好奇的学习者'
    const level = typeof body.level === 'string' && body.level.trim() ? body.level.trim().slice(0, 30) : '零基础入门'
    const lecture = await aiLectures.create({ topic, audience, level })
    res.status(201).json({ ok: true, lecture })
  })

  // Agent handoff: a single tool/HTTP call is enough to create the deck and
  // start AI teaching. Accept both `topic` and natural-agent `prompt` so a
  // DeepSeek agent can forward its user's sentence without reshaping it.
  app.get('/api/agent/capabilities', (_req, res) => {
    res.json({
      name: 'LumenClass Agent Launch',
      action: 'POST /api/agent/teach',
      input: { topic: 'string (2–80 chars)', prompt: 'string alias for topic', audience: 'optional string', level: 'optional string' },
      result: 'MCP agent reads the current Slidev course and teaches it through classroom tools',
      mcp: { endpoint: `${config.publicUrl}/mcp/agent`, tool: 'agent_open_course', authorization: 'Bearer MCP_TOKEN' },
      voice: { enabled: Boolean(config.aiDefaults.apiKey && config.aiDefaults.ttsEnabled), endpoint: '/api/ai/lectures/:id/audio/:page' },
    })
  })

  app.post('/api/agent/teach', async (req, res) => {
    const body = req.body as { topic?: unknown; prompt?: unknown; audience?: unknown; level?: unknown }
    const raw = typeof body.topic === 'string' ? body.topic : typeof body.prompt === 'string' ? body.prompt : ''
    const topic = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()
    if (topic.length < 2 || topic.length > 80)
      throw new AppError('请在 topic 或 prompt 中提供 2–80 个字的开讲主题')
    const audience = typeof body.audience === 'string' && body.audience.trim() ? body.audience.trim().slice(0, 40) : '对这个世界保持好奇的学习者'
    const level = typeof body.level === 'string' && body.level.trim() ? body.level.trim().slice(0, 30) : '零基础入门'
    const lecture = await aiLectures.create({ topic: topic.slice(0, 40), audience, level })
    res.status(201).json({
      ok: true,
      message: '课件已生成，AI 已自动开讲。',
      url: `${config.publicUrl}/lecture/${encodeURIComponent(lecture.id)}`,
      events: `${config.publicUrl}/api/ai/lectures/${encodeURIComponent(lecture.id)}/events`,
      lecture,
    })
  })

  app.get('/api/ai/lectures/:id', (req, res) => {
    res.json({ lecture: aiLectures.get(req.params.id) })
  })

  app.post('/api/ai/lectures/:id/play', (req, res) => {
    res.json({ ok: true, lecture: aiLectures.play(req.params.id) })
  })

  app.get('/api/ai/lectures/:id/audio/:page', async (req, res) => {
    const page = Number.parseInt(req.params.page, 10)
    const audio = await aiLectures.synthesize(req.params.id, page)
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.type('audio/wav').send(audio)
  })

  app.get('/api/ai/lectures/:id/events', (req, res) => {
    const lecture = aiLectures.get(req.params.id)
    res.status(200)
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no')
    res.flushHeaders()
    const send = (payload: LectureEvent) => {
      if (!res.writableEnded && !res.destroyed)
        res.write(`data: ${JSON.stringify(payload)}\n\n`)
    }
    send({ type: 'state', state: lecture })
    const unsubscribe = aiLectures.subscribe(req.params.id, send)
    const ping = setInterval(() => {
      if (!res.writableEnded && !res.destroyed)
        res.write(': ping\n\n')
    }, 15_000)
    req.on('close', () => {
      clearInterval(ping)
      unsubscribe()
    })
  })

  // ── MCP Streamable HTTP (stateless, JSON responses) ────────────────────

  const mcpPost = createMcpPostHandler(toolContext, registry, config)
  const agentMcpPost = createAgentMcpPostHandler(toolContext, registry, config)
  const mcpMethodNotAllowed = createMcpMethodNotAllowedHandler(config)
  app.post('/mcp', noStore, (req, res) => { void mcpPost(req, res) })
  app.post('/mcp/agent', noStore, (req, res) => { void agentMcpPost(req, res) })
  app.get('/mcp', noStore, mcpMethodNotAllowed)
  app.delete('/mcp', noStore, mcpMethodNotAllowed)

  // ── Teacher studio API ─────────────────────────────────────────────────

  const host = express.Router()
  host.use(requireHost(config))

  host.get('/snapshot', (_req, res) => {
    res.json(hub.buildHostSnapshot())
  })

  host.get('/course', (_req, res) => {
    res.json({
      course: course.getInfo(),
      slides: course.getSlides(),
      polls: POLLS,
    })
  })

  host.post('/control', (req, res) => {
    const body = req.body as { action?: string; page?: number; step?: number }
    let result: { page: number; changed: boolean }
    if (body.action === 'next')
      result = service.next(body.step ?? 1, 'host')
    else if (body.action === 'prev')
      result = service.prev(body.step ?? 1, 'host')
    else if (body.action === 'go') {
      if (typeof body.page !== 'number' || !Number.isInteger(body.page))
        throw new AppError('page 必须是整数')
      result = service.goToPage(body.page, 'host')
    }
    else {
      throw new AppError('action 仅支持 next、prev、go')
    }
    res.json({ ok: true, ...result })
  })

  host.post('/annotations', (req, res) => {
    const body = req.body as Record<string, unknown>
    const annotation = service.addAnnotation({
      kind: body.kind as 'highlight' | 'pen' | 'text',
      page: body.page as number | undefined,
      color: body.color as never,
      rect: body.rect as never,
      points: body.points as never,
      label: body.label as string | undefined,
      x: body.x as number | undefined,
      y: body.y as number | undefined,
      text: body.text as string | undefined,
    }, 'host')
    res.status(201).json({ ok: true, annotation })
  })

  host.post('/annotations/clear', (req, res) => {
    const body = (req.body ?? {}) as { all?: boolean; page?: number }
    const result = service.clearAnnotations({ all: Boolean(body.all), page: body.page }, 'host')
    res.json({ ok: true, ...result })
  })

  host.post('/polls/open', (req, res) => {
    const body = req.body as { pollId?: string }
    if (typeof body.pollId !== 'string' || !body.pollId)
      throw new AppError('缺少 pollId')
    const result = service.openPoll(body.pollId, 'host')
    res.json({ ok: true, pollId: result.poll.id, page: result.poll.slide })
  })

  host.post('/polls/reveal', (_req, res) => {
    const result = service.revealPoll('host')
    res.json({ ok: true, ...result })
  })

  host.patch('/questions/:id', (req, res) => {
    const body = req.body as { status?: QuestionStatus }
    if (body.status !== 'pending' && body.status !== 'answered')
      throw new AppError('status 仅支持 pending 或 answered')
    const result = service.setQuestionStatus(req.params.id, body.status, 'host')
    res.json({ ok: true, ...result })
  })

  host.post('/room/reset', (_req, res) => {
    service.reset('host')
    res.json({ ok: true })
  })

  host.get('/ai/settings', (_req, res) => {
    res.json(settingsStore.view())
  })

  host.put('/ai/settings', (req, res) => {
    const body = req.body as AiSettingsUpdate
    const allowed: AiSettingsUpdate = {
      providerName: body.providerName,
      baseUrl: body.baseUrl,
      model: body.model,
      apiKey: body.apiKey,
      clearKey: body.clearKey,
    }
    res.json(settingsStore.update(allowed))
  })

  host.post('/ai/chat', async (req, res) => {
    const body = req.body as { text?: unknown }
    if (typeof body.text !== 'string' || !body.text.trim())
      throw new AppError('请输入想让 AI 助教完成的内容')
    const text = body.text.trim()
    if (text.length > 1500)
      throw new AppError('单条指令过长（最多 1500 字）')
    if (orchestrator.isBusy) {
      res.status(409).json({ error: 'AI 助教还在讲解上一条消息，请稍等几秒。' })
      return
    }
    res.status(200)
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no')
    res.flushHeaders()
    try {
      for await (const event of orchestrator.chat(text))
        writeSse(res, event)
    }
    catch (error) {
      console.error('[lumen] AI chat failed:', error)
      writeSse(res, { event: 'error', data: { message: error instanceof Error ? error.message : 'AI 助教暂时不可用' } })
      writeSse(res, { event: 'done', data: {} })
    }
    if (!res.writableEnded)
      res.end()
  })

  host.get('/integration', (_req, res) => {
    const stdioPath = path.join(config.rootDir, 'dist', 'mcp-stdio.mjs')
    const info: IntegrationInfo = {
      roomId: service.roomId,
      mcp: {
        httpUrl: `${config.publicUrl}/mcp`,
        stdioPath,
        stdioBuilt: existsSync(stdioPath),
        token: config.mcpToken,
        tools: getTeachingToolInfos(),
      },
      clients: registry.getClients(),
      activity: registry.getActivity(),
      ai: settingsStore.view(),
    }
    res.json(info)
  })

  app.use('/api/host', host)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API 不存在' })
  })

  // ── Static assets (production build) ───────────────────────────────────

  const webIndex = path.join(config.builtWebDir, 'index.html')
  const deckIndex = path.join(config.builtDeckDir, 'index.html')
  if (existsSync(deckIndex)) {
    app.use('/deck', express.static(config.builtDeckDir, { index: 'index.html' }))
    app.use('/deck', (req, res, next) => {
      if (req.method !== 'GET' || path.extname(req.path))
        return next()
      res.sendFile(deckIndex)
    })
  }
  else {
    app.use('/deck', (_req, res) => {
      res.status(503).type('text/plain; charset=utf-8').send('Slidev 课件尚未构建。开发模式请通过 pnpm dev 启动，生产模式请先运行 pnpm build。')
    })
  }

  const generatedDecks = path.join(config.rootDir, 'dist', 'generated')
  // The directory is created on the first generation, after startup. Register
  // the static middleware unconditionally so newly built decks are servable.
  app.use('/generated', express.static(generatedDecks))

  if (existsSync(webIndex)) {
    app.use(express.static(config.builtWebDir, { index: false }))
    app.use((req, res, next) => {
      if (req.method !== 'GET')
        return next()
      res.sendFile(webIndex)
    })
  }
  else {
    app.get('/', (_req, res) => {
      res.json({
        name: 'LumenClass API',
        message: '前端开发服务器运行在 WEB_ORIGIN（默认 http://localhost:5173）。生产模式请先执行 pnpm build。',
        health: '/api/health',
        mcp: '/mcp',
      })
    })
  }

  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (res.headersSent) {
      if (!res.writableEnded)
        res.end()
      return
    }
    if (error instanceof AppError) {
      res.status(error.status).json({ error: error.message, code: error.code })
      return
    }
    if (error && typeof error === 'object' && (error as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: '请求体不是有效的 JSON' })
      return
    }
    console.error('[lumen] Unhandled request error:', error)
    res.status(500).json({ error: '服务器内部错误' })
  }
  app.use(errorHandler)

  let closed = false
  const close = async (): Promise<void> => {
    if (closed)
      return
    closed = true
    hub.close()
    aiLectures.close()
    await new Promise<void>((resolve) => {
      if (!server.listening) {
        resolve()
        return
      }
      server.close(() => resolve())
      setTimeout(resolve, 1500).unref()
    })
  }

  return { config, app, server, service, hub, course, registry, settingsStore, orchestrator, aiLectures, close }
}
