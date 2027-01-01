import { randomUUID } from 'node:crypto'
import type { AiMessage, Narration } from '../../shared/types'
import type { EffectiveAiSettings, AiSettingsStore } from './ai-settings'
import type { ClassroomService } from './classroom'
import type { AppConfig } from './config'
import { POLLS, SLIDES_META, getPollForSlide, type SlideTeachingMeta } from './course-data'
import type { CourseRepository } from './course'
import { AppError } from './errors'
import type { ClassroomHub } from './hub'
import type { McpRegistry } from './mcp-registry'
import {
  TEACHING_TOOLS,
  buildOpenAiTools,
  executeTeachingTool,
  getCoursePromptContext,
  type TeachingContext,
  type ToolResult,
} from './tools'

export interface SseEvent {
  event: string
  data: unknown
}

interface OpenAiToolCall {
  id: string
  type: 'function'
  function: {
    name: string
    arguments: string
  }
}

type ProviderMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: OpenAiToolCall[] }
  | { role: 'tool'; content: string; tool_call_id: string }

type ModelStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'complete'; content: string; toolCalls: OpenAiToolCall[]; finishReason: string | null }

const TOOL_TITLES = new Map(TEACHING_TOOLS.map(t => [t.name, t.title]))

const TOPIC_KEYWORDS: Record<number, string[]> = {
  1: ['token 到 agent', '从 token', '主线', '今天学什么', '课程目标'],
  2: ['学习地图', '路线', '安排', '议程', '学什么'],
  3: ['token', '词元', '分词', 'tokenization', '编号', '词表', '向量', '文字变数字'],
  4: ['预测下一个', '接龙', '概率', '采样', '下一个词', '下一个 token', '为什么能生成'],
  5: ['注意力', 'attention', '指代', '小猫', '上下文', 'qkv', '多头'],
  6: ['训练', '预训练', '微调', '对齐', 'rlhf', 'dpo', '人类反馈'],
  7: ['agent', '智能体', '循环', '工具调用', '计划', '观察', '反射'],
  8: ['mcp', 'model context protocol', '协议', 'usb', '接口', 'server', 'client', 'host', '工具连接'],
  9: ['现场', '演示', '实验', '接管', '试一次'],
  10: ['护栏', '安全', '风险', '权限', '核查', '确认', '回滚', '可观测', '犯错'],
  11: ['误解', '参数', '自主', '像人一样', '理解', '数据质量'],
  12: ['总结', '回顾', '一句话', '带走', '课后', '思考', '收束'],
}

const NAV_COMMAND = /(?:翻到|跳到|切换到|回到|打开|翻至|带我到|去到|去往)\s*(?:第)?\s*([0-9]{1,3}|[一二两三四五六七八九十]{1,3})\s*(?:页|张)/
const NAV_BARE_PAGE = /^(?:请)?第?\s*([0-9]{1,3}|[一二两三四五六七八九十]{1,3})\s*(?:页|张)[吧呀呢。.!！]?$/
const NEXT_PAGE = /^(?:请)?(?:翻到)?(?:下一页|下一张|下一节|往后翻|继续|继续吧|往下讲|接着往下|next|go on)[。.!！?？]*$/i
const PREV_PAGE = /^(?:请)?(?:翻回|回到)?(?:上一页|上一张|前一页|前一张|往回翻)[。.!！?？]*$/i
const HIGHLIGHT_RE = /划重点|标注|圈(?:出|起来|一下|住)|高亮|重点(?:是|在哪)|突出(?:一下)?|标出来/
const REVEAL_RE = /公布(?:答案|结果|投票结果)|揭晓(?:答案)?|看(?:一下)?(?:投票|答题)?结果|投票结果|答案是什么/
const QUIZ_RE = /随堂测|随堂题|投票|出题|出道题|来道题|测验|小测|考考|测一测|发起.{0,3}题/
const ANSWER_QUESTION_RE = /待回答|学员.{0,6}(?:问|提问)|大家.{0,6}(?:问|提问)|回答.{0,6}(?:问题|提问)|看看.{0,4}提问|有哪些问题|谁(?:在)?提问/
const SUMMARY_RE = /总结(?:一下)?(?:全课|整节|今天|课程)|课程总结|全课总结|课堂小结|回顾(?:一下)?(?:今天|整节|全课)/
const GREETING_RE = /^(?:你好|您好|嗨|哈喽|hi|hello|在吗|老师好)[！!。.,，?？~\s]*$/i
const ABOUT_HERE_RE = /这页|本页|当前页|这里|这张|这一张|这节|刚才|现在这/
const PURE_GENERIC_RE = /^(?:请)?(?:你)?(?:帮我)?(?:解释|讲讲|讲一下|讲解|再说一遍|再讲一遍|展开|展开讲讲|举个例子|为什么|是什么|什么是|怎么理解|如何理解|划重点|标注|圈出来|重点是什么)(?:一下)?(?:这|本|当前)?(?:一?页|张|节|里|儿)?[。.!！?？]*$/

