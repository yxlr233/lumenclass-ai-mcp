import { z } from 'zod'
import type { TeachingToolInfo } from '../../shared/types'
import type { ClassroomService, Presence, SnapshotOptions } from './classroom'
import { POLLS, SLIDES_META, getPollForSlide } from './course-data'
import type { CourseRepository } from './course'
import type { AiLectureService } from './ai-lecture'
import { AppError } from './errors'

export interface TeachingContext {
  service: ClassroomService
  course: CourseRepository
  getPresence: () => Presence
  buildHostSnapshot?: () => ReturnType<ClassroomService['getSnapshot']>
  aiLectures?: AiLectureService
  publicUrl?: string
  roomId?: string
}

export interface ToolResult {
  ok: boolean
  message?: string
  error?: string
  data?: unknown
  [key: string]: unknown
}

export interface TeachingTool<T extends z.ZodType = z.ZodType> {
  name: string
  title: string
  description: string
  input: T
  handler: (args: z.infer<T>, ctx: TeachingContext) => ToolResult | Promise<ToolResult>
}

function defineTool<T extends z.ZodType>(tool: TeachingTool<T>): TeachingTool {
  return tool as unknown as TeachingTool
}

const pageSchema = z.number().int().min(1).describe('1 起始的幻灯片页码')
const colorSchema = z.enum(['amber', 'coral', 'mint', 'sky', 'ink']).describe('标注颜色')

const empty = z.object({})

