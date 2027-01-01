import { randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { COURSE_META as SET_META, SLIDES_META as SET_SLIDES } from './course-set'
import type { AiSettingsStore, EffectiveAiSettings } from './ai-settings'
import type { AppConfig } from './config'
import { AppError } from './errors'

const execFileAsync = promisify(execFile)

export type LectureSlideKind = 'cover' | 'map' | 'concept' | 'closing'
export type LectureStatus = 'ready' | 'playing' | 'complete' | 'error'

export interface LectureSlidePlan {
  kind: LectureSlideKind
  title: string
  section: string
  summary: string
  points: string[]
  narration: string
  formula?: string
  note?: string
}

export interface LecturePlan {
  title: string
  subtitle: string
  description: string
  eyebrow: string
  level: string
  audience: string
  source: 'model' | 'offline-pack' | 'offline-template'
  slides: LectureSlidePlan[]
}

export interface AiLectureRecord {
  id: string
  topic: string
  plan: LecturePlan
  createdAt: string
  page: number
  status: LectureStatus
  narration: string
  narrations: string[]
  error?: string
  startedAt?: string
  completedAt?: string
}

export interface AiLectureView {
  id: string
  topic: string
  title: string
  subtitle: string
  description: string
  eyebrow: string
  level: string
  audience: string
  source: LecturePlan['source']
  createdAt: string
  page: number
  pageCount: number
  status: LectureStatus
  voiceEnabled: boolean
  narration: string
  narrations: string[]
  error?: string
  outline: Array<{ page: number; title: string; section: string; summary: string }>
}

export type LectureEvent = { type: 'state'; state: AiLectureView } | { type: 'delta'; text: string }

interface PersistedLectures { version: 1; lectures: AiLectureRecord[] }

interface LectureInput {
  topic: string
  audience: string
  level: string
}

const DEFAULT_AUDIENCE = '对这个世界保持好奇的学习者'
const DEFAULT_LEVEL = '零基础入门'
const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

function clean(value: unknown, max: number): string {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, max)
}

function cleanList(value: unknown, fallback: string[]): string[] {
  const list = Array.isArray(value) ? value.map(v => clean(v, 160)).filter(Boolean) : []
  return (list.length ? list : fallback).slice(0, 5)
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, '&quot;')
}

