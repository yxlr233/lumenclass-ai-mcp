import { rmSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ClassroomService, type Presence } from '../src/server/classroom'
import { CourseRepository } from '../src/server/course'
import { POLLS, SLIDES_META } from '../src/server/course-data'
import {
  TEACHING_TOOLS,
  buildOpenAiTools,
  executeTeachingTool,
  getCoursePromptContext,
  getTeachingToolInfos,
  type TeachingContext,
  type ToolResult,
} from '../src/server/tools'
import { createFixtureRoot } from './helpers'

const ALICE = 'stu_alice01'
const BOB = 'stu_bob002'

const EXPECTED_TOOL_NAMES = [
  'classroom_get_state',
  'classroom_list_slides',
  'classroom_get_slide',
  'classroom_go_to_slide',
  'classroom_next_slide',
  'classroom_prev_slide',
  'classroom_add_annotation',
  'classroom_clear_annotations',
  'classroom_narrate',
  'classroom_open_poll',
  'classroom_reveal_poll',
  'classroom_mark_question',
]

interface ToolStateData {
  roomId: string
  currentPage: number
  totalSlides: number
  currentSlide: {
    index: number
    title: string
    section: string
    summary: string
    keyPoints: string[]
    hasPoll: boolean
  } | null
  activePoll: {
    id: string
    slide: number
    question: string
    status: string
    options: Array<{ id: string; label: string }>
    counts: Record<string, number>
    totalVotes: number
    correctOption?: string
    explanation: string
  } | null
  pendingQuestions: Array<{ id: string; author: string; text: string; upvotes: number; createdAt: string }>
  onlineParticipants: Array<{ name: string; handRaised: boolean }>
  annotationsOnCurrentPage: number
  recentNarrations: Array<{ author: string; slide: number; text: string; createdAt: string }>
}

interface SlideData {
  index: number
  title: string
  section: string
  summary: string
  keyPoints: string[]
  hasPoll: boolean
  pollId?: string
  body: string
  notes: string
  poll?: { id: string; question: string; options: Array<{ id: string; label: string }> }
}

interface PollOptions {
  options: Array<{ id: string; label: string }>
}

let rootDir: string
let course: CourseRepository
let service: ClassroomService
let online: string[]
let ctx: TeachingContext

function makeContext(presenceOnline: string[] = []): TeachingContext {
  const presence: Presence = {
    onlineParticipantIds: new Set(presenceOnline),
    hostOnline: true,
    deckOnline: false,
  }
  return {
    service,
    course,
    getPresence: () => presence,
  }
}

beforeAll(() => {
  rootDir = createFixtureRoot()
  course = new CourseRepository(rootDir)
})

beforeEach(() => {
  service = new ClassroomService({ roomId: 'tools-room', persist: false })
  online = []
  ctx = makeContext(online)
})

afterAll(() => {
  rmSync(rootDir, { recursive: true, force: true })
})

async function call(name: string, args?: unknown): Promise<ToolResult> {
  return await executeTeachingTool(ctx, name, args)
}

async function expectOk<T>(name: string, args?: unknown): Promise<{ result: ToolResult; data: T }> {
  const result = await call(name, args)
  expect(result.ok, `${name} 应该成功，实际：${result.error ?? ''}`).toBe(true)
  return { result, data: result.data as T }
}

