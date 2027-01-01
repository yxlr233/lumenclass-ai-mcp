import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import type { IntegrationInfo, PublicOverview, RoomSnapshot } from '../shared/types'
import { SLIDES_META } from '../src/server/course-data'
import { TEACHING_TOOLS } from '../src/server/tools'
import { TEST_ROOM_ID, startTestRuntime, type TestRuntime } from './helpers'

let harness: TestRuntime

const MCP_JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Accept': 'application/json, text/event-stream',
}

function initializeBody(clientName = 'raw-http-test') {
  return JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: clientName, version: '1.0.0' },
    },
  })
}

async function readJson<T>(response: Response): Promise<T> {
  return await response.json() as T
}

beforeAll(async () => {
  harness = await startTestRuntime()
}, 30_000)

beforeEach(() => {
  harness.runtime.service.reset('test')
})

afterAll(async () => {
  await harness.dispose()
}, 30_000)

describe('公开接口与安全响应头', () => {
  it('GET /api/health 无需鉴权并声明 12 个 MCP 教学工具', async () => {
    const response = await fetch(`${harness.baseUrl}/api/health`)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('referrer-policy')).toBe('same-origin')
    expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN')
    expect(response.headers.get('x-powered-by')).toBeNull()

    const body = await readJson<{ ok: boolean; name: string; time: string; mcpTools: number }>(response)
    expect(body).toMatchObject({ ok: true, name: 'lumen-class', mcpTools: 12 })
    expect(Number.isNaN(Date.parse(body.time))).toBe(false)
  })

  it('GET /api/public/overview 无需鉴权并暴露课堂公开状态', async () => {
    const response = await fetch(`${harness.baseUrl}/api/public/overview`)
    expect(response.status).toBe(200)
    const body = await readJson<PublicOverview>(response)
    expect(body).toMatchObject({
      roomId: TEST_ROOM_ID,
      currentPage: 1,
      totalSlides: 12,
      currentTitle: '从 Token 到 Agent',
      onlineCount: 0,
      hostOnline: false,
      deckOnline: false,
      live: false,
    })
    expect(body.course.title).toBe('从 Token 到 Agent')
    expect(body.course.slides).toHaveLength(12)
    expect(body.course.totalSlides).toBe(12)
    expect(Number.isNaN(Date.parse(body.startedAt))).toBe(false)
  })

  it('未知 /api 路径返回 404 JSON', async () => {
    const response = await fetch(`${harness.baseUrl}/api/does-not-exist`)
    expect(response.status).toBe(404)
    expect(await readJson(response)).toEqual({ error: 'API 不存在' })
  })
})