function probabilityPlan(topic: string): LecturePlan {
  return {
    title: topic,
    subtitle: '从随机事件到不确定性的一把尺子',
    description: '不先背公式，从“明天会下雨吗”出发，理解样本空间、概率公理、条件概率和贝叶斯更新。',
    eyebrow: 'AI 现场生成 · 数学通识',
    level: '零基础入门 · 25 分钟',
    audience: '想学会用概率看世界的每一个人',
    source: 'offline-pack',
    slides: [
      {
        kind: 'cover', title: topic, section: '开场 · 为什么要学概率',
        summary: '概率不是“猜得准”，而是在不确定性面前，把可能性说清楚、算明白。',
        points: ['随机性无处不在', '概率给可能性一把尺子', '学完能读懂一场抛硬币实验'],
        narration: '欢迎来到概率论入门。先想一个问题：明天会下雨吗？天气预报说百分之七十，这个七十到底是什么意思？今天我们就沿着这个问题，把随机事件、概率和条件概率串起来。',
      },
      {
        kind: 'map', title: '今天只回答三个问题', section: '导览 · 学习地图',
        summary: '把“可能性”从直觉变成可以定义、计算和更新的对象。',
        points: ['什么是随机事件？——用样本空间描述所有可能结果', '怎么给可能性打分？——用三条公理约束概率', '看到新信息怎么办？——用条件概率更新判断'],
        narration: '今天的学习地图只有三站。第一站，我们用样本空间把随机事件说清楚；第二站，看概率必须满足哪三条基本规则；第三站，学习条件概率和贝叶斯公式，让新信息改变我们的判断。',
      },
      {
        kind: 'concept', title: '样本空间：列出所有可能', section: '01 · 随机事件',
        summary: '样本空间 Ω 是一次试验所有可能结果的集合，事件就是 Ω 的一个子集。',
        formula: 'Ω = { 所有可能结果 }　　A ⊆ Ω',
        points: ['抛硬币一次：Ω={正面, 反面}', '掷骰子一次：Ω={1,2,3,4,5,6}', '“点数为偶数”是事件 A={2,4,6}'],
        narration: '先把“可能发生什么”列全，这就是样本空间。抛一次硬币，样本空间是正面和反面；掷一次骰子，是六个点数。随机事件并不神秘，它只是样本空间的一个子集，比如“掷出偶数”就是集合二、四、六。',
      },
      {
        kind: 'concept', title: '概率的三条公理', section: '02 · 给可能性打分',
        summary: '概率是定义在事件上的函数：非负、全空间为一、互斥事件可相加。',
        formula: '0 ≤ P(A) ≤ 1　　P(Ω)=1　　A∩B=∅ ⇒ P(A∪B)=P(A)+P(B)',
        points: ['任何事件的概率都在 0 与 1 之间', '所有可能结果合起来的概率是 1', '互斥事件：不可能同时发生才可以相加'],
        narration: '给事件打分不能随心所欲。概率必须满足三条公理：不可能是负数，也不超过一；所有可能结果加起来是一；两个互斥事件，也就是不能同时发生的事件，它们的并集概率等于概率之和。很多计算都是从这三条推出来的。',
      },
      {
        kind: 'concept', title: '条件概率：新信息怎样改变判断', section: '03 · 条件与独立',
        summary: '已知 B 发生，样本空间就从 Ω 缩小到 B；A 的概率要在 B 里面重新计算。',
        formula: 'P(A|B) = P(A∩B) / P(B)',
        points: ['P(A|B)：在 B 已发生的条件下 A 的概率', '把 B 当作新的全集来算比例', '若 P(A|B)=P(A)，说明 A 与 B 独立'],
        narration: '条件概率的关键只有一句话：已知 B 发生，就把样本空间缩小到 B。原来在整个集合里算比例，现在只在 B 里算。公式就是 A 和 B 同时发生占 B 的比例。如果 B 发生与否都不改变 A 的概率，我们就说 A 与 B 独立。',
      },
      {
        kind: 'concept', title: '贝叶斯公式：反过来想', section: '04 · 用证据更新信念',
        summary: '从“原因导致结果”反推“结果来自某个原因”的概率。',
        formula: 'P(A|B) = P(B|A) · P(A) / P(B)',
        points: ['先验 P(A)：看到证据前对 A 的判断', '似然 P(B|A)：如果 A 成立，证据有多常见', '后验 P(A|B)：看到证据后更新过的判断'],
        narration: '贝叶斯公式教我们反过来使用条件概率。医生知道患病时检出阳性的概率，但患者更关心：已经阳性了，我真的患病吗？把先验、似然、后验分清楚，再用全概率公式算出分母，就能从证据更新判断。',
      },
      {
        kind: 'closing', title: '带走三句话', section: '收束 · 继续思考',
        summary: '概率论不是预测未来的一根魔杖，而是一套在不确定中保持一致判断的语言。',
        points: ['事件是样本空间的子集', '概率是满足三条公理的“打分函数”', '看到新信息，用条件概率更新判断'],
        note: '课后想一想：连续抛十次硬币都是正面，第十一次出现正面的概率会变小吗？',
        narration: '最后带走三句话：事件是样本空间的子集；概率是满足三条公理、把事件映到零到一之间的函数；有了新信息，就用条件概率更新判断。课后想一想：如果前四次都是正面，第五次出现正面的概率会变小吗？答案取决于硬币是否公平，也取决于你如何定义条件。',
      },
    ],
  }
}

