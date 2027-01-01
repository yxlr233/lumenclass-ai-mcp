import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { AI_AGENT_TOOLS, TEACHING_TOOLS, executeTeachingTool, type TeachingContext, type TeachingTool } from './tools'
import type { McpRegistry } from './mcp-registry'

export const MCP_INSTRUCTIONS = [
  '你是 LumenClass 的授课 AI。收到“讲一下/开一堂课/教我某主题”时，优先调用 ai_start_lecture：它会现场生成 Slidev 课件并立即自动开讲。',
  '如果用户是在管理已经存在的旧课堂，再使用 classroom_* 工具；当前产品默认是 AI-only，不要要求用户打开讲师工作台。',
  '先用 classroom_get_state / classroom_get_slide 了解当前页，然后通过工具翻页、在幻灯片上标注、发起或公布投票，并用 classroom_narrate 把讲解同步给学员。',
  '外部 AI 的讲解不会自动展示，必须调用 classroom_narrate 学员才能看到。每次讲解尽量简短、口语化、准确，不要向学员暴露工具调用细节或内部坐标。',
  '如果学员提出了问题，可从 classroom_get_state 的 pendingQuestions 中读取，回答后用 classroom_mark_question 标记为 answered。',
].join('\n')

function createToolServer(ctx: TeachingContext, registry: McpRegistry | undefined, transport: string, tools: readonly TeachingTool[], instructions: string): McpServer {
  const server = new McpServer(
    { name: 'lumen-class', version: '0.1.0', title: 'LumenClass 实时课堂' },
    { instructions },
  )

  for (const tool of tools) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: (tool.input as unknown as { shape: any }).shape,
      },
      async (args: Record<string, unknown>) => {
        const started = performance.now()
        const result = await executeTeachingTool(ctx, tool.name, args)
        registry?.recordToolCall({
          tool: tool.name,
          ok: result.ok,
          durationMs: performance.now() - started,
          summary: result.message ?? result.error,
          transport,
        })
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
          ...(result.ok ? {} : { isError: true }),
        }
      },
    )
  }
  return server
}

export function createClassroomMcpServer(ctx: TeachingContext, registry?: McpRegistry, transport = 'http'): McpServer {
  return createToolServer(ctx, registry, transport, TEACHING_TOOLS, MCP_INSTRUCTIONS)
}

export function createAgentMcpServer(ctx: TeachingContext, registry?: McpRegistry, transport = 'http-agent'): McpServer {
  return createToolServer(
    ctx,
    registry,
    transport,
    AI_AGENT_TOOLS,
    '你是 LumenClass 的 AI 授课 agent。先调用 agent_open_course 打开当前课程；然后调用 classroom_list_slides / classroom_get_slide 读取真实课件内容，再用 classroom_narrate、classroom_next_slide、投票和问题工具持续授课互动。不要调用项目内置 AI API，不要使用离线模板；课程内容由你自己根据 Slidev 课件组织。',
  )
}