describe('讲师 API 鉴权（x-host-key）', () => {
  it('GET /api/host/snapshot 缺少或错误 x-host-key 时返回 401', async () => {
    const cases: Array<Record<string, string>> = [
      {},
      { 'x-host-key': '' },
      { 'x-host-key': 'wrong-key' },
      { 'x-host-key': 'wrong-key-with-a-very-different-length-0000' },
      // MCP token 不能当讲师密钥使用。
      { 'x-host-key': harness.mcpToken },
      { 'authorization': `Bearer ${harness.hostKey}` },
    ]
    for (const headers of cases) {
      const response = await fetch(`${harness.baseUrl}/api/host/snapshot`, { headers })
      expect(response.status, JSON.stringify(headers)).toBe(401)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(await readJson(response)).toEqual({ error: '讲师密钥不正确或缺失' })
    }
  })

  it('正确的 x-host-key 可以读取 host 快照（含 aiMessages，学生不可见）', async () => {
    const response = await fetch(`${harness.baseUrl}/api/host/snapshot`, {
      headers: { 'x-host-key': harness.hostKey },
    })
    expect(response.status).toBe(200)
    const snapshot = await readJson<RoomSnapshot>(response)
    expect(snapshot).toMatchObject({
      roomId: TEST_ROOM_ID,
      page: 1,
      totalSlides: 12,
      annotations: [],
      questions: [],
      pendingQuestionCount: 0,
      poll: null,
      narrations: [],
      participants: [],
      onlineCount: 0,
      handCount: 0,
      hostOnline: false,
      deckOnline: false,
    })
    expect(snapshot.revision).toBe(harness.runtime.service.revision)
    expect(Array.isArray(snapshot.aiMessages)).toBe(true)
    expect(snapshot.aiMessages).toEqual([])
  })

  it('讲师写操作同样必须带 x-host-key，401 时不改变状态', async () => {
    const advance = await fetch(`${harness.baseUrl}/api/host/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-host-key': harness.hostKey },
      body: JSON.stringify({ action: 'go', page: 5 }),
    })
    expect(advance.status).toBe(200)
    expect(await readJson(advance)).toEqual({ ok: true, page: 5, changed: true })

    const noKey = await fetch(`${harness.baseUrl}/api/host/room/reset`, { method: 'POST' })
    expect(noKey.status).toBe(401)
    expect(await readJson(noKey)).toEqual({ error: '讲师密钥不正确或缺失' })
    expect(harness.runtime.service.currentPage).toBe(5)

    const wrongKey = await fetch(`${harness.baseUrl}/api/host/room/reset`, {
      method: 'POST',
      headers: { 'x-host-key': 'not-the-key' },
    })
    expect(wrongKey.status).toBe(401)
    expect(harness.runtime.service.currentPage).toBe(5)

    const reset = await fetch(`${harness.baseUrl}/api/host/room/reset`, {
      method: 'POST',
      headers: { 'x-host-key': harness.hostKey },
    })
    expect(reset.status).toBe(200)
    expect(await readJson(reset)).toEqual({ ok: true })
    expect(harness.runtime.service.currentPage).toBe(1)
  })

  it('GET /api/host/integration 需要讲师密钥', async () => {
    const unauthorized = await fetch(`${harness.baseUrl}/api/host/integration`)
    expect(unauthorized.status).toBe(401)
    const authorized = await fetch(`${harness.baseUrl}/api/host/integration`, {
      headers: { 'x-host-key': harness.hostKey },
    })
    expect(authorized.status).toBe(200)
    const info = await readJson<IntegrationInfo>(authorized)
    expect(info.roomId).toBe(TEST_ROOM_ID)
    expect(info.mcp.tools).toHaveLength(12)
    expect(info.mcp.token).toBe(harness.mcpToken)
    expect(info.mcp.httpUrl).toBe(`${harness.baseUrl}/mcp`)
    expect(info.mcp.stdioBuilt).toBe(false)
    expect(info.ai.mode).toBe('demo')
    expect(info.ai.hasKey).toBe(false)
  })

  it('POST /api/host/ai/chat 需要讲师密钥', async () => {
    const response = await fetch(`${harness.baseUrl}/api/host/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '你好' }),
    })
    expect(response.status).toBe(401)
    expect(await readJson(response)).toEqual({ error: '讲师密钥不正确或缺失' })
  })
})