function setTheoryPlan(topic: string): LecturePlan {
  const last = SET_SLIDES.length - 1
  return {
    title: SET_META.title,
    subtitle: SET_META.subtitle,
    description: SET_META.description,
    eyebrow: 'AI 现场生成 · 数学通识',
    level: SET_META.level,
    audience: SET_META.audience,
    source: 'offline-pack',
    slides: SET_SLIDES.map((slide, index) => ({
      kind: index === 0 ? 'cover' as const : index === 1 ? 'map' as const : index === last ? 'closing' as const : 'concept' as const,
      title: slide.title,
      section: slide.section,
      summary: slide.summary,
      points: slide.keyPoints,
      narration: slide.demo,
    })),
  }
}

function genericPlan(topic: string): LecturePlan {
  const t = topic.replace(/[。.!！?？]+$/g, '')
  return {
    title: t,
    subtitle: '一堂由 AI 现场生成的导学课',
    description: `先搭骨架，再填细节：用 25 分钟认识「${t}」要解决的问题、核心概念和常见误区。`,
    eyebrow: 'AI 现场生成 · 通用导学',
    level: '零基础入门 · 25 分钟',
    audience: DEFAULT_AUDIENCE,
    source: 'offline-template',
    slides: [
      {
        kind: 'cover', title: t, section: '开场 · 今天学什么',
        summary: `不急着背定义，先弄明白「${t}」为什么值得学。`,
        points: ['它想解决什么问题', '它用什么概念和语言', '学完能做什么'],
        narration: `欢迎来到「${t}」的 AI 现场生成课堂。今天我们先不急着背定义，先从它想解决的问题出发，再建立核心概念，最后整理一条可以带走的思考路径。`,
      },
      {
        kind: 'map', title: '先建一张学习地图', section: '导览 · 三个问题',
        summary: '带着三个问题听，比抄一整页定义更有效。',
        points: ['它研究什么对象、解决什么问题？', '它依赖哪些核心概念和记号？', '什么时候该用它，又有哪些边界？'],
        narration: '这堂课的地图由三个问题组成。第一，它研究什么对象；第二，它依靠哪些核心概念；第三，它的使用场景和边界在哪里。每听完一部分，都可以回到这三个问题检查自己。',
      },
      {
        kind: 'concept', title: '从问题出发：先建立直觉', section: '01 · 问题的形状',
        summary: '在记公式之前，先用自己的语言说出研究对象和目标。',
        points: ['对象：它把什么放在一起讨论？', '目标：它想解释、预测还是计算什么？', '例子：举一个最小、最具体的例子'],
        narration: `学习「${t}」时，先别跳过直觉。试着用一句话说出它研究的对象、想达到的目标，再举一个最小例子。等你能用自己的话讲清楚，再去记正式定义，会稳得多。`,
      },
      {
        kind: 'concept', title: '拆开核心概念', section: '02 · 把大词变小',
        summary: '任何复杂概念都可以拆成“对象、关系、操作”三部分。',
        points: ['对象：这个领域里最基本的东西是什么？', '关系：对象之间如何连接或比较？', '操作：能做哪些运算、推理或变换？'],
        narration: `把「${t}」里的核心词拆成三层：对象，关系，操作。对象是名词，关系描述它们如何相连，操作则是可以施加在对象上的动作。这样拆开以后，一个复杂主题就变成了一张可以逐步填空的图。`,
      },
      {
        kind: 'map', title: '一条可复用的思考路径', section: '03 · 从零到一',
        summary: '遇到新问题，沿着四步走：定义 → 例子 → 方法 → 检验。',
        points: ['定义：把关键词说准确', '例子：找一个能算或能画的最小例子', '方法：选一条规则或公式', '检验：换一个边界情况验证'],
        narration: '遇到新问题时，可以沿四步走：先把定义说准确，再找最小例子，接着选择方法或公式，最后用边界情况检验。这个顺序比直接套公式慢一点，但能帮你真正理解为什么这样做。',
      },
      {
        kind: 'concept', title: '常见误区与边界', section: '04 · 别急着套用',
        summary: '每个工具都有适用范围；知道何时不适用，和知道何时适用同样重要。',
        points: ['只背结论，不理解前提条件', '只记一个例子，就当成普遍规律', '忽略单位、范围或边界情况'],
        narration: `学习「${t}」时，最容易犯的错是只背结论、不看前提。记住：一个例子只能说明可能，不能证明普遍；公式越简洁，越要检查它的适用条件。把边界画出来，知识才真正属于你。`,
      },
      {
        kind: 'closing', title: '带走三句话', section: '收束 · 继续探索',
        summary: '从“听懂”走向“会讲”：试着把今天的内容讲给别人听。',
        points: ['先问问题，再看定义', '用最小例子检验理解', '记住方法的适用边界'],
        note: `课后小练习：用三句话向朋友解释「${t}」是什么，并写下一个你还想知道的问题。`,
        narration: `最后带走三句话：先问问题，再看定义；用最小例子检验理解；记住方法的边界。课后请你用三句话向朋友解释「${t}」，并写下你还想知道的一个问题。`,
      },
    ],
  }
}