describe('教学工具注册表', () => {
  it('注册 12 个教学工具且名称唯一、顺序稳定', () => {
    expect(TEACHING_TOOLS).toHaveLength(12)
    expect(TEACHING_TOOLS.map(t => t.name)).toEqual(EXPECTED_TOOL_NAMES)
    expect(new Set(TEACHING_TOOLS.map(t => t.name)).size).toBe(12)
    for (const tool of TEACHING_TOOLS) {
      expect(tool.title.length).toBeGreaterThan(0)
      expect(tool.description.length).toBeGreaterThan(0)
      expect(typeof tool.handler).toBe('function')
    }
  })

  it('getTeachingToolInfos 暴露 12 个信息对象（name/title/description）', () => {
    const infos = getTeachingToolInfos()
    expect(infos).toHaveLength(12)
    expect(infos.map(i => i.name)).toEqual(EXPECTED_TOOL_NAMES)
    for (const info of infos) {
      expect(info.title.length).toBeGreaterThan(0)
      expect(info.description.length).toBeGreaterThan(0)
      expect(Object.keys(info).sort()).toEqual(['description', 'name', 'title'])
    }
  })

  it('buildOpenAiTools 输出 12 个 OpenAI function 工具，可排除 classroom_narrate', () => {
    const tools = buildOpenAiTools()
    expect(tools).toHaveLength(12)
    expect(tools.map(t => t.function.name)).toEqual(EXPECTED_TOOL_NAMES)
    for (const tool of tools) {
      expect(tool.type).toBe('function')
      expect(tool.function.description).toContain('：')
      expect(tool.function.parameters.type).toBe('object')
      expect(tool.function.parameters).not.toHaveProperty('$schema')
      expect(typeof tool.function.parameters.properties).toBe('object')
    }
    const goTo = tools.find(t => t.function.name === 'classroom_go_to_slide')!
    const pageSchema = (goTo.function.parameters.properties as Record<string, { type?: string; minimum?: number }>).page
    expect(pageSchema.type).toBe('integer')
    expect(pageSchema.minimum).toBe(1)
    expect(goTo.function.parameters.required).toEqual(['page'])

    const withoutNarrate = buildOpenAiTools({ exclude: ['classroom_narrate'] })
    expect(withoutNarrate).toHaveLength(11)
    expect(withoutNarrate.some(t => t.function.name === 'classroom_narrate')).toBe(false)
    expect(withoutNarrate.map(t => t.function.name)).toEqual(EXPECTED_TOOL_NAMES.filter(n => n !== 'classroom_narrate'))
  })

  it('getCoursePromptContext 列出全部 12 页课程目录', () => {
    const context = getCoursePromptContext()
    const lines = context.split('\n')
    expect(lines).toHaveLength(12)
    expect(lines[0]).toBe('1. 从 Token 到 Agent（开场 · 欢迎）')
    expect(lines[7]).toBe('8. MCP：AI 世界的 USB-C（03 · MCP）')
    expect(lines[11]).toBe('12. 带走一句话（收束 · 课后思考）')
    for (const meta of SLIDES_META)
      expect(context).toContain(`${meta.index}. ${meta.title}（${meta.section}）`)
  })
})

describe('classroom_get_state', () => {
  it('空课堂返回当前页、12 页总数和空的互动状态', async () => {
    const { result, data } = await expectOk<ToolStateData>('classroom_get_state')
    expect(result.message).toBeUndefined()
    expect(data).toMatchObject({
      roomId: 'tools-room',
      currentPage: 1,
      totalSlides: 12,
      activePoll: null,
      pendingQuestions: [],
      onlineParticipants: [],
      annotationsOnCurrentPage: 0,
      recentNarrations: [],
    })
    expect(data.currentSlide).toMatchObject({
      index: 1,
      title: '从 Token 到 Agent',
      section: '开场 · 欢迎',
      summary: SLIDES_META[0].summary,
      keyPoints: SLIDES_META[0].keyPoints,
      hasPoll: false,
    })
  })

  it('汇总当前页、进行中投票、待回答问题、在线学员、标注与最近讲解', async () => {
    service.joinParticipant(ALICE, '小艾')
    service.joinParticipant(BOB, '小博')
    service.setHand(ALICE, true)
    service.setHand(BOB, true)
    online.push(ALICE)
    ctx = makeContext(online)

    const first = service.addQuestion(ALICE, 'Token 到底是什么？')
    const second = service.addQuestion(BOB, '注意力有什么用？')
    service.upvoteQuestion(ALICE, second.id)
    service.upvoteQuestion(BOB, second.id)

    service.openPoll('poll-token')
    service.vote(ALICE, 'poll-token', 'b')
    service.addAnnotation({
      kind: 'highlight',
      page: 4,
      rect: { x: 0.1, y: 0.2, w: 0.3, h: 0.2 },
      label: '概率分布',
    }, 'host')
    const narration = service.addNarration({ source: 'mcp', text: '我们来看概率分布。' })

    const { data } = await expectOk<ToolStateData>('classroom_get_state')
    expect(data.currentPage).toBe(4)
    expect(data.currentSlide).toMatchObject({ index: 4, title: '本质：一场下一个词的接龙', hasPoll: true })
    expect(data.activePoll).toMatchObject({
      id: 'poll-token',
      slide: 4,
      question: POLLS[0].question,
      status: 'open',
      counts: { a: 0, b: 1, c: 0, d: 0 },
      totalVotes: 1,
      correctOption: 'b',
      explanation: POLLS[0].explanation,
    })
    expect(data.activePoll!.options).toEqual(POLLS[0].options)
    expect(data.pendingQuestions).toHaveLength(2)
    expect(data.pendingQuestions[0]).toMatchObject({ id: second.id, author: '小博', text: '注意力有什么用？', upvotes: 2 })
    expect(data.pendingQuestions[1]).toMatchObject({ id: first.id, author: '小艾', text: 'Token 到底是什么？', upvotes: 0 })
    expect(data.onlineParticipants).toEqual([{ name: '小艾', handRaised: true }])
    expect(data.annotationsOnCurrentPage).toBe(1)
    expect(data.recentNarrations).toHaveLength(1)
    expect(data.recentNarrations[0]).toMatchObject({ author: '外部 AI', slide: 4, text: '我们来看概率分布。' })
    expect(data.recentNarrations[0].createdAt).toBe(narration.createdAt)
  })

  it('无人在线时 onlineParticipants 为空（即使已加入学员）', async () => {
    service.joinParticipant(ALICE, '小艾')
    service.setHand(ALICE, true)
    const { data } = await expectOk<ToolStateData>('classroom_get_state')
    expect(data.onlineParticipants).toEqual([])
    expect(service.getToolState().onlineParticipants).toEqual([])
  })
})