function titleForTool(name: string): string {
  return TOOL_TITLES.get(name) ?? name
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function splitCodePoints(text: string, size: number): string[] {
  const chars = Array.from(text)
  const chunks: string[] = []
  for (let i = 0; i < chars.length; i += size)
    chunks.push(chars.slice(i, i + size).join(''))
  return chunks
}

function parseSmallPageNumber(raw: string): number | null {
  if (/^\d+$/.test(raw))
    return Number(raw)
  const digits: Record<string, number> = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
  if (raw === '十')
    return 10
  if (raw.length === 1)
    return digits[raw] ?? null
  if (raw.length === 2) {
    if (raw[0] === '十')
      return 10 + (digits[raw[1]] ?? 0)
    if (raw[1] === '十')
      return (digits[raw[0]] ?? 0) * 10
    return null
  }
  if (raw.length === 3 && raw[1] === '十') {
    const tens = digits[raw[0]]
    const ones = digits[raw[2]]
    if (tens === undefined || ones === undefined)
      return null
    return tens * 10 + ones
  }
  return null
}

function findBestSlide(text: string): { page: number; score: number } | null {
  const lower = text.toLowerCase()
  let best: { page: number; score: number } | null = null
  for (const meta of SLIDES_META) {
    let score = 0
    const keywords = [...(TOPIC_KEYWORDS[meta.index] ?? []), meta.title.toLowerCase()]
    for (const keyword of keywords) {
      if (keyword.length >= 2 && lower.includes(keyword))
        score += keyword.length >= 3 ? 2 : 1
    }
    if (score > 0 && (!best || score > best.score))
      best = { page: meta.index, score }
  }
  return best
}

function metaFor(page: number): SlideTeachingMeta {
  return SLIDES_META[page - 1]
}

function letters(index: number): string {
  return String.fromCharCode(65 + index)
}

function sanitizeErrorMessage(error: unknown, apiKey: string): string {
  let message = error instanceof Error ? error.message : String(error)
  if (apiKey)
    message = message.split(apiKey).join('••••')
  message = message.replace(/\s+/g, ' ').trim()
  return message.slice(0, 360) || '未知错误'
}

function normalizeContent(value: unknown): string {
  if (typeof value === 'string')
    return value
  if (Array.isArray(value)) {
    return value.map((part) => {
      if (typeof part === 'string')
        return part
      if (isRecord(part) && typeof part.text === 'string')
        return part.text
      return ''
    }).join('')
  }
  return ''
}

function chatCompletionsEndpoint(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, '')
  return base.endsWith('/chat/completions') ? base : `${base}/chat/completions`
}