const tools: TeachingTool[] = [
  defineTool({
    name: 'ai_start_lecture',
    title: '交给 AI 立即开讲',
    description: '把一个主题直接交给 LumenClass：现场生成 Slidev 课件并自动开始 AI 授课。适合 agent 接到用户请求后调用一次完成开课，不需要讲师工作台或手动翻页。',
    input: z.object({
      topic: z.string().min(2).max(80).describe('要讲的主题或用户想学的一句话'),
      audience: z.string().max(40).optional().describe('面向谁讲，默认零基础学习者'),
      level: z.string().max(30).optional().describe('难度，默认零基础入门'),
    }),
    handler: async (args, ctx) => {
      if (!ctx.aiLectures)
        return { ok: false, error: 'AI-only 课堂服务未启用' }
      const lecture = await ctx.aiLectures.create({
        topic: args.topic.trim().slice(0, 40),
        audience: args.audience?.trim() || '对这个世界保持好奇的学习者',
        level: args.level?.trim() || '零基础入门',
      })
      const base = ctx.publicUrl ?? ''
      return {
        ok: true,
        message: `已为「${lecture.title}」生成课件并立即开讲。`,
        data: {
          lecture,
          url: `${base}/lecture/${encodeURIComponent(lecture.id)}`,
          events: `${base}/api/ai/lectures/${encodeURIComponent(lecture.id)}/events`,
        },
      }
    },
  }),
  defineTool({
    name: 'ai_lecture_status',
    title: '读取 AI 课堂状态',
    description: '读取通过 ai_start_lecture 创建的课堂状态、当前页、自动讲解文本和目录。',
    input: z.object({ lectureId: z.string().min(1).describe('ai_start_lecture 返回的 lecture.id') }),
    handler: (args, ctx) => {
      if (!ctx.aiLectures)
        return { ok: false, error: 'AI-only 课堂服务未启用' }
      return { ok: true, data: ctx.aiLectures.get(args.lectureId) }
    },
  }),
  defineTool({
    name: 'ai_replay_lecture',
    title: '重新开讲 AI 课堂',
    description: '让指定 AI 课堂从第一页重新自动授课。',
    input: z.object({ lectureId: z.string().min(1).describe('ai_start_lecture 返回的 lecture.id') }),
    handler: (args, ctx) => {
      if (!ctx.aiLectures)
        return { ok: false, error: 'AI-only 课堂服务未启用' }
      return { ok: true, message: 'AI 已从第一页重新开讲。', data: ctx.aiLectures.play(args.lectureId) }
    },
  }),
  defineTool({
    name: 'classroom_get_state',
    title: '读取课堂状态',
    description: '读取实时课堂状态：当前页与标题、当前页摘要和要点、进行中的投票与票数、学员的待回答问题、在线人数。开始教学前先调用它了解现场。',
    input: empty,
    handler: (_args, ctx) => ({
      ok: true,
      data: ctx.service.getToolState(ctx.getPresence()),
    }),
  }),
  defineTool({
    name: 'classroom_list_slides',
    title: '查看课程目录',
    description: '列出全部 Slidev 幻灯片的页码、标题、所属章节、摘要和预计时长。',
    input: empty,
    handler: (_args, ctx) => ({
      ok: true,
      data: ctx.course.getOutline(),
    }),
  }),
  defineTool({
    name: 'classroom_get_slide',
    title: '读取幻灯片内容',
    description: '读取指定页的完整 Slidev Markdown 正文、讲师备注、摘要、要点，以及该页配套的投票（如有）。不传 page 时读取当前页。',
    input: z.object({
      page: pageSchema.optional(),
    }),
    handler: (args, ctx) => {
      const page = args.page ?? ctx.service.currentPage
      const slide = ctx.course.getSlide(page)
      if (!slide)
        throw new AppError(`第 ${page} 页不存在`, { status: 404, code: 'SLIDE_NOT_FOUND' })
      const poll = POLLS.find(p => p.id === slide.pollId)
      return {
        ok: true,
        data: {
          ...slide,
          ...(poll ? { poll: { id: poll.id, question: poll.question, options: poll.options } } : {}),
        },
      }
    },
  }),
  defineTool({
    name: 'classroom_go_to_slide',
    title: '翻到指定页',
    description: '把实时课堂（讲师端、学员端和所有 Slidev 预览）同步翻到指定页码。',
    input: z.object({ page: pageSchema }),
    handler: (args, ctx) => {
      const result = ctx.service.goToPage(args.page, 'mcp')
      return {
        ok: true,
        message: result.changed ? `已翻到第 ${result.page} 页。` : `课堂已经在第 ${result.page} 页。`,
        data: { ...result, title: SLIDES_META[result.page - 1]?.title },
      }
    },
  }),
  defineTool({
    name: 'classroom_next_slide',
    title: '翻到下一页',
    description: '向后翻一页或多页。到达最后一页时保持在末页并返回提示。',
    input: z.object({
      step: z.number().int().min(1).max(20).optional().describe('向后翻几页，默认 1'),
    }),
    handler: (args, ctx) => {
      const result = ctx.service.next(args.step ?? 1, 'mcp')
      return {
        ok: true,
        message: result.boundary === 'end' ? `已经在最后一页（第 ${result.page} 页）。` : `已翻到第 ${result.page} 页。`,
        data: { ...result, title: SLIDES_META[result.page - 1]?.title },
      }
    },
  }),
  defineTool({
    name: 'classroom_prev_slide',
    title: '翻到上一页',
    description: '向前翻一页或多页。到达第一页时保持在首页并返回提示。',
    input: z.object({
      step: z.number().int().min(1).max(20).optional().describe('向前翻几页，默认 1'),
    }),
    handler: (args, ctx) => {
      const result = ctx.service.prev(args.step ?? 1, 'mcp')
      return {
        ok: true,
        message: result.boundary === 'start' ? `已经在第一页（第 ${result.page} 页）。` : `已回到第 ${result.page} 页。`,
        data: { ...result, title: SLIDES_META[result.page - 1]?.title },
      }
    },
  }),
  defineTool({
    name: 'classroom_add_annotation',
    title: '添加标注',
    description: [
      '在当前页叠加实时标注（学员端立即看到）。所有坐标都是相对 16:9 幻灯片的 0–1 归一化值，原点在左上角。',
      'kind="highlight"：需要 rect（x,y,w,h）和可选 label、color，用于圈出重点区域；',
      'kind="pen"：需要 points（至少 2 个 {x,y}，最多 500 个），用于手绘下划线或箭头；',
      'kind="text"：需要 x、y 和 text（≤90 字），在画面上贴一张文字便签。',
      '不传 page 时标注当前页。建议每次最多 1–2 个标注，保持画面干净。',
    ].join('\n'),
    input: z.object({
      kind: z.enum(['highlight', 'pen', 'text']).describe('标注类型'),
      page: pageSchema.optional(),
      color: colorSchema.optional(),
      rect: z.object({
        x: z.number().describe('左边界 0–1'),
        y: z.number().describe('上边界 0–1'),
        w: z.number().describe('宽度 0–1'),
        h: z.number().describe('高度 0–1'),
      }).optional(),
      points: z.array(z.object({ x: z.number(), y: z.number() })).max(500).optional(),
      label: z.string().max(60).optional(),
      x: z.number().min(0).max(1).optional(),
      y: z.number().min(0).max(1).optional(),
      text: z.string().max(90).optional(),
    }),
    handler: (args, ctx) => {
      const annotation = ctx.service.addAnnotation({
        kind: args.kind,
        page: args.page,
        color: args.color,
        rect: args.rect,
        points: args.points,
        label: args.label,
        x: args.x,
        y: args.y,
        text: args.text,
      }, 'mcp')
      return {
        ok: true,
        message: `已在第 ${annotation.page} 页添加 ${annotation.kind} 标注。`,
        data: annotation,
      }
    },
  }),
  defineTool({
    name: 'classroom_clear_annotations',
    title: '清除标注',
    description: '清除课堂标注。默认清除当前页；传 page 清除指定页；传 all=true 清除所有页。',
    input: z.object({
      page: pageSchema.optional(),
      all: z.boolean().optional().describe('true 表示清除全部页面的标注'),
    }),
    handler: (args, ctx) => {
      const result = ctx.service.clearAnnotations({ page: args.page, all: args.all }, 'mcp')
      return {
        ok: true,
        message: result.removed > 0 ? `已清除 ${result.removed} 个标注。` : '当前没有需要清除的标注。',
        data: result,
      }
    },
  }),
  defineTool({
    name: 'classroom_narrate',
    title: '向学员实时讲解',
    description: '把一段讲解同步到学员端的“AI 讲解”实时字幕，并保存到课堂实录。可以多次调用：先翻页/标注，再调用本工具讲解。面向学员，使用清晰、口语化的中文，单次建议 80–450 字，不要提及工具名称或内部坐标。',
    input: z.object({
      text: z.string().min(1).max(4000).describe('要展示给学员的讲解正文'),
    }),
    handler: (args, ctx) => {
      const narration = ctx.service.addNarration({
        source: 'mcp',
        author: '外部 AI',
        text: args.text,
      })
      return {
        ok: true,
        message: `讲解已同步到学员端（第 ${narration.slide} 页）。`,
        data: { id: narration.id, slide: narration.slide, createdAt: narration.createdAt },
      }
    },
  }),
  defineTool({
    name: 'classroom_open_poll',
    title: '发起随堂投票',
    description: `向学员发起一道已准备好的随堂投票，课堂会自动翻到对应页。可用投票：${POLLS.map(p => `${p.id}（第 ${p.slide} 页：${p.question}）`).join('；')}。不传 pollId 时使用当前页配套的投票。`,
    input: z.object({
      pollId: z.string().optional().describe('投票 ID，例如 poll-token、poll-mcp、poll-exit'),
    }),
    handler: (args, ctx) => {
      let pollId = args.pollId
      if (!pollId) {
        const matching = getPollForSlide(ctx.service.currentPage)
        if (!matching) {
          throw new AppError(`当前第 ${ctx.service.currentPage} 页没有配套投票。请先从以下投票中选择 pollId：${POLLS.map(p => `${p.id}（第 ${p.slide} 页）`).join('、')}`, { code: 'NO_POLL_FOR_SLIDE' })
        }
        pollId = matching.id
      }
      const result = ctx.service.openPoll(pollId, 'mcp')
      return {
        ok: true,
        message: `已发起投票「${result.poll.question}」，课堂位于第 ${result.poll.slide} 页。等学员作答后，可调用 classroom_reveal_poll 公布结果。`,
        data: {
          id: result.poll.id,
          slide: result.poll.slide,
          question: result.poll.question,
          options: result.poll.options,
          status: 'open',
        },
      }
    },
  }),
  defineTool({
    name: 'classroom_reveal_poll',
    title: '公布投票结果',
    description: '截止当前投票并向所有人公布各选项票数、正确答案和解析。',
    input: empty,
    handler: (_args, ctx) => {
      ctx.service.revealPoll('mcp')
      const poll = ctx.service.buildPollView('host')
      if (!poll)
        throw new AppError('当前没有进行中的投票', { code: 'NO_ACTIVE_POLL' })
      return {
        ok: true,
        message: `已公布投票结果：共 ${poll.totalVotes} 票。`,
        data: {
          id: poll.id,
          question: poll.question,
          options: poll.options,
          counts: poll.counts,
          totalVotes: poll.totalVotes,
          correctOption: poll.correctOption,
          explanation: poll.explanation,
        },
      }
    },
  }),
  defineTool({
    name: 'classroom_mark_question',
    title: '标记学员问题',
    description: '把学员问题标记为已回答（answered）或重新标记为待回答（pending）。配合 classroom_get_state 中的 pendingQuestions 使用。',
    input: z.object({
      questionId: z.string().min(1),
      status: z.enum(['answered', 'pending']),
    }),
    handler: (args, ctx) => {
      const result = ctx.service.setQuestionStatus(args.questionId, args.status, 'mcp')
      return {
        ok: true,
        message: result.changed ? `问题已标记为 ${args.status}。` : `问题已经是 ${args.status} 状态。`,
        data: result,
      }
    },
  }),
]