function offlinePlan(input: LectureInput): LecturePlan {
  const topic = input.topic
  let plan: LecturePlan
  if (/概率/.test(topic))
    plan = probabilityPlan(topic)
  else if (/集合/.test(topic))
    plan = setTheoryPlan(topic)
  else
    plan = genericPlan(topic)
  plan.audience = input.audience || plan.audience
  plan.level = `${input.level || DEFAULT_LEVEL} · 25–40 分钟`
  return plan
}

function normalizeModelPlan(topic: string, raw: unknown): LecturePlan {
  const obj = (raw ?? {}) as Record<string, unknown>
  const rawSlides = Array.isArray(obj.slides) ? obj.slides : []
  if (rawSlides.length < 4)
    throw new AppError('模型没有返回足够的幻灯片内容，请重试')
  const slides: LectureSlidePlan[] = rawSlides.slice(0, 10).map((item, index) => {
    const s = (item ?? {}) as Record<string, unknown>
    const title = clean(s.title, 60) || `第 ${index + 1} 页`
    const summary = clean(s.summary, 180)
    const points = cleanList(s.points, ['理解核心对象', '掌握关键方法', '完成一次应用'])
    const narration = clean(s.narration, 900) || `${summary} ${points.join('；')}。`
    const kind = index === 0 ? 'cover' : s.kind === 'map' || s.kind === 'closing' ? s.kind : index === rawSlides.length - 1 && s.kind !== 'map' ? 'closing' : 'concept'
    return {
      kind: kind as LectureSlideKind,
      title,
      section: clean(s.section, 40) || (index === 0 ? '开场 · 欢迎' : `第 ${index + 1} 页`),
      summary: summary || title,
      points,
      narration,
      formula: clean(s.formula, 120) || undefined,
      note: clean(s.note, 240) || undefined,
    }
  })
  const title = clean(obj.title, 60) || topic
  return {
    title,
    subtitle: clean(obj.subtitle, 80) || '一堂由 AI 现场生成的课',
    description: clean(obj.description, 240) || `围绕「${topic}」现场生成的一堂课。`,
    eyebrow: clean(obj.eyebrow, 50) || 'AI 现场生成 · 模型授课',
    level: clean(obj.level, 40) || DEFAULT_LEVEL,
    audience: clean(obj.audience, 80) || DEFAULT_AUDIENCE,
    source: 'model',
    slides,
  }
}

function parseJsonObject(text: string): unknown {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  try {
    return JSON.parse(cleaned)
  }
  catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1))
      }
      catch {
        // Fall through to the user-facing error.
      }
    }
    throw new AppError('模型返回的内容不是有效 JSON，请重试')
  }
}