async function* streamModelTurn(
  settings: EffectiveAiSettings,
  messages: ProviderMessage[],
  tools: ReturnType<typeof buildOpenAiTools>,
): AsyncGenerator<ModelStreamEvent> {
  let response: Response
  try {
    response = await fetch(chatCompletionsEndpoint(settings.baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream, application/json',
        'Authorization': `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model: settings.model,
        messages,
        tools,
        tool_choice: 'auto',
        stream: true,
      }),
    })
  }
  catch (error) {
    throw new Error(`无法连接到模型服务（${sanitizeErrorMessage(error, settings.apiKey)}）。请检查 Base URL 与网络。`)
  }

  if (!response.ok) {
    const raw = await response.text().catch(() => '')
    let detail = raw
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string }; message?: string }
      detail = parsed.error?.message || parsed.message || raw
    }
    catch {
      // Keep raw response text.
    }
    detail = detail.replace(/\s+/g, ' ').trim().slice(0, 260)
    let hint = ''
    if (response.status === 401 || response.status === 403)
      hint = '鉴权失败，请检查 API Key 是否正确。'
    else if (response.status === 404)
      hint = '接口或模型不存在，请检查 Base URL 与模型名称。'
    else if (response.status === 429)
      hint = '请求过于频繁或额度不足，请稍后再试。'
    else if (response.status >= 500)
      hint = '模型服务暂时不可用，请稍后再试。'
    throw new Error(`模型服务返回 ${response.status}。${hint}${detail ? `（${detail}）` : ''}`)
  }

  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    const json = await response.json() as {
      error?: { message?: string }
      choices?: Array<{ finish_reason?: string | null; message?: { content?: unknown; tool_calls?: Array<{ id?: string; function?: { name?: string; arguments?: string } }> } }>
    }
    if (json.error)
      throw new Error(json.error.message || '模型返回了错误')
    const choice = json.choices?.[0]
    const content = normalizeContent(choice?.message?.content)
    if (content)
      yield { type: 'delta', text: content }
    const toolCalls: OpenAiToolCall[] = (choice?.message?.tool_calls ?? []).map((call, index) => ({
      id: call.id || `call_${index}`,
      type: 'function' as const,
      function: { name: call.function?.name || '', arguments: call.function?.arguments || '{}' },
    }))
    yield { type: 'complete', content, toolCalls, finishReason: choice?.finish_reason ?? null }
    return
  }

  if (!response.body)
    throw new Error('模型服务没有返回响应内容')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''
  let finishReason: string | null = null
  let streamDone = false
  const partialCalls = new Map<number, { id: string; name: string; args: string }>()

  const consumeBlock = (block: string): string[] => {
    const deltas: string[] = []
    const dataLines = block.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart())
    if (dataLines.length === 0)
      return deltas
    const data = dataLines.join('\n').trim()
    if (!data)
      return deltas
    if (data === '[DONE]') {
      streamDone = true
      return deltas
    }
    let json: {
      error?: { message?: string }
      choices?: Array<{
        finish_reason?: string | null
        delta?: {
          content?: unknown
          tool_calls?: Array<{ index?: number; id?: string; function?: { name?: string; arguments?: string } }>
        }
      }>
    }
    try {
      json = JSON.parse(data)
    }
    catch {
      throw new Error('模型流式响应不是有效的 JSON，请确认服务兼容 OpenAI Chat Completions')
    }
    if (json.error)
      throw new Error(json.error.message || '模型返回了错误')
    const choice = json.choices?.[0]
    if (!choice)
      return deltas
    const delta = choice.delta ?? {}
    const text = normalizeContent(delta.content)
    if (text) {
      content += text
      deltas.push(text)
    }
    for (const call of delta.tool_calls ?? []) {
      const index = call.index ?? 0
      const current = partialCalls.get(index) ?? { id: '', name: '', args: '' }
      if (call.id)
        current.id = call.id
      if (call.function?.name)
        current.name += call.function.name
      if (call.function?.arguments)
        current.args += call.function.arguments
      partialCalls.set(index, current)
    }
    if (choice.finish_reason)
      finishReason = choice.finish_reason
    return deltas
  }

  const flushBlocks = (): string[] => {
    const deltas: string[] = []
    while (!streamDone) {
      const match = buffer.match(/\r?\n\r?\n/)
      if (!match || match.index === undefined)
        break
      const block = buffer.slice(0, match.index)
      buffer = buffer.slice(match.index + match[0].length)
      deltas.push(...consumeBlock(block))
    }
    return deltas
  }

  try {
    while (!streamDone) {
      const { value, done } = await reader.read()
      if (done)
        break
      buffer += decoder.decode(value, { stream: true })
      for (const delta of flushBlocks())
        yield { type: 'delta', text: delta }
    }
    buffer += decoder.decode()
    if (!streamDone) {
      for (const delta of flushBlocks())
        yield { type: 'delta', text: delta }
      if (buffer.trim() && !streamDone) {
        for (const delta of consumeBlock(buffer)) {
          if (delta)
            yield { type: 'delta', text: delta }
        }
      }
    }
  }
  finally {
    reader.releaseLock()
  }

  const toolCalls: OpenAiToolCall[] = [...partialCalls.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([index, call]) => ({
      id: call.id || `call_${index}`,
      type: 'function' as const,
      function: { name: call.name, arguments: call.args || '{}' },
    }))

  yield { type: 'complete', content, toolCalls, finishReason }
}

export class AiOrchestrator {
  private busy = false

  constructor(
    private readonly service: ClassroomService,
    private readonly hub: ClassroomHub,
    private readonly registry: McpRegistry,
    private readonly settingsStore: AiSettingsStore,
    private readonly course: CourseRepository,
    private readonly config: AppConfig,
  ) {}

  get isBusy(): boolean {
    return this.busy
  }

  private get toolContext(): TeachingContext {
    return {
      service: this.service,
      course: this.course,
      getPresence: () => this.hub.getPresence(),
      buildHostSnapshot: () => this.hub.buildHostSnapshot(),
    }
  }

  private get demoDelayMs(): number {
    const raw = process.env.DEMO_STREAM_DELAY_MS
    if (raw !== undefined && raw !== '') {
      const parsed = Number(raw)
      if (Number.isFinite(parsed) && parsed >= 0)
        return parsed
    }
    return 18
  }

  private meta(settings: EffectiveAiSettings): { mode: 'demo' | 'model'; providerName: string; model: string } {
    return settings.apiKey
      ? { mode: 'model', providerName: settings.providerName, model: settings.model }
      : { mode: 'demo', providerName: '本地导学模式', model: 'offline-teacher' }
  }

  async *chat(prompt: string): AsyncGenerator<SseEvent> {
    if (this.busy)
      throw new AppError('AI 助教还在讲解上一条消息，请稍等几秒。', { status: 409, code: 'AI_BUSY' })
    this.busy = true
    const settings = this.settingsStore.get()
    try {
      this.service.addUserMessage(prompt)
      yield { event: 'meta', data: this.meta(settings) }
      if (settings.apiKey)
        yield* this.chatWithModel(prompt, settings)
      else
        yield* this.chatDemo(prompt, settings)
    }
    catch (error) {
      const message = sanitizeErrorMessage(error, settings.apiKey)
      const mode = settings.apiKey ? 'model' : 'demo'
      this.service.addAssistantMessage({ content: `本次回答未能完成：${message}`, mode, error: true })
      yield { event: 'error', data: { message } }
      yield { event: 'done', data: {} }
    }
    finally {
      this.busy = false
    }
  }

  // ── Offline demo teacher (no API key required) ─────────────────────────

  private async *runDemoTool(name: string, args: unknown, toolsUsed: string[]): AsyncGenerator<SseEvent, ToolResult> {
    const title = titleForTool(name)
    yield { event: 'tool', data: { name, title, status: 'running' } }
    const result = await executeTeachingTool(this.toolContext, name, args)
    toolsUsed.push(name)
    yield { event: 'tool', data: { name, title, status: result.ok ? 'done' : 'error', message: result.message ?? result.error } }
    return result
  }

  private hasHighlightOnPage(page: number): boolean {
    return this.service.getSnapshot({ role: 'host' }).annotations.some(a => a.page === page && a.kind === 'highlight')
  }

  private async *ensureHighlight(page: number, toolsUsed: string[]): AsyncGenerator<SseEvent, boolean> {
    if (this.hasHighlightOnPage(page))
      return false
    const meta = metaFor(page)
    const result = yield* this.runDemoTool('classroom_add_annotation', {
      kind: 'highlight',
      page,
      rect: { x: meta.focus.x, y: meta.focus.y, w: meta.focus.w, h: meta.focus.h },
      label: meta.focus.label,
      color: 'amber',
    }, toolsUsed)
    return result.ok
  }

  private async *chatDemo(prompt: string, settings: EffectiveAiSettings): AsyncGenerator<SseEvent> {
    const toolsUsed: string[] = []
    const trimmed = prompt.trim()
    const current = this.service.currentPage
    let reply = ''

    if (GREETING_RE.test(trimmed)) {
      reply = `你好！我是这节课的 AI 助教，现在课堂停在第 ${current} 页《${metaFor(current).title}》。你可以对我说“解释这一页”“把重点圈出来”“出随堂题”或“总结全课”，我会一边讲，一边帮你操作幻灯片。`
      yield* this.streamNarration(reply, 'demo', toolsUsed, settings)
      return
    }

    if (SUMMARY_RE.test(trimmed)) {
      reply = '这节《从 Token 到 Agent》可以浓缩成四句话：\n\n1. 语言先被切成 Token，再变成模型可以计算的数字。\n2. 模型根据上下文预测下一个 Token，注意力帮它决定“此刻该看谁”。\n3. 预训练、微调与对齐，让预测变成有用的回答。\n4. Agent 把回答接上工具与反馈循环，MCP 让连接变得标准；护栏让能力始终可控。\n\n如果只记一句：AI 的每次回答，都是受上下文约束的预测；而 Agent 把预测变成了行动。'
      yield* this.streamNarration(reply, 'demo', toolsUsed, settings)
      return
    }

    if (REVEAL_RE.test(trimmed)) {
      const result = yield* this.runDemoTool('classroom_reveal_poll', {}, toolsUsed)
      if (!result.ok) {
        reply = '现在还没有进行中的投票。你可以先说“出随堂题”，等我发起投票后再公布答案。'
      }
      else {
        const poll = (result.data ?? {}) as {
          question?: string
          options?: Array<{ id: string; label: string }>
          counts?: Record<string, number> | null
          totalVotes?: number
          correctOption?: string
          explanation?: string
        }
        const options = poll.options ?? []
        const counts = poll.counts ?? {}
        const breakdown = options.map((o, i) => `${letters(i)}. ${o.label} — ${counts[o.id] ?? 0} 票`).join('\n')
        if (poll.correctOption) {
          const correctIndex = options.findIndex(o => o.id === poll.correctOption)
          const correct = correctIndex >= 0 ? `${letters(correctIndex)}. ${options[correctIndex].label}` : poll.correctOption
          reply = `答案揭晓！正确选项是 ${correct}。\n\n${poll.explanation ?? ''}\n\n本轮投票（共 ${poll.totalVotes ?? 0} 票）：\n${breakdown}`
        }
        else {
          reply = `谢谢大家参与！本轮共收到 ${poll.totalVotes ?? 0} 票：\n${breakdown}\n\n${poll.explanation ?? ''}`
        }
      }
      yield* this.streamNarration(reply, 'demo', toolsUsed, settings)
      return
    }

    if (QUIZ_RE.test(trimmed)) {
      const poll = getPollForSlide(current) ?? POLLS.find(p => p.slide > current) ?? POLLS[0]
      const result = yield* this.runDemoTool('classroom_open_poll', { pollId: poll.id }, toolsUsed)
      if (!result.ok) {
        reply = `这道随堂题没能发出来：${result.error ?? '请稍后再试'}`
      }
      else {
        const optionLines = poll.options.map((o, i) => `${letters(i)}. ${o.label}`).join('\n')
        reply = `${this.service.currentPage === current ? '' : `我们先来到第 ${this.service.currentPage} 页。`}我发起了一道随堂题：\n\n${poll.question}\n${optionLines}\n\n请学员在屏幕上的投票卡片里选择答案。大家都选完后，对我说“公布答案”。`
      }
      yield* this.streamNarration(reply, 'demo', toolsUsed, settings)
      return
    }

    // Navigation commands
    const pageMatch = trimmed.match(NAV_COMMAND) ?? trimmed.match(NAV_BARE_PAGE)
    if (pageMatch) {
      const page = parseSmallPageNumber(pageMatch[1])
      if (page !== null) {
        const result = yield* this.runDemoTool('classroom_go_to_slide', { page }, toolsUsed)
        if (result.ok) {
          const target = this.service.currentPage
          reply = `${result.message ?? ''}这一页是《${metaFor(target).title}》：${metaFor(target).summary} 想听我展开，就说“解释这一页”。`
        }
        else {
          reply = result.error ?? '页码无效。'
        }
        yield* this.streamNarration(reply, 'demo', toolsUsed, settings)
        return
      }
    }
    if (/(?:翻到|回到|跳到|去).*(?:最后一页|末页|最后一张)|^(?:最后一页|末页)$/.test(trimmed)) {
      const result = yield* this.runDemoTool('classroom_go_to_slide', { page: SLIDES_META.length }, toolsUsed)
      reply = `${result.message ?? ''}这一页是《${metaFor(this.service.currentPage).title}》：${metaFor(this.service.currentPage).summary}`
      yield* this.streamNarration(reply, 'demo', toolsUsed, settings)
      return
    }
    if (NEXT_PAGE.test(trimmed)) {
      const result = yield* this.runDemoTool('classroom_next_slide', { step: 1 }, toolsUsed)
      if (result.ok) {
        const target = this.service.currentPage
        reply = `${result.message ?? ''}这一页是《${metaFor(target).title}》：${metaFor(target).summary} 想听我展开，就说“解释这一页”。`
      }
      else {
        reply = result.error ?? '暂时无法翻页。'
      }
      yield* this.streamNarration(reply, 'demo', toolsUsed, settings)
      return
    }
    if (PREV_PAGE.test(trimmed)) {
      const result = yield* this.runDemoTool('classroom_prev_slide', { step: 1 }, toolsUsed)
      if (result.ok) {
        const target = this.service.currentPage
        reply = `${result.message ?? ''}这一页是《${metaFor(target).title}》：${metaFor(target).summary} 想听我展开，就说“解释这一页”。`
      }
      else {
        reply = result.error ?? '暂时无法翻页。'
      }
      yield* this.streamNarration(reply, 'demo', toolsUsed, settings)
      return
    }

    // Answer pending student questions
    if (ANSWER_QUESTION_RE.test(trimmed)) {
      const state = this.service.getToolState(this.hub.getPresence()) as {
        pendingQuestions?: Array<{ id: string; author: string; text: string }>
      }
      const pending = state.pendingQuestions?.[0]
      if (!pending) {
        reply = '目前没有待回答的学员问题。大家可以随时在提问区留言，我会优先回答点赞最多的问题。'
      }
      else {
        const best = findBestSlide(pending.text)
        const target = best?.page ?? (ABOUT_HERE_RE.test(pending.text) ? current : null)
        if (!target) {
          reply = `我看到 ${pending.author} 问：“${pending.text}”。这个问题在当前课件里没有直接对应的段落，我先把它保留在待回答列表，建议由讲师补充；配置 AI 模型后，我也可以更自由地回答。`
        }
        else {
          if (target !== this.service.currentPage)
            yield* this.runDemoTool('classroom_go_to_slide', { page: target }, toolsUsed)
          yield* this.ensureHighlight(target, toolsUsed)
          yield* this.runDemoTool('classroom_mark_question', { questionId: pending.id, status: 'answered' }, toolsUsed)
          reply = `${pending.author}问：“${pending.text}”\n\n这个问题正好对应第 ${target} 页《${metaFor(target).title}》。${metaFor(target).demo}\n\n如果还想追问，欢迎继续在提问区留言。`
        }
      }
      yield* this.streamNarration(reply, 'demo', toolsUsed, settings)
      return
    }

    // Explain / highlight / navigate to a topic
    const best = findBestSlide(trimmed)
    const wantsHighlight = HIGHLIGHT_RE.test(trimmed)
    const aboutHere = ABOUT_HERE_RE.test(trimmed)
    const pureGeneric = PURE_GENERIC_RE.test(trimmed.replace(/[。.!！?？]+$/g, ''))
    let target: number | null = best?.page ?? null
    if (!target && (aboutHere || wantsHighlight || pureGeneric))
      target = current

    if (target !== null) {
      if (target !== this.service.currentPage)
        yield* this.runDemoTool('classroom_go_to_slide', { page: target }, toolsUsed)
      const highlighted = yield* this.ensureHighlight(target, toolsUsed)
      const meta = metaFor(target)
      const prefix = wantsHighlight
        ? `我已经在画面上圈出了重点「${meta.focus.label}」。\n\n`
        : ''
      const moved = target !== current ? `我们来到第 ${target} 页《${meta.title}》。\n\n` : ''
      const suffix = highlighted && !wantsHighlight ? '' : (wantsHighlight ? '' : '\n\n还想听哪一部分？可以让我“举个例子”，或者直接说“出随堂题”检验一下。')
      reply = `${moved}${prefix}${meta.demo}${suffix}`
      yield* this.streamNarration(reply, 'demo', toolsUsed, settings)
      return
    }

    reply = '我现在运行在本地导学模式，最擅长围绕这 12 页课件讲解、翻页、标注、发起投票和回答学员问题。你可以试试“解释这一页”“把重点圈出来”“翻到第 8 页”或“总结全课”。如果想要自由问答，请在 MCP 集成中心配置任意兼容的 AI 模型。'
    yield* this.streamNarration(reply, 'demo', toolsUsed, settings)
  }

  private async *streamNarration(text: string, mode: 'demo' | 'model', toolsUsed: string[], _settings: EffectiveAiSettings): AsyncGenerator<SseEvent> {
    const narrationId = `nar_${randomUUID().slice(0, 10)}`
    let started = false
    let slideAtStart = this.service.currentPage
    const chunks = splitCodePoints(text, mode === 'demo' ? 5 : 12)
    for (const chunk of chunks) {
      if (!started) {
        started = true
        slideAtStart = this.service.currentPage
        this.hub.broadcastNarrationStart(narrationId, 'ai', 'AI 助教')
      }
      this.hub.broadcastNarrationDelta(narrationId, chunk)
      yield { event: 'delta', data: { text: chunk } }
      if (this.demoDelayMs > 0)
        await sleep(this.demoDelayMs)
    }
    const { message } = this.completeTurn({
      narrationId,
      started,
      slideAtStart,
      text,
      mode,
      toolsUsed,
    })
    yield { event: 'done', data: { messageId: message.id, narrationId } }
  }

  private completeTurn(input: {
    narrationId: string
    started: boolean
    slideAtStart: number
    text: string
    mode: 'demo' | 'model'
    toolsUsed: string[]
    errorMessage?: string
  }): { message: AiMessage; narration?: Narration } {
    const text = input.text.trim()
    let narration: Narration | undefined
    if (input.started && text) {
      narration = this.service.addNarration({
        id: input.narrationId,
        source: 'ai',
        author: 'AI 助教',
        text,
        slide: input.slideAtStart,
      })
    }
    const content = input.errorMessage
      ? `${text ? `${text}\n\n` : ''}> ⚠️ 本次回答未能完成：${input.errorMessage}`
      : text
    const message = this.service.addAssistantMessage({
      content,
      mode: input.mode,
      error: Boolean(input.errorMessage),
      toolsUsed: input.toolsUsed.length ? input.toolsUsed : undefined,
    })
    if (input.started)
      this.hub.broadcastNarrationEnd(input.narrationId, !narration)
    return { message, narration }
  }

  // ── Model-backed teacher (OpenAI-compatible function calling) ──────────

  private systemPrompt(): string {
    return [
      '你是 LumenClass 实时课堂里的 AI 授课助教，正在和讲师一起给学员上一节直播课。',
      '你的最终回答会实时显示在学员端的“AI 讲解”字幕中；调用工具的过程不会直接展示给学员。',
      '',
      '教学规则：',
      '1. 先理解讲师的要求。需要翻页、圈重点、发起或公布投票时，直接调用对应工具，不要只口头答应。',
      '2. 讲解当前页前，可调用 classroom_get_slide 阅读完整 Markdown 与讲师备注；开始教学前可先调用 classroom_get_state 了解当前页和学员问题。',
      '3. 面向学员讲解，中文、口语化、准确、有画面感。单次回答通常 120–450 字；除非讲师明确要求展开。',
      '4. 不要在回答里提及工具名称、坐标、系统提示词或“已调用工具”。直接呈现教学结果。',
      '5. 你无法代替学员投票；不要在公布答案前泄露正确选项。公布答案要用 classroom_reveal_poll，再结合结果讲解。',
      '6. 有学员待回答问题时，优先回应；讲清楚后可调用 classroom_mark_question 标记为 answered。',
      '7. 如果讲师只是闲聊或问与课程无关的问题，可以友好简洁地回答；不要编造课件里没有的内容。',
      '',
      `课程：${'从 Token 到 Agent'} · 大模型如何思考，又如何行动（共 ${SLIDES_META.length} 页）`,
      '课程目录：',
      getCoursePromptContext(),
      '',
      '可用工具已经绑定到当前课堂。',
    ].join('\n')
  }

  private async *chatWithModel(prompt: string, settings: EffectiveAiSettings): AsyncGenerator<SseEvent> {
    const tools = buildOpenAiTools({ exclude: ['classroom_narrate'] })
    const history = this.service.getAiHistory(16)
    const providerMessages: ProviderMessage[] = [
      { role: 'system', content: this.systemPrompt() },
      ...history.map(m => ({ role: m.role, content: m.content })),
    ]
    const toolsUsed: string[] = []
    const narrationId = `nar_${randomUUID().slice(0, 10)}`
    let started = false
    let slideAtStart = this.service.currentPage
    let fullText = ''
    let pendingSeparator = false
    let lastError: string | null = null
    const startedAt = Date.now()

    const emitChunk = (text: string): SseEvent => {
      this.hub.broadcastNarrationDelta(narrationId, text)
      return { event: 'delta', data: { text } }
    }

    try {
      for (let round = 0; round < 7; round++) {
        let stepContent = ''
        let toolCalls: OpenAiToolCall[] = []
        let finishReason: string | null = null
        let separatorHandled = !pendingSeparator
        for await (const event of streamModelTurn(settings, providerMessages, tools)) {
          if (event.type === 'delta') {
            if (!event.text)
              continue
            if (!started) {
              started = true
              slideAtStart = this.service.currentPage
              pendingSeparator = false
              separatorHandled = true
              this.hub.broadcastNarrationStart(narrationId, 'ai', 'AI 助教')
            }
            if (!separatorHandled) {
              const sep = fullText.endsWith('\n') ? '\n' : '\n\n'
              fullText += sep
              yield emitChunk(sep)
              separatorHandled = true
              pendingSeparator = false
            }
            stepContent += event.text
            fullText += event.text
            yield emitChunk(event.text)
          }
          else {
            toolCalls = event.toolCalls
            finishReason = event.finishReason
          }
        }

        if (toolCalls.length === 0) {
          lastError = null
          break
        }

        providerMessages.push({
          role: 'assistant',
          content: stepContent || null,
          tool_calls: toolCalls,
        })

        for (const call of toolCalls) {
          const name = call.function.name
          const title = titleForTool(name)
          let args: unknown = {}
          let parseError: string | null = null
          try {
            args = call.function.arguments.trim() ? JSON.parse(call.function.arguments) : {}
          }
          catch {
            parseError = '工具参数不是有效的 JSON'
          }
          yield { event: 'tool', data: { name, title, status: 'running' } }
          let result: ToolResult
          if (parseError) {
            result = { ok: false, error: parseError }
          }
          else {
            result = await executeTeachingTool(this.toolContext, name, args)
            toolsUsed.push(name)
          }
          yield { event: 'tool', data: { name, title, status: result.ok ? 'done' : 'error', message: result.message ?? result.error } }
          providerMessages.push({
            role: 'tool',
            tool_call_id: call.id,
            content: JSON.stringify(result),
          })
        }

        if (fullText.trim())
          pendingSeparator = true

        if (round === 6)
          throw new Error('工具调用轮次过多，已停止本次回答。请把问题拆成更小的步骤再试。')
      }

      void startedAt
      if (!fullText.trim())
        yield* this.streamEmptyFallback(narrationId, started, slideAtStart, toolsUsed)
      else {
        const { message } = this.completeTurn({
          narrationId,
          started,
          slideAtStart,
          text: fullText,
          mode: 'model',
          toolsUsed,
        })
        yield { event: 'done', data: { messageId: message.id, narrationId } }
      }
    }
    catch (error) {
      const message = sanitizeErrorMessage(error, settings.apiKey)
      void lastError
      const { message: saved } = this.completeTurn({
        narrationId,
        started,
        slideAtStart,
        text: fullText,
        mode: 'model',
        toolsUsed,
        errorMessage: message,
      })
      yield { event: 'error', data: { message } }
      yield { event: 'done', data: { messageId: saved.id, narrationId } }
    }
  }

  private async *streamEmptyFallback(narrationId: string, started: boolean, slideAtStart: number, toolsUsed: string[]): AsyncGenerator<SseEvent> {
    const fallback = '好的，已经为你完成课堂操作。'
    if (!started) {
      started = true
      this.hub.broadcastNarrationStart(narrationId, 'ai', 'AI 助教')
    }
    for (const chunk of splitCodePoints(fallback, 6)) {
      this.hub.broadcastNarrationDelta(narrationId, chunk)
      yield { event: 'delta', data: { text: chunk } }
    }
    const { message } = this.completeTurn({ narrationId, started, slideAtStart, text: fallback, mode: 'model', toolsUsed })
    yield { event: 'done', data: { messageId: message.id, narrationId } }
  }
}

export { streamModelTurn, TOPIC_KEYWORDS, findBestSlide }