describe('讲师 API 工作流（REST）', () => {
  it('GET /api/host/course 返回 12 页课程、fixture 正文与 3 道投票', async () => {
    const response = await fetch(`${harness.baseUrl}/api/host/course`, {
      headers: { 'x-host-key': harness.hostKey },
    })
    expect(response.status).toBe(200)
    const body = await readJson<{
      course: { title: string; totalSlides: number; slides: unknown[] }
      slides: Array<{ index: number; title: string; body: string; notes: string; pollId?: string }>
      polls: Array<{ id: string; slide: number }>
    }>(response)
    expect(body.course.title).toBe('从 Token 到 Agent')
    expect(body.course.totalSlides).toBe(12)
    expect(body.course.slides).toHaveLength(12)
    expect(body.slides).toHaveLength(12)
    expect(body.slides[3]).toMatchObject({ index: 4, title: '本质：一场下一个词的接龙', pollId: 'poll-token' })
    expect(body.slides[3].body).toContain('第 4 页测试正文')
    expect(body.slides[3].notes).toContain('第 4 页讲师备注')
    expect(body.polls.map(p => p.id)).toEqual(['poll-token', 'poll-mcp', 'poll-exit'])
  })

  it('POST /api/host/control 支持 next/prev/go，并对非法参数返回 400', async () => {
    const post = (body: unknown) => fetch(`${harness.baseUrl}/api/host/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-host-key': harness.hostKey },
      body: JSON.stringify(body),
    })

    const next = await post({ action: 'next' })
    expect(next.status).toBe(200)
    expect(await readJson(next)).toEqual({ ok: true, page: 2, changed: true })

    const next2 = await post({ action: 'next', step: 3 })
    expect(await readJson(next2)).toEqual({ ok: true, page: 5, changed: true })

    const prev = await post({ action: 'prev' })
    expect(await readJson(prev)).toEqual({ ok: true, page: 4, changed: true })

    const go = await post({ action: 'go', page: 9 })
    expect(await readJson(go)).toEqual({ ok: true, page: 9, changed: true })

    const same = await post({ action: 'go', page: 9 })
    expect(await readJson(same)).toEqual({ ok: true, page: 9, changed: false })

    const outOfRange = await post({ action: 'go', page: 0 })
    expect(outOfRange.status).toBe(400)
    expect(await readJson(outOfRange)).toMatchObject({ error: '页码必须在 1–12 之间', code: 'INVALID_PAGE' })

    const beyond = await post({ action: 'go', page: 13 })
    expect(beyond.status).toBe(400)
    expect(await readJson(beyond)).toMatchObject({ error: '页码必须在 1–12 之间', code: 'INVALID_PAGE' })

    const nonInteger = await post({ action: 'go', page: '5' })
    expect(nonInteger.status).toBe(400)
    expect(await readJson(nonInteger)).toMatchObject({ error: 'page 必须是整数', code: 'BAD_REQUEST' })

    const badAction = await post({ action: 'jump' })
    expect(badAction.status).toBe(400)
    expect(await readJson(badAction)).toMatchObject({ error: 'action 仅支持 next、prev、go', code: 'BAD_REQUEST' })

    expect(harness.runtime.service.currentPage).toBe(9)
  })

  it('非法 JSON 请求体返回 400 而不是 500', async () => {
    const response = await fetch(`${harness.baseUrl}/api/host/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-host-key': harness.hostKey },
      body: '{"action": ',
    })
    expect(response.status).toBe(400)
    expect(await readJson(response)).toEqual({ error: '请求体不是有效的 JSON' })
  })

  it('标注 → 投票 → 公布 → 标记问题 → 重置 的 REST 流程', async () => {
    const headers = { 'Content-Type': 'application/json', 'x-host-key': harness.hostKey }
    const post = (pathname: string, body: unknown) =>
      fetch(`${harness.baseUrl}${pathname}`, { method: 'POST', headers, body: JSON.stringify(body) })

    const annotation = await post('/api/host/annotations', {
      kind: 'highlight',
      page: 1,
      rect: { x: 0.1, y: 0.2, w: 0.3, h: 0.2 },
      label: '重点',
    })
    expect(annotation.status).toBe(201)
    const annotationBody = await readJson<{ ok: boolean; annotation: { kind: string; page: number; source: string; rect: unknown } }>(annotation)
    expect(annotationBody).toMatchObject({
      ok: true,
      annotation: { kind: 'highlight', page: 1, source: 'host', rect: { x: 0.1, y: 0.2, w: 0.3, h: 0.2 } },
    })

    const opened = await post('/api/host/polls/open', { pollId: 'poll-token' })
    expect(opened.status).toBe(200)
    expect(await readJson(opened)).toEqual({ ok: true, pollId: 'poll-token', page: 4 })
    expect(harness.runtime.service.currentPage).toBe(4)
    expect(harness.runtime.service.activePollId).toBe('poll-token')

    // 准备投票与问题（通过 service 直接加入学员；REST 没有加入学员接口）。
    harness.runtime.service.joinParticipant('stu_rest001', '小艾')
    harness.runtime.service.vote('stu_rest001', 'poll-token', 'b')
    const question = harness.runtime.service.addQuestion('stu_rest001', 'REST 流程中的问题')

    const revealed = await post('/api/host/polls/reveal', {})
    expect(revealed.status).toBe(200)
    expect(await readJson(revealed)).toEqual({ ok: true, revealed: true })
    const revealedAgain = await post('/api/host/polls/reveal', {})
    expect(await readJson(revealedAgain)).toEqual({ ok: true, revealed: false })

    const patched = await fetch(`${harness.baseUrl}/api/host/questions/${question.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status: 'answered' }),
    })
    expect(patched.status).toBe(200)
    expect(await readJson(patched)).toEqual({ ok: true, changed: true })

    const badStatus = await fetch(`${harness.baseUrl}/api/host/questions/${question.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status: 'done' }),
    })
    expect(badStatus.status).toBe(400)
    expect(await readJson(badStatus)).toMatchObject({ error: 'status 仅支持 pending 或 answered', code: 'BAD_REQUEST' })

    const snapshot = await fetch(`${harness.baseUrl}/api/host/snapshot`, {
      headers: { 'x-host-key': harness.hostKey },
    })
    const snapshotBody = await readJson<RoomSnapshot>(snapshot)
    expect(snapshotBody.page).toBe(4)
    expect(snapshotBody.annotations).toHaveLength(1)
    expect(snapshotBody.questions[0]).toMatchObject({ id: question.id, status: 'answered', upvotes: 0 })
    expect(snapshotBody.pendingQuestionCount).toBe(0)
    expect(snapshotBody.poll).toMatchObject({
      id: 'poll-token',
      status: 'revealed',
      counts: { a: 0, b: 1, c: 0, d: 0 },
      correctOption: 'b',
    })
    expect(snapshotBody.narrations).toEqual([])

    const cleared = await post('/api/host/annotations/clear', { all: true })
    expect(cleared.status).toBe(200)
    expect(await readJson(cleared)).toEqual({ ok: true, removed: 1 })

    const reset = await post('/api/host/room/reset', {})
    expect(await readJson(reset)).toEqual({ ok: true })
    expect(harness.runtime.service.currentPage).toBe(1)
    expect(harness.runtime.service.getQuestionViews()).toEqual([])
    expect(harness.runtime.service.activePollId).toBeNull()
    expect(harness.runtime.service.getSnapshot({ role: 'host' }).annotations).toEqual([])
  })
})

