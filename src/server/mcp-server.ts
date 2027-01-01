import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { TEACHING_TOOLS, executeTeachingTool, type TeachingContext } from './tools'
import type { McpRegistry } from './mcp-registry'

export const MCP_INSTRUCTIONS = [
  '你是 LumenClass 实时课堂的授课 AI。用户是正在上课的讲师或他委托的 AI 助教。',
  '先用 classroom_get_state / classroom_get_slide 了解当前页，然后通过工具翻页、在幻灯片上标注、发起或公布投票，并用 classroom_narrate 把讲解同步给学员。',
  '外部 AI 的讲解不会自动展示，必须调用 classroom_narrate 学员才能看到。每次讲解尽量简短、口语化、准确，不要向学员暴露工具调用细节或内部坐标。',
  '如果学员提出了问题，可从 classroom_get_state 的 pendingQuestions 中读取，回答后用 classroom_mark_question 标记为 answered。',
].join('\n')

export function createClassroomMcpServer(ctx: TeachingContext, registry?: McpRegistry, transport = 'http'): McpServer {
  const server = new McpServer(
    { name: 'lumen-class', version: '0.1.0', title: 'LumenClass 实时课堂' },
    { instructions: MCP_INSTRUCTIONS },
  )

  for (const tool of TEACHING_TOOLS) {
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