// Keep the legacy classroom tool registry stable for existing MCP clients and
// tests. Agent-first launch tools live on the dedicated /mcp/agent endpoint.
export const TEACHING_TOOLS: readonly TeachingTool[] = tools.slice(3)

const agentOpenCourseTool = defineTool({
  name: 'agent_open_course',
  title: '打开课程并交给 Agent 授课',
  description: '不调用项目内置 AI API，也不使用离线模板。重置并打开当前 Slidev 课程，把课程目录和课堂地址交给外部 MCP agent；之后由 agent 自己读取幻灯片、组织讲解、翻页和互动。',
  input: empty,
  handler: (_args, ctx) => {
    ctx.service.reset('mcp-agent')
    const base = ctx.publicUrl ?? ''
    const room = ctx.roomId ?? ctx.service.roomId
    return {
      ok: true,
      message: '课程已打开。请继续调用 classroom_list_slides / classroom_get_slide，然后用 classroom_narrate、classroom_next_slide 与学员互动；本流程不使用项目 AI API。',
      data: {
        course: ctx.course.getInfo(),
        outline: ctx.course.getOutline(),
        roomId: room,
        deckUrl: `${base}/deck/?room=${encodeURIComponent(room)}`,
        classroomUrl: `${base}/live?room=${encodeURIComponent(room)}`,
      },
    }
  },
})