describe('classroom_list_slides', () => {
  it('返回 12 页目录与投票标记，不泄露正文/备注', async () => {
    const { data } = await expectOk<Array<{ index: number; title: string; section: string; summary: string; keyPoints: string[]; durationMinutes: number; hasPoll: boolean }>>('classroom_list_slides')
    expect(data).toHaveLength(12)
    expect(data.map(s => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(data.map(s => s.title)).toEqual(SLIDES_META.map(s => s.title))
    expect(data.filter(s => s.hasPoll).map(s => s.index)).toEqual([4, 9, 12])
    expect(data[7]).toMatchObject({ index: 8, title: 'MCP：AI 世界的 USB-C', section: '03 · MCP' })
    expect(data[0]).not.toHaveProperty('body')
    expect(data[0]).not.toHaveProperty('notes')
    expect(data[0]).not.toHaveProperty('focus')
    expect(data[0]).not.toHaveProperty('demo')
  })
})

describe('classroom_get_slide', () => {
  it('不传 page 时读取当前页，正文与备注来自课程仓库 fixture', async () => {
    service.goToPage(5)
    const { data } = await expectOk<SlideData>('classroom_get_slide', {})

    expect(data).toMatchObject({
      index: 5,
      title: '注意力：让每个词看见彼此',
      section: '02 · 注意力',
      hasPoll: false,
    })
    expect(data.body).toContain('第 5 页测试正文')
    expect(data.notes).toContain('第 5 页讲师备注')
    expect(data.poll).toBeUndefined()
    expect(data.pollId).toBeUndefined()
  })

  it('读取指定页并附带配套投票定义', async () => {
    const page4 = (await expectOk<SlideData>('classroom_get_slide', { page: 4 })).data
    expect(page4.index).toBe(4)
    expect(page4.title).toBe('本质：一场下一个词的接龙')
    expect(page4.hasPoll).toBe(true)
    expect(page4.pollId).toBe('poll-token')
    expect(page4.poll).toEqual({
      id: 'poll-token',
      question: POLLS[0].question,
      options: POLLS[0].options,
    })
    expect(page4.body).toContain('第 4 页测试正文')

    const page12 = (await expectOk<SlideData>('classroom_get_slide', { page: 12 })).data
    expect(page12.pollId).toBe('poll-exit')
    expect(page12.poll).toEqual({
      id: 'poll-exit',
      question: POLLS[2].question,
      options: POLLS[2].options,
    })

    const page8 = (await expectOk<SlideData>('classroom_get_slide', { page: 8 })).data
    expect(page8.title).toBe('MCP：AI 世界的 USB-C')
    expect(page8.hasPoll).toBe(false)
    expect(page8.poll).toBeUndefined()
  })

  it('非法页码返回可读错误', async () => {
    const notFound = await call('classroom_get_slide', { page: 99 })
    expect(notFound).toMatchObject({ ok: false, error: '第 99 页不存在' })

    for (const page of [0, -1, 1.5, '5', null]) {
      const invalid = await call('classroom_get_slide', { page })
      expect(invalid.ok).toBe(false)
      expect(invalid.error).toMatch(/^参数无效：page/)
    }
    expect((await call('classroom_get_slide', { page: 13 })).error).toBe('第 13 页不存在')
  })
})

describe('classroom_go_to_slide / next_slide / prev_slide', () => {
  it('go_to_slide 翻页并返回标题，重复翻到同页时 changed=false', async () => {
    const moved = await expectOk<{ page: number; changed: boolean; title: string }>('classroom_go_to_slide', { page: 7 })
    expect(moved.result.message).toBe('已翻到第 7 页。')
    expect(moved.data).toEqual({ page: 7, changed: true, title: SLIDES_META[6].title })
    expect(service.currentPage).toBe(7)

    const again = await expectOk<{ page: number; changed: boolean; title: string }>('classroom_go_to_slide', { page: 7 })
    expect(again.result.message).toBe('课堂已经在第 7 页。')
    expect(again.data).toEqual({ page: 7, changed: false, title: SLIDES_META[6].title })
  })

  it('go_to_slide 对越界与非法参数返回错误且不改页码', async () => {
    service.goToPage(3)
    const revision = service.revision

    const beyond = await call('classroom_go_to_slide', { page: 13 })
    expect(beyond).toMatchObject({ ok: false, error: '页码必须在 1–12 之间' })
    expect(service.currentPage).toBe(3)
    expect(service.revision).toBe(revision)

    for (const args of [{}, { page: 0 }, { page: 1.5 }, { page: '5' }, { page: null }, undefined]) {
      const invalid = await call('classroom_go_to_slide', args)
      expect(invalid.ok).toBe(false)
      expect(invalid.error).toMatch(/^参数无效：page/)
    }
    expect(service.currentPage).toBe(3)
    expect(service.revision).toBe(revision)
  })

  it('next_slide / prev_slide 在两端返回边界提示，并支持 step', async () => {
    const start = await expectOk<{ page: number; changed: boolean; boundary: string }>('classroom_prev_slide', {})
    expect(start.result.message).toBe('已经在第一页（第 1 页）。')
    expect(start.data).toEqual({ page: 1, changed: false, boundary: 'start', title: SLIDES_META[0].title })

    const next1 = await expectOk<{ page: number; changed: boolean; title: string }>('classroom_next_slide', {})
    expect(next1.result.message).toBe('已翻到第 2 页。')
    expect(next1.data).toMatchObject({ page: 2, changed: true, title: SLIDES_META[1].title })

    const next20 = await expectOk<{ page: number; changed: boolean; title: string }>('classroom_next_slide', { step: 20 })
    expect(next20.result.message).toBe('已翻到第 12 页。')
    expect(next20.data).toMatchObject({ page: 12, changed: true, title: SLIDES_META[11].title })

    const end = await expectOk<{ page: number; changed: boolean; boundary: string }>('classroom_next_slide', {})
    expect(end.result.message).toBe('已经在最后一页（第 12 页）。')
    expect(end.data).toEqual({ page: 12, changed: false, boundary: 'end', title: SLIDES_META[11].title })

    const prev = await expectOk<{ page: number; changed: boolean; title: string }>('classroom_prev_slide', { step: 20 })
    expect(prev.result.message).toBe('已回到第 1 页。')
    expect(prev.data).toMatchObject({ page: 1, changed: true, title: SLIDES_META[0].title })
  })

  it('next_slide / prev_slide 拒绝非法 step', async () => {
    for (const step of [0, 21, 1.5, '2', null]) {
      const next = await call('classroom_next_slide', { step })
      expect(next.ok).toBe(false)
      expect(next.error).toMatch(/^参数无效：step/)
      const prev = await call('classroom_prev_slide', { step })
      expect(prev.ok).toBe(false)
      expect(prev.error).toMatch(/^参数无效：step/)
    }
    expect(service.currentPage).toBe(1)
  })
})

describe('classroom_add_annotation / classroom_clear_annotations', () => {
  it('添加 highlight/pen/text 标注，未传 page 时落在当前页，source 为 mcp', async () => {
    const highlight = await expectOk<{ id: string; kind: string; page: number; source: string; color: string; rect: Record<string, number>; label?: string }>('classroom_add_annotation', {
      kind: 'highlight',
      page: 3,
      color: 'sky',
      rect: { x: 0.1, y: 0.2, w: 0.3, h: 0.2 },
      label: '重点',
    })
    expect(highlight.result.message).toBe('已在第 3 页添加 highlight 标注。')
    expect(highlight.data).toMatchObject({
      kind: 'highlight',
      page: 3,
      source: 'mcp',
      color: 'sky',
      rect: { x: 0.1, y: 0.2, w: 0.3, h: 0.2 },
      label: '重点',
    })
    expect(highlight.data.id).toMatch(/^ann_/)

    service.goToPage(6)
    const text = await expectOk<{ kind: string; page: number; x: number; y: number; text: string; color: string; source: string }>('classroom_add_annotation', {
      kind: 'text',
      x: 0.2,
      y: 0.3,
      text: '  重点提示  ',
    })
    expect(text.result.message).toBe('已在第 6 页添加 text 标注。')
    expect(text.data).toMatchObject({ kind: 'text', page: 6, x: 0.2, y: 0.3, text: '重点提示', color: 'ink', source: 'mcp' })

    const pen = await expectOk<{ kind: string; page: number; points: Array<{ x: number; y: number }>; color: string; source: string }>('classroom_add_annotation', {
      kind: 'pen',
      points: [{ x: 0.1, y: 0.2 }, { x: 0.4, y: 0.5 }],
      color: 'coral',
    })
    expect(pen.result.message).toBe('已在第 6 页添加 pen 标注。')
    expect(pen.data).toMatchObject({
      kind: 'pen',
      page: 6,
      color: 'coral',
      source: 'mcp',
      points: [{ x: 0.1, y: 0.2 }, { x: 0.4, y: 0.5 }],
    })

    const annotations = service.getSnapshot({ role: 'host' }).annotations
    expect(annotations).toHaveLength(3)
    expect(annotations.map(a => a.source)).toEqual(['mcp', 'mcp', 'mcp'])
  })

  it('非法标注参数返回错误且不写入课堂', async () => {
    const missingRect = await call('classroom_add_annotation', { kind: 'highlight' })
    expect(missingRect.ok).toBe(false)
    expect(missingRect.error).toContain('highlight 类型需要 rect')

    const tooSmall = await call('classroom_add_annotation', { kind: 'highlight', rect: { x: 0.5, y: 0.5, w: 0, h: 0 } })
    expect(tooSmall).toMatchObject({ ok: false, error: '高亮区域太小或完全位于画面之外' })

    const emptyText = await call('classroom_add_annotation', { kind: 'text', x: 0.2, y: 0.3, text: '   ' })
    expect(emptyText).toMatchObject({ ok: false, error: '标注文本 不能为空' })

    const invalid: Array<[Record<string, unknown>, RegExp]> = [
      [{ kind: 'circle' }, /^参数无效：kind/],
      [{ kind: 'highlight', color: 'red', rect: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 } }, /^参数无效：color/],
      [{ kind: 'text', page: 0, x: 0.2, y: 0.3, text: '页码非法' }, /^参数无效：page/],
      [{ kind: 'text', page: 13, x: 0.2, y: 0.3, text: '页码非法' }, /^标注页码必须在 1–12 之间$/],
      [{ kind: 'text', page: 1.5, x: 0.2, y: 0.3, text: '页码非法' }, /^参数无效：page/],
      [{ kind: 'pen', points: [{ x: 0, y: 0 }] }, /^参数无效：points|至少 2 个点/],
      [{}, /^参数无效：kind/],
    ]
    for (const [args, pattern] of invalid) {
      const result = await call('classroom_add_annotation', args)
      expect(result.ok).toBe(false)
      expect(result.error).toMatch(pattern)
    }
    expect(service.getSnapshot({ role: 'host' }).annotations).toEqual([])
  })

  it('clear_annotations 默认清除当前页，支持 page 与 all，并返回 removed', async () => {
    const add = (page: number, text: string) => service.addAnnotation({ kind: 'text', page, x: 0.2, y: 0.3, text }, 'host')
    add(2, '第二页甲')
    add(2, '第二页乙')
    add(3, '第三页甲')
    service.goToPage(2)

    const current = await expectOk<{ removed: number }>('classroom_clear_annotations', {})
    expect(current.result.message).toBe('已清除 2 个标注。')
    expect(current.data).toEqual({ removed: 2 })
    expect(service.getSnapshot({ role: 'host' }).annotations.map(a => a.page)).toEqual([3])

    const empty = await expectOk<{ removed: number }>('classroom_clear_annotations', {})
    expect(empty.result.message).toBe('当前没有需要清除的标注。')
    expect(empty.data).toEqual({ removed: 0 })

    const page3 = await expectOk<{ removed: number }>('classroom_clear_annotations', { page: 3 })
    expect(page3.result.message).toBe('已清除 1 个标注。')
    expect(page3.data).toEqual({ removed: 1 })

    add(1, '第一页')
    add(4, '第四页')
    const all = await expectOk<{ removed: number }>('classroom_clear_annotations', { all: true })
    expect(all.result.message).toBe('已清除 2 个标注。')
    expect(all.data).toEqual({ removed: 2 })
    expect(service.getSnapshot({ role: 'host' }).annotations).toEqual([])
  })

  it('clear_annotations 拒绝非法页码', async () => {
    for (const page of [0, 1.5]) {
      const result = await call('classroom_clear_annotations', { page })
      expect(result.ok).toBe(false)
      expect(result.error).toMatch(/^参数无效：page/)
    }
    for (const page of [13, 99]) {
      const notFound = await call('classroom_clear_annotations', { page })
      expect(notFound).toMatchObject({ ok: false, error: '页码必须在 1–12 之间' })
    }
  })
})

describe('classroom_narrate', () => {
  it('把讲解以 mcp/外部 AI 身份写入当前页并返回 id', async () => {
    service.goToPage(6)
    const { result, data } = await expectOk<{ id: string; slide: number; createdAt: string }>('classroom_narrate', {
      text: '  我们先看预训练，再看监督微调。  ',
    })
    expect(result.message).toBe('讲解已同步到学员端（第 6 页）。')
    expect(data.slide).toBe(6)
    expect(data.id).toMatch(/^nar_/)
    expect(Number.isNaN(Date.parse(data.createdAt))).toBe(false)
    expect(Object.keys(data).sort()).toEqual(['createdAt', 'id', 'slide'])

    const narrations = service.getSnapshot({ role: 'host' }).narrations
    expect(narrations).toHaveLength(1)
    expect(narrations[0]).toMatchObject({
      id: data.id,
      source: 'mcp',
      author: '外部 AI',
      text: '我们先看预训练，再看监督微调。',
      slide: 6,
    })
    expect((service.getToolState().recentNarrations as Array<{ author: string; slide: number; text: string }>)[0]).toMatchObject({
      author: '外部 AI',
      slide: 6,
      text: '我们先看预训练，再看监督微调。',
    })
  })

  it('拒绝空白、超长、缺失或非文本讲解', async () => {
    const empty = await call('classroom_narrate', { text: '   ' })
    expect(empty).toMatchObject({ ok: false, error: '讲解内容不能为空' })

    for (const args of [{}, { text: '' }, { text: 'x'.repeat(4001) }, { text: 123 }, undefined]) {
      const invalid = await call('classroom_narrate', args)
      expect(invalid.ok).toBe(false)
      expect(invalid.error).toMatch(/^参数无效/)
    }
    expect(service.getSnapshot({ role: 'host' }).narrations).toEqual([])
  })
})

describe('classroom_open_poll / classroom_reveal_poll', () => {
  it('当前页没有配套投票时 open_poll 不传 pollId 会报错并列出可用投票', async () => {
    const result = await call('classroom_open_poll', {})
    expect(result.ok).toBe(false)
    expect(result.error).toContain('当前第 1 页没有配套投票')
    expect(result.error).toContain('poll-token')
    expect(result.error).toContain('poll-mcp')
    expect(result.error).toContain('poll-exit')
    expect(service.activePollId).toBeNull()
    expect(service.currentPage).toBe(1)
  })

  it('显式 pollId 发起投票并翻到对应页，返回值不泄露 counts/correctOption', async () => {
    const { result, data } = await expectOk<{ id: string; slide: number; question: string } & PollOptions & { status: string }>('classroom_open_poll', { pollId: 'poll-mcp' })
    expect(result.message).toContain('已发起投票')
    expect(result.message).toContain('classroom_reveal_poll')
    expect(data).toMatchObject({
      id: 'poll-mcp',
      slide: 9,
      question: POLLS[1].question,
      options: POLLS[1].options,
      status: 'open',
    })
    expect(data).not.toHaveProperty('counts')
    expect(data).not.toHaveProperty('correctOption')
    expect(service.currentPage).toBe(9)
    expect(service.activePollId).toBe('poll-mcp')
    expect(service.buildPollView('host')).toMatchObject({
      id: 'poll-mcp',
      status: 'open',
      counts: { a: 0, b: 0, c: 0, d: 0 },
      totalVotes: 0,
      correctOption: 'c',
    })
  })

  it('不传 pollId 时发起当前页配套投票', async () => {
    service.goToPage(4)
    const { result, data } = await expectOk<{ id: string; slide: number }>('classroom_open_poll', {})
    expect(result.message).toContain(POLLS[0].question)
    expect(result.message).toContain('第 4 页')
    expect(data).toMatchObject({ id: 'poll-token', slide: 4, status: 'open' })
    expect(service.currentPage).toBe(4)
    expect(service.activePollId).toBe('poll-token')
  })

  it('未知 pollId 报错并保留现有课堂状态', async () => {
    const result = await call('classroom_open_poll', { pollId: 'poll-nope' })
    expect(result.ok).toBe(false)
    expect(result.error).toContain('没有找到投票 poll-nope')
    expect(service.activePollId).toBeNull()
  })

  it('无投票时 reveal_poll 报错', async () => {
    const result = await call('classroom_reveal_poll', {})
    expect(result).toMatchObject({ ok: false, error: '当前没有进行中的投票' })
  })

  it('reveal_poll 公布票数、正确答案与解析，重复调用幂等', async () => {
    service.joinParticipant(ALICE, '小艾')
    service.joinParticipant(BOB, '小博')
    await expectOk('classroom_open_poll', { pollId: 'poll-token' })
    service.vote(ALICE, 'poll-token', 'a')
    service.vote(BOB, 'poll-token', 'b')

    const revealed = await expectOk<{
      id: string
      question: string
      options: Array<{ id: string; label: string }>
      counts: Record<string, number>
      totalVotes: number
      correctOption?: string
      explanation: string
    }>('classroom_reveal_poll', {})
    expect(revealed.result.message).toBe('已公布投票结果：共 2 票。')
    expect(revealed.data).toMatchObject({
      id: 'poll-token',
      question: POLLS[0].question,
      options: POLLS[0].options,
      counts: { a: 1, b: 1, c: 0, d: 0 },
      totalVotes: 2,
      correctOption: 'b',
      explanation: POLLS[0].explanation,
    })
    expect(service.buildPollView('student', ALICE)).toMatchObject({
      status: 'revealed',
      counts: { a: 1, b: 1, c: 0, d: 0 },
      correctOption: 'b',
      explanation: POLLS[0].explanation,
    })

    const revision = service.revision
    const again = await expectOk<typeof revealed.data>('classroom_reveal_poll', {})
    expect(again.result.message).toBe('已公布投票结果：共 2 票。')
    expect(again.data).toEqual(revealed.data)
    expect(service.revision).toBe(revision)
  })

  it('无标准答案的投票公布后不返回 correctOption', async () => {
    service.joinParticipant(ALICE, '小艾')
    await expectOk('classroom_open_poll', { pollId: 'poll-exit' })
    service.vote(ALICE, 'poll-exit', 'c')

    const { data } = await expectOk<{ counts: Record<string, number>; totalVotes: number; correctOption?: string; explanation: string }>('classroom_reveal_poll', {})
    expect(data.counts).toEqual({ a: 0, b: 0, c: 1, d: 0 })
    expect(data.totalVotes).toBe(1)
    expect(data.correctOption).toBeUndefined()
    expect(data.explanation).toBe(POLLS[2].explanation)
  })
})

describe('classroom_mark_question', () => {
  it('把问题标记为 answered / pending，并更新待回答计数', async () => {
    service.joinParticipant(ALICE, '小艾')
    const question = service.addQuestion(ALICE, '训练和微调有什么区别？')
    expect(service.getSnapshot({ role: 'host' }).pendingQuestionCount).toBe(1)

    const answered = await expectOk<{ changed: boolean }>('classroom_mark_question', {
      questionId: question.id,
      status: 'answered',
    })
    expect(answered.result.message).toBe('问题已标记为 answered。')
    expect(answered.data).toEqual({ changed: true })
    expect(service.getQuestionViews()[0]).toMatchObject({ id: question.id, status: 'answered' })
    expect(service.getSnapshot({ role: 'host' }).pendingQuestionCount).toBe(0)
    expect(service.getToolState().pendingQuestions).toEqual([])

    const again = await expectOk<{ changed: boolean }>('classroom_mark_question', {
      questionId: question.id,
      status: 'answered',
    })
    expect(again.result.message).toBe('问题已经是 answered 状态。')
    expect(again.data).toEqual({ changed: false })

    const pending = await expectOk<{ changed: boolean }>('classroom_mark_question', {
      questionId: question.id,
      status: 'pending',
    })
    expect(pending.result.message).toBe('问题已标记为 pending。')
    expect(pending.data).toEqual({ changed: true })
    expect(service.getSnapshot({ role: 'host' }).pendingQuestionCount).toBe(1)
    expect((service.getToolState().pendingQuestions as Array<{ id: string }>)[0].id).toBe(question.id)
  })

  it('未知问题、非法状态与非法参数返回错误', async () => {
    const missing = await call('classroom_mark_question', { questionId: 'q_missing', status: 'answered' })
    expect(missing).toMatchObject({ ok: false, error: '问题不存在' })

    const badStatus = await call('classroom_mark_question', { questionId: 'q_x', status: 'done' })
    expect(badStatus.ok).toBe(false)
    expect(badStatus.error).toMatch(/^参数无效：status/)

    for (const args of [{}, { questionId: 'q_x' }, { status: 'answered' }, { questionId: '', status: 'answered' }]) {
      const invalid = await call('classroom_mark_question', args)
      expect(invalid.ok).toBe(false)
      expect(invalid.error).toMatch(/^参数无效/)
    }
  })
})

describe('未知工具与错误封装', () => {
  it('未知工具返回 ok=false 而不抛出', async () => {
    expect(await executeTeachingTool(ctx, 'classroom_unknown', {})).toEqual({ ok: false, error: '未知工具：classroom_unknown' })
    expect(await executeTeachingTool(ctx, '', undefined)).toEqual({ ok: false, error: '未知工具：' })
  })

  it('tool handler 抛出的 AppError 被转换为可读错误', async () => {
    // page 99 通过 zod 的 min(1)，但会在 handler 内被 service 拒绝。
    const result = await call('classroom_go_to_slide', { page: 99 })
    expect(result).toEqual({ ok: false, error: '页码必须在 1–12 之间' })
    // 以及 handler 内抛出的 AppError 直接调用，用于验证 executeTeachingTool 的异常封装。
    expect(await executeTeachingTool(ctx, 'classroom_get_slide', { page: 99 })).toEqual({ ok: false, error: '第 99 页不存在' })
  })

  it('缺省参数（undefined）按空对象处理，可正常调用无参工具', async () => {
    const state = await executeTeachingTool(ctx, 'classroom_get_state', undefined)
    expect(state.ok).toBe(true)
    const list = await executeTeachingTool(ctx, 'classroom_list_slides', undefined)
    expect(list.ok).toBe(true)
    expect(list.data).toHaveLength(12)
  })
})