describe('MCP 鉴权（Bearer / token 查询参数）', () => {
  it('POST /mcp 无 token → 401，并返回 WWW-Authenticate 与 JSON-RPC 错误', async () => {
    const response = await fetch(`${harness.baseUrl}/mcp`, {
      method: 'POST',
      headers: MCP_JSON_HEADERS,
      body: initializeBody(),
    })
    expect(response.status).toBe(401)
    expect(response.headers.get('www-authenticate')).toBe('Bearer realm="LumenClass MCP"')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await readJson(response)).toEqual({
      jsonrpc: '2.0',
      error: { code: -32001, message: 'Unauthorized: provide Authorization: Bearer <MCP_TOKEN>' },
      id: null,
    })
  })

  it('POST /mcp 错误 token（含 host key 冒用）→ 401 且不记录 MCP 客户端', async () => {
    const cases: Array<Record<string, string>> = [
      { Authorization: 'Bearer wrong-token' },
      { Authorization: `Bearer ${harness.hostKey}` },
      { Authorization: `Basic ${Buffer.from('user:pass').toString('base64')}` },
      { Authorization: 'Bearer ' },
    ]
    for (const headers of cases) {
      const response = await fetch(`${harness.baseUrl}/mcp`, {
        method: 'POST',
        headers: { ...MCP_JSON_HEADERS, ...headers },
        body: initializeBody('intruder-client'),
      })
      expect(response.status, JSON.stringify(headers)).toBe(401)
      expect((await readJson<{ error: { code: number } }>(response)).error.code).toBe(-32001)
    }
    expect(harness.runtime.registry.getClients().some(c => c.name === 'intruder-client')).toBe(false)
    expect(harness.runtime.registry.getActivity()).toEqual([])
  })

  it('POST /mcp?token= 错误值 → 401，正确值可进入 MCP 处理', async () => {
    const bad = await fetch(`${harness.baseUrl}/mcp?token=wrong-query-token`, {
      method: 'POST',
      headers: MCP_JSON_HEADERS,
      body: initializeBody('query-token-client'),
    })
    expect(bad.status).toBe(401)
    expect(harness.runtime.registry.getClients().some(c => c.name === 'query-token-client')).toBe(false)

    const good = await fetch(`${harness.baseUrl}/mcp?token=${encodeURIComponent(harness.mcpToken)}`, {
      method: 'POST',
      headers: MCP_JSON_HEADERS,
      body: initializeBody('query-token-client'),
    })
    expect(good.status).toBe(200)
    const body = await readJson<{ jsonrpc: string; id: number; result?: { serverInfo?: { name: string } } }>(good)
    expect(body).toMatchObject({ jsonrpc: '2.0', id: 1 })
    expect(body.result?.serverInfo?.name).toBe('lumen-class')
  })

  it('GET/DELETE /mcp 无 token → 401；正确 token → 405 Allow: POST', async () => {
    for (const method of ['GET', 'DELETE']) {
      const unauthorized = await fetch(`${harness.baseUrl}/mcp`, { method })
      expect(unauthorized.status, `${method} 无 token`).toBe(401)
      expect((await readJson<{ error: { code: number } }>(unauthorized)).error.code).toBe(-32001)

      const wrong = await fetch(`${harness.baseUrl}/mcp`, {
        method,
        headers: { Authorization: 'Bearer wrong-token' },
      })
      expect(wrong.status, `${method} 错误 token`).toBe(401)

      const notAllowed = await fetch(`${harness.baseUrl}/mcp`, {
        method,
        headers: { Authorization: `Bearer ${harness.mcpToken}` },
      })
      expect(notAllowed.status, `${method} 正确 token`).toBe(405)
      expect(notAllowed.headers.get('allow')).toBe('POST')
      const body = await readJson<{ jsonrpc: string; error: { code: number; message: string }; id: null }>(notAllowed)
      expect(body).toMatchObject({ jsonrpc: '2.0', error: { code: -32000 }, id: null })
      expect(body.error.message).toContain('Method not allowed')
      expect(body.error.message).toContain('POST')
    }
  })

  it('错误 token 时真实 SDK Client 无法连接', async () => {
    const client = new Client({ name: 'lumen-bad-token', version: '1.0.0' })
    const transport = new StreamableHTTPClientTransport(new URL(`${harness.baseUrl}/mcp`), {
      requestInit: { headers: { Authorization: 'Bearer definitely-wrong-token' } },
    })
    await expect(client.connect(transport)).rejects.toThrow()
    await client.close().catch(() => {})
    expect(harness.runtime.registry.getClients().some(c => c.name === 'lumen-bad-token')).toBe(false)
  }, 20_000)
})