async function generatedMarkdown(plan: LecturePlan): Promise<string> {
  const courseTitle = escapeAttr(plan.title)
  const courseSubtitle = escapeAttr(plan.subtitle)
  const total = plan.slides.length
  const blocks = plan.slides.map((slide, index) => {
    const page = index + 1
    const section = escapeAttr(slide.section)
    const notes = escapeHtml(slide.narration).replace(/<\/Notes>/gi, '&lt;/Notes&gt;')
    const points = slide.points.slice(0, 5)
    const cards = points.map((point, i) => `<div class="gen-card"><span>${String(i + 1).padStart(2, '0')}</span><b>${escapeHtml(point)}</b></div>`).join('')
    const body = slide.kind === 'cover'
      ? `<h1 class="gen-cover-title">${escapeHtml(slide.title)}</h1>
<div class="lc-kicker"><em>AI 现场生成</em> · ${escapeHtml(plan.eyebrow)}</div>
<p class="lc-cover-sub">${escapeHtml(slide.summary)}</p>
<p class="lc-cover-desc">${escapeHtml(plan.description)}</p>
<div class="lc-cover-meta">
  <div class="lc-cover-route"><span class="lc-cover-route__label">本课路线</span><span class="lc-cover-route__steps"><b>概念</b><i>→</i><b>方法</b><i>→</i><b>应用</b></span></div>
  <div class="lc-cover-tags"><span>${total} 页</span><span>${escapeHtml(plan.level)}</span><span>AI 自动授课</span></div>
</div>
<div class="gen-cover-art lc-cover-art" aria-hidden="true">
  <div class="gen-orbit gen-orbit--a"></div><div class="gen-orbit gen-orbit--b"></div>
  <div class="gen-core"><small>AI 现场生成</small><strong>${escapeHtml(plan.slides[1]?.title?.slice(0, 2) || '开课')}</strong><em>自动讲解中</em></div>
  <span class="gen-chip gen-chip--1">问题</span><span class="gen-chip gen-chip--2">直觉</span><span class="gen-chip gen-chip--3">结构</span><span class="gen-chip gen-chip--4">应用</span>
</div>`
      : `<h1>${escapeHtml(slide.title)}</h1>
<p class="lc-lead">${escapeHtml(slide.summary)}</p>
${slide.formula ? `<div class="gen-formula"><small>关键公式 · FORMULA</small><strong>${escapeHtml(slide.formula)}</strong></div>` : ''}
<div class="gen-cards gen-cards--${slide.kind}">${cards}</div>
${slide.note ? `<div class="gen-note"><span>思考</span>${escapeHtml(slide.note)}</div>` : ''}`
    return `<PageFrame :page="${page}" section="${section}"${slide.kind === 'cover' ? ' tone="dark" main-class="lc-cover-grid"' : ''} brand-label="AI 现场生成" course-title="${courseTitle}" course-subtitle="${courseSubtitle}">

${body}

<Notes>${notes}</Notes>

</PageFrame>`
  })
  return `---
theme: default
title: ${JSON.stringify(plan.title)}
titleTemplate: '%s · LumenClass AI 课堂'
colorSchema: light
aspectRatio: 16/9
canvasWidth: 980
routerMode: hash
transition: fade
favicon: false
htmlAttrs:
  lang: zh-CN
download: false
drawings:
  enabled: false
fonts:
  provider: none
  sans: 'Noto Sans SC Variable'
  serif: 'Noto Serif SC Variable'
  mono: 'Manrope Variable'
---

${blocks.join('\n\n---\n\n')}
`
}

export class AiLectureService {
  private readonly lectures = new Map<string, AiLectureRecord>()
  private readonly emitter = new EventEmitter()
  private readonly storeFile: string
  private readonly deckRoot: string
  private readonly sourceRoot: string
  private readonly audioRoot: string
  private queue: Promise<unknown> = Promise.resolve()
  private closed = false
  private readonly charDelayMs: number
  private readonly slideDelayMs: number