export const AI_AGENT_TOOLS: readonly TeachingTool[] = [agentOpenCourseTool, ...TEACHING_TOOLS]

export function getTeachingToolInfos(): TeachingToolInfo[] {
  return TEACHING_TOOLS.map(t => ({ name: t.name, title: t.title, description: t.description }))
}

export async function executeTeachingTool(ctx: TeachingContext, name: string, rawArgs: unknown): Promise<ToolResult> {
  const tool = [...AI_AGENT_TOOLS, ...TEACHING_TOOLS].find(t => t.name === name)
  if (!tool)
    return { ok: false, error: `未知工具：${name}` }
  try {
    const parsed = tool.input.safeParse(rawArgs ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      const path = issue?.path.length ? `${issue.path.join('.')}: ` : ''
      return { ok: false, error: `参数无效：${path}${issue?.message ?? '不符合工具定义'}` }
    }
    return await tool.handler(parsed.data, ctx)
  }
  catch (error) {
    if (error instanceof AppError)
      return { ok: false, error: error.message }
    console.error(`[lumen] Tool ${name} failed:`, error)
    return { ok: false, error: '工具执行时出现内部错误' }
  }
}

/** OpenAI Chat Completions compatible function-calling schema. */
export function buildOpenAiTools(options: { exclude?: string[] } = {}): Array<{ type: 'function'; function: { name: string; description: string; parameters: Record<string, unknown> } }> {
  return TEACHING_TOOLS.filter(tool => !options.exclude?.includes(tool.name)).map((tool) => {
    const schema = z.toJSONSchema(tool.input) as Record<string, unknown>
    delete schema.$schema
    return {
      type: 'function' as const,
      function: {
        name: tool.name,
        description: `${tool.title}：${tool.description}`,
        parameters: schema,
      },
    }
  })
}

/** Helper for the system prompt so the model knows how many slides exist. */
export function getCoursePromptContext(): string {
  return SLIDES_META.map(s => `${s.index}. ${s.title}（${s.section}）`).join('\n')
}

export type HostSnapshotBuilder = (options: SnapshotOptions) => ReturnType<ClassroomService['getSnapshot']>