describe('MCP Streamable HTTP（真实 SDK Client）', () => {
  it('initialize → listTools(12) → callTool(classroom_get_state) → 翻页/投票，并记录集成中心活动', async () => {
    const client = new Client({ name: 'lumen-vitest', version: '1.0.0' })
    const transport = new StreamableHTTPClientTransport(new URL(`${harness.baseUrl}/mcp`), {
      requestInit: {
        headers: {
          Authorization: `Bearer ${harness.mcpToken}`,
        },
      },
    })

    try {
      await client.connect(transport)

      // initialize 握手结果。
      expect(client.getServerVersion()).toMatchObject({ name: 'lumen-class', version: '0.1.0' })
      expect(harness.runtime.registry.getClients().find(c => c.name === 'lumen-vitest')).toMatchObject({
        name: 'lumen-vitest',
        version: '1.0.0',
        transport: 'http',
        calls: 0,
      })

      // listTools：恰好 12 个教学工具。
      const listed = await client.listTools()
      expect(listed.tools).toHaveLength(12)
      expect(listed.tools.map(t => t.name).sort()).toEqual([...TEACHING_TOOLS.map(t => t.name)].sort())
      for (const tool of listed.tools) {
        expect(tool.description?.length ?? 0).toBeGreaterThan(0)
        expect(tool.inputSchema.type).toBe('object')
        expect(tool.inputSchema.properties).toBeDefined()
      }
      const goToSchema = listed.tools.find(t => t.name === 'classroom_go_to_slide')!
      expect(goToSchema.inputSchema.properties).toHaveProperty('page')
      expect(goToSchema.inputSchema.required).toContain('page')

      // callTool：classroom_get_state。
      const stateCall = await client.callTool({ name: 'classroom_get_state', arguments: {} }) as {
        isError?: boolean
        content: Array<{ type: string; text?: string }>
      }
      expect(stateCall.isError).toBeFalsy()
      expect(stateCall.content[0].type).toBe('text')
      const stateResult = JSON.parse(stateCall.content[0].text!) as {
        ok: boolean
        data: {
          roomId: string
          currentPage: number
          totalSlides: number
          currentSlide: { index: number; title: string; hasPoll: boolean }
          activePoll: unknown
          pendingQuestions: unknown[]
          onlineParticipants: unknown[]
          annotationsOnCurrentPage: number
          recentNarrations: unknown[]
        }
      }
      expect(stateResult.ok).toBe(true)
      expect(stateResult.data).toMatchObject({
        roomId: TEST_ROOM_ID,
        currentPage: 1,
        totalSlides: 12,
        currentSlide: { index: 1, title: SLIDES_META[0].title, hasPoll: false },
        activePoll: null,
        pendingQuestions: [],
        onlineParticipants: [],
        annotationsOnCurrentPage: 0,
        recentNarrations: [],
      })

      // 通过 MCP 真实改变课堂状态。
      const gotoCall = await client.callTool({ name: 'classroom_go_to_slide', arguments: { page: 5 } }) as {
        isError?: boolean
        content: Array<{ type: string; text?: string }>
      }
      expect(gotoCall.isError).toBeFalsy()
      const gotoResult = JSON.parse(gotoCall.content[0].text!) as { ok: boolean; message: string; data: { page: number; changed: boolean; title: string } }
      expect(gotoResult).toMatchObject({
        ok: true,
        message: '已翻到第 5 页。',
        data: { page: 5, changed: true, title: SLIDES_META[4].title },
      })
      expect(harness.runtime.service.currentPage).toBe(5)

      const openCall = await client.callTool({ name: 'classroom_open_poll', arguments: { pollId: 'poll-token' } }) as {
        isError?: boolean
        content: Array<{ type: string; text?: string }>
      }
      expect(openCall.isError).toBeFalsy()
      const openResult = JSON.parse(openCall.content[0].text!) as { ok: boolean; data: { id: string; slide: number; status: string } }
      expect(openResult).toMatchObject({ ok: true, data: { id: 'poll-token', slide: 4, status: 'open' } })
      expect(harness.runtime.service.currentPage).toBe(4)
      expect(harness.runtime.service.activePollId).toBe('poll-token')

      // 再次读取状态确认 MCP 与内置状态共享同一课堂。
      const afterCall = await client.callTool({ name: 'classroom_get_state', arguments: {} }) as {
        content: Array<{ type: string; text?: string }>
      }
      const afterResult = JSON.parse(afterCall.content[0].text!) as {
        ok: boolean
        data: { currentPage: number; activePoll: { id: string; status: string; counts: Record<string, number>; correctOption: string } }
      }
      expect(afterResult.ok).toBe(true)
      expect(afterResult.data.currentPage).toBe(4)
      expect(afterResult.data.activePoll).toMatchObject({
        id: 'poll-token',
        status: 'open',
        counts: { a: 0, b: 0, c: 0, d: 0 },
        correctOption: 'b',
      })

      // 工具业务错误以 isError + JSON 文本返回。
      const badPage = await client.callTool({ name: 'classroom_go_to_slide', arguments: { page: 99 } }) as {
        isError?: boolean
        content: Array<{ type: string; text?: string }>
      }
      expect(badPage.isError).toBe(true)
      expect(JSON.parse(badPage.content[0].text!)).toEqual({ ok: false, error: '页码必须在 1–12 之间' })

      // schema 层非法参数（page=0）同样返回错误而不是让服务崩溃。
      const invalidArgs = await client.callTool({ name: 'classroom_go_to_slide', arguments: { page: 0 } }) as {
        isError?: boolean
        content: Array<{ type: string; text?: string }>
      }
      expect(invalidArgs.isError).toBe(true)
      expect(harness.runtime.service.currentPage).toBe(4)

      // REST 层看到同一个课堂状态。
      const snapshotResponse = await fetch(`${harness.baseUrl}/api/host/snapshot`, {
        headers: { 'x-host-key': harness.hostKey },
      })
      const snapshot = await readJson<RoomSnapshot>(snapshotResponse)
      expect(snapshot.page).toBe(4)
      expect(snapshot.poll).toMatchObject({ id: 'poll-token', status: 'open', totalVotes: 0 })

      // 集成中心应记录 SDK 客户端与工具调用。
      const integrationResponse = await fetch(`${harness.baseUrl}/api/host/integration`, {
        headers: { 'x-host-key': harness.hostKey },
      })
      const integration = await readJson<IntegrationInfo>(integrationResponse)
      expect(integration.clients.find(c => c.name === 'lumen-vitest')).toMatchObject({
        name: 'lumen-vitest',
        version: '1.0.0',
        transport: 'http',
        calls: 5,
      })
      // 之前用查询参数 token 初始化的 HTTP 客户端也在集成中心中（但没有任何工具调用）。
      expect(integration.clients.find(c => c.name === 'query-token-client')).toMatchObject({
        name: 'query-token-client',
        transport: 'http',
        calls: 0,
      })
      expect(integration.clients.some(c => c.name === 'intruder-client' || c.name === 'lumen-bad-token')).toBe(false)
      expect(integration.activity).toHaveLength(5)
      const toolsCalled = integration.activity.map(a => a.tool)
      expect(toolsCalled).toContain('classroom_get_state')
      expect(toolsCalled).toContain('classroom_go_to_slide')
      expect(toolsCalled).toContain('classroom_open_poll')
      expect(integration.activity[0]).toMatchObject({
        client: 'lumen-vitest',
        tool: 'classroom_go_to_slide',
        ok: false,
        summary: '页码必须在 1–12 之间',
      })
      for (const activity of integration.activity) {
        expect(activity.durationMs).toBeGreaterThanOrEqual(0)
        expect(Number.isFinite(activity.durationMs)).toBe(true)
      }
      expect(integration.mcp.tools).toHaveLength(12)
      expect(integration.mcp.token).toBe(harness.mcpToken)
    }
    finally {
      await client.close()
    }
  }, 30_000)
})