  constructor(private readonly config: AppConfig, private readonly settings: AiSettingsStore) {
    this.storeFile = path.join(config.dataDir, 'ai-lectures.json')
    this.deckRoot = path.join(config.rootDir, 'dist', 'generated')
    this.sourceRoot = path.join(config.rootDir, 'slides')
    this.audioRoot = path.join(config.rootDir, 'dist', 'generated', '.audio')
    this.charDelayMs = Math.max(0, Math.min(200, Number(process.env.AI_LECTURE_CHAR_DELAY_MS ?? 30) || 30))
    this.slideDelayMs = Math.max(0, Math.min(5000, Number(process.env.AI_LECTURE_SLIDE_DELAY_MS ?? 900) || 900))
    this.emitter.setMaxListeners(100)
    this.load()
  }

  private load(): void {
    try {
      if (!existsSync(this.storeFile))
        return
      const data = JSON.parse(readFileSync(this.storeFile, 'utf8')) as PersistedLectures
      for (const lecture of data.lectures ?? []) {
        if (lecture.status === 'playing' || lecture.status === 'ready')
          lecture.status = 'ready'
        this.lectures.set(lecture.id, lecture)
      }
    }
    catch {
      // A corrupt cache should not take the classroom down.
    }
  }

  private save(): void {
    try {
      mkdirSync(path.dirname(this.storeFile), { recursive: true })
      const lectures = [...this.lectures.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20)
      writeFileSync(this.storeFile, `${JSON.stringify({ version: 1, lectures } satisfies PersistedLectures, null, 2)}\n`, 'utf8')
    }
    catch {
      // Persistence is best-effort; the active lecture remains in memory.
    }
  }

  private view(lecture: AiLectureRecord): AiLectureView {
    const { plan } = lecture
    return {
      id: lecture.id,
      topic: lecture.topic,
      title: plan.title,
      subtitle: plan.subtitle,
      description: plan.description,
      eyebrow: plan.eyebrow,
      level: plan.level,
      audience: plan.audience,
      source: plan.source,
      createdAt: lecture.createdAt,
      page: lecture.page,
      pageCount: plan.slides.length,
      status: lecture.status,
      voiceEnabled: Boolean(this.settings.get().apiKey && this.config.aiDefaults.ttsEnabled),
      narration: lecture.narration,
      narrations: lecture.narrations,
      error: lecture.error,
      outline: plan.slides.map((slide, index) => ({ page: index + 1, title: slide.title, section: slide.section, summary: slide.summary })),
    }
  }

  list(): AiLectureView[] {
    return [...this.lectures.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 12)
      .map(lecture => this.view(lecture))
  }

  get(id: string): AiLectureView {
    return this.view(this.require(id))
  }

  async synthesize(id: string, page: number): Promise<Buffer> {
    const lecture = this.require(id)
    if (!Number.isInteger(page) || page < 1 || page > lecture.plan.slides.length)
      throw new AppError(`第 ${page} 页不存在`, { status: 404, code: 'SLIDE_NOT_FOUND' })
    const settings = this.settings.get()
    const apiKey = settings.apiKey
    if (!apiKey || !this.config.aiDefaults.ttsEnabled)
      throw new AppError('尚未启用 DeepSeek TTS，请配置 AI_API_KEY 与 AI_TTS_ENABLED=true', { status: 503, code: 'TTS_NOT_CONFIGURED' })
    const cached = path.join(this.audioRoot, id, `${page}.wav`)
    if (existsSync(cached))
      return readFileSync(cached)

    const response = await fetch(`${this.config.aiDefaults.ttsBaseUrl}/tools/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        text: lecture.plan.slides[page - 1].narration,
        voice_id: this.config.aiDefaults.ttsVoice,
        format: 'wav',
        filter_markdown: true,
      }),
    })
    if (!response.ok)
      throw new AppError(`DeepSeek TTS 请求失败（${response.status}）`, { status: 502, code: 'TTS_PROVIDER_ERROR' })
    const audio = Buffer.from(await response.arrayBuffer())
    mkdirSync(path.dirname(cached), { recursive: true })
    writeFileSync(cached, audio)
    return audio
  }

  private require(id: string): AiLectureRecord {
    const lecture = this.lectures.get(id)
    if (!lecture)
      throw new AppError('这堂课不存在或已过期', { status: 404, code: 'LECTURE_NOT_FOUND' })
    return lecture
  }

  subscribe(id: string, listener: (event: LectureEvent) => void): () => void {
    this.require(id)
    const channel = `lecture:${id}`
    this.emitter.on(channel, listener)
    return () => this.emitter.off(channel, listener)
  }

  private publish(id: string, event: LectureEvent): void {
    this.emitter.emit(`lecture:${id}`, event)
  }

  async create(input: LectureInput): Promise<AiLectureView> {
    return this.enqueue(async () => {
      const settings = this.settings.get()
      if (!settings.apiKey && this.config.aiDefaults.requireModel)
        throw new AppError('当前已启用严格模型模式，但没有配置 AI_API_KEY；不会回退到离线知识包或离线模板', { status: 503, code: 'AI_MODEL_REQUIRED' })
      const plan = settings.apiKey
        ? normalizeModelPlan(input.topic, await this.generateWithModel(input, settings))
        : offlinePlan(input)
      const id = `lec_${randomUUID().replace(/-/g, '').slice(0, 8)}`
      await this.buildDeck(id, plan)
      const lecture: AiLectureRecord = {
        id,
        topic: input.topic,
        plan,
        createdAt: new Date().toISOString(),
        page: 1,
        status: 'ready',
        narration: '',
        narrations: [],
      }
      this.lectures.set(id, lecture)
      this.save()
      this.start(lecture)
      return this.view(lecture)
    })
  }

  play(id: string): AiLectureView {
    const lecture = this.require(id)
    if (lecture.status !== 'playing') {
      lecture.page = 1
      lecture.narration = ''
      lecture.narrations = []
      lecture.error = undefined
      lecture.completedAt = undefined
      this.start(lecture)
    }
    return this.view(lecture)
  }

  private start(lecture: AiLectureRecord): void {
    if (lecture.status === 'playing')
      return
    lecture.status = 'playing'
    lecture.startedAt = new Date().toISOString()
    this.save()
    this.publish(lecture.id, { type: 'state', state: this.view(lecture) })
    void this.run(lecture)
  }

  private async run(lecture: AiLectureRecord): Promise<void> {
    try {
      for (let index = 0; index < lecture.plan.slides.length; index++) {
        if (this.closed || lecture.status !== 'playing')
          return
        lecture.page = index + 1
        lecture.narration = ''
        this.publish(lecture.id, { type: 'state', state: this.view(lecture) })
        const text = lecture.plan.slides[index].narration
        const chars = Array.from(text)
        for (let cursor = 0; cursor < chars.length; cursor += 4) {
          if (this.closed || lecture.status !== 'playing')
            return
          const chunk = chars.slice(cursor, cursor + 4).join('')
          lecture.narration += chunk
          this.publish(lecture.id, { type: 'delta', text: chunk })
          if (this.charDelayMs)
            await sleep(this.charDelayMs)
        }
        lecture.narrations[index] = text
        if (this.slideDelayMs)
          await sleep(this.slideDelayMs)
      }
      if (this.closed || lecture.status !== 'playing')
        return
      lecture.status = 'complete'
      lecture.completedAt = new Date().toISOString()
      this.save()
      this.publish(lecture.id, { type: 'state', state: this.view(lecture) })
    }
    catch (error) {
      lecture.status = 'error'
      lecture.error = error instanceof Error ? error.message : 'AI 授课中断，请重试'
      this.save()
      this.publish(lecture.id, { type: 'state', state: this.view(lecture) })
    }
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task)
    this.queue = run.then(() => undefined, () => undefined)
    return run
  }

  private async generateWithModel(input: LectureInput, settings: EffectiveAiSettings): Promise<unknown> {
    const prompt = [
      `请现场设计一堂中文课，主题是「${input.topic}」，面向「${input.audience}」，难度「${input.level}」。`,
      '只返回一个 JSON 对象，不要 Markdown 代码块，不要额外解释。结构如下：',
      '{"title":"课程标题≤20字","subtitle":"副标题","description":"课程简介","level":"难度与时长","audience":"受众","slides":[{"title":"页标题","section":"章节标签","summary":"本页一句话引导","points":["要点1","要点2","要点3"],"formula":"可选，关键公式或记号；没有就省略","note":"可选，思考题或提醒","narration":"AI 老师要讲给学员听的口语化讲稿，约120到220字","kind":"cover|map|concept|closing"}]}',
      '共 7 页：第1页 cover；第2页 map（3条学习目标）；第3-6页 concept 或其中一个 map 表示步骤；最后1页 closing。',
      '内容要准确、具体、循序渐进，结合直观例子，避免空话；每页 points 恰好 3 条。',
    ].join('\n')
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 90_000)
    try {
      const response = await fetch(`${settings.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.apiKey}` },
        body: JSON.stringify({
          model: settings.model,
          temperature: 0.7,
          stream: false,
          messages: [
            { role: 'system', content: '你是一位擅长课程设计的优秀教师，只输出严格合法的 JSON。' },
            { role: 'user', content: prompt },
          ],
        }),
        signal: controller.signal,
      })
      const raw = await response.text()
      if (!response.ok)
        throw new AppError(`模型生成失败（${response.status}）。请检查 AI 设置后重试`, { status: 502, code: 'LECTURE_MODEL_ERROR' })
      let data: { choices?: Array<{ message?: { content?: string } }> }
      try {
        data = JSON.parse(raw)
      }
      catch {
        throw new AppError('模型服务返回了无法解析的响应', { status: 502, code: 'LECTURE_MODEL_ERROR' })
      }
      const content = data.choices?.[0]?.message?.content
      if (!content)
        throw new AppError('模型没有返回课件内容，请重试', { status: 502, code: 'LECTURE_MODEL_ERROR' })
      return parseJsonObject(content)
    }
    catch (error) {
      if (error instanceof AppError)
        throw error
      if ((error as { name?: string })?.name === 'AbortError')
        throw new AppError('模型生成超时，请稍后重试', { status: 504, code: 'LECTURE_MODEL_TIMEOUT' })
      throw new AppError('模型服务暂时不可用，请检查 AI 设置后重试', { status: 502, code: 'LECTURE_MODEL_ERROR' })
    }
    finally {
      clearTimeout(timer)
    }
  }

  private async buildDeck(id: string, plan: LecturePlan): Promise<void> {
    const sourceFile = path.join(this.sourceRoot, `generated-${id}.md`)
    const outDir = path.join(this.deckRoot, id)
    const cli = path.join(this.config.rootDir, 'node_modules', '@slidev', 'cli', 'bin', 'slidev.mjs')
    mkdirSync(this.sourceRoot, { recursive: true })
    mkdirSync(this.deckRoot, { recursive: true })
    rmSync(outDir, { recursive: true, force: true })
    writeFileSync(sourceFile, await generatedMarkdown(plan), 'utf8')
    try {
      await execFileAsync(process.execPath, [
        cli,
        'build',
        `slides/generated-${id}.md`,
        '--base',
        `/generated/${id}/`,
        '--out',
        `../dist/generated/${id}`,
      ], { cwd: this.config.rootDir, timeout: 180_000, windowsHide: true })
    }
    catch (error) {
      const detail = (error as { stderr?: string }).stderr
      console.error('[lumen] Slidev generation failed:', detail || error)
      throw new AppError('课件生成失败：Slidev 构建没有完成，请稍后重试', { status: 500, code: 'DECK_BUILD_FAILED' })
    }
    finally {
      rmSync(sourceFile, { force: true })
    }
  }

  close(): void {
    this.closed = true
    for (const lecture of this.lectures.values()) {
      if (lecture.status === 'playing')
        lecture.status = 'ready'
    }
    this.save()
    this.emitter.removeAllListeners()
  }
}
