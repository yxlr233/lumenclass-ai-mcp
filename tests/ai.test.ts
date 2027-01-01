import { once } from 'node:events'
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { AiMessage, AiSettingsView, RoomSnapshot } from '../shared/types'
import { SLIDES_META } from '../src/server/course-data'
import { startTestRuntime, type TestRuntime } from './helpers'

let harness: TestRuntime

const TOOL_NAMES_WITHOUT_NARRATE = [
  'classroom_get_state',
  'classroom_list_slides',
  'classroom_get_slide',
  'classroom_go_to_slide',
  'classroom_next_slide',
  'classroom_prev_slide',
  'classroom_add_annotation',
  'classroom_clear_annotations',
  'classroom_open_poll',
  'classroom_reveal_poll',
  'classroom_mark_question',
]

interface ProviderMessage {
  role: string
  content: string | null
  tool_calls?: Array<{ id: string; type: string; function: { name: string; arguments: string } }>
  tool_call_id?: string
}

interface ChatRequest {
  model: string
  messages: ProviderMessage[]
  tools: Array<{ type: string; function: { name: string; description: string; parameters: Record<string, unknown> } }>
  tool_choice: string
  stream: boolean
}

interface CapturedRequest {
  method: string
  url: string
  headers: IncomingHttpHeaders
  body: ChatRequest | null
}

type MockReply =
  | { kind: 'sse'; events: string[] }
  | { kind: 'http-error'; status: number; body: string }

interface MockModel {
  url: string
  requests: CapturedRequest[]
  close: () => Promise<void>
}

/** Minimal OpenAI-compatible Chat Completions mock (SSE streaming + HTTP errors). */
async function startMockModel(rounds: MockReply[]): Promise<MockModel> {
  const requests: CapturedRequest[] = []
  let next = 0
  const server: Server = createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', chunk => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      let body: ChatRequest | null = null
      try {
        body = JSON.parse(raw) as ChatRequest
      }
      catch {
        body = null
      }
      requests.push({ method: req.method ?? '', url: req.url ?? '', headers: req.headers, body })
      const reply = rounds[next++] ?? {
        kind: 'http-error' as const,
        status: 500,
        body: JSON.stringify({ error: { message: 'mock 没有更多预设响应' } }),
      }
      if (reply.kind === 'http-error') {
        res.writeHead(reply.status, { 'Content-Type': 'application/json' })
        res.end(reply.body)
        return
      }
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      })
      for (const data of reply.events)
        res.write(`data: ${data}\n\n`)
      res.end()
    })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address() as AddressInfo
  const url = `http://127.0.0.1:${address.port}`
  return {
    url,
    requests,
    close: async () => {
      server.closeAllConnections()
      await new Promise<void>((resolve) => { server.close(() => resolve()) })
    },
  }
}

interface SseEvent {
  event: string
  data: any
}

function parseSse(raw: string): SseEvent[] {
  return raw
    .split(/\r?\n\r?\n/)
    .map(block => block.trim())
    .filter(Boolean)
    .map((block) => {
      let event = 'message'
      const dataLines: string[] = []
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith('event:'))
          event = line.slice('event:'.length).trim()
        else if (line.startsWith('data:'))
          dataLines.push(line.slice('data:'.length).trimStart())
      }
      const text = dataLines.join('\n')
      let data: unknown = text
      if (text) {
        try {
          data = JSON.parse(text)
        }
        catch {
          // 保留原始文本，便于断言失败时定位。
        }
      }
      return { event, data }
    })
}

interface ChatResult {
  response: Response
  raw: string
  events: SseEvent[]
}

async function postChat(text: string): Promise<ChatResult> {
  const response = await fetch(`${harness.baseUrl}/api/host/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-host-key': harness.hostKey },
    body: JSON.stringify({ text }),
  })
  const raw = await response.text()
  return { response, raw, events: response.status === 200 ? parseSse(raw) : [] }
}

async function putSettings(update: Record<string, unknown>): Promise<Response> {
  return await fetch(`${harness.baseUrl}/api/host/ai/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'x-host-key': harness.hostKey },
    body: JSON.stringify(update),
  })
}

async function getSettings(): Promise<AiSettingsView> {
  const response = await fetch(`${harness.baseUrl}/api/host/ai/settings`, {
    headers: { 'x-host-key': harness.hostKey },
  })
  expect(response.status).toBe(200)
  return await response.json() as AiSettingsView
}

async function enableMockModel(baseUrl: string, apiKey: string, extra: Record<string, unknown> = {}) {
  const response = await putSettings({
    providerName: 'Mock 模型',
    baseUrl: `${baseUrl}/v1`,
    model: 'mock-teacher',
    apiKey,
    ...extra,
  })
  expect(response.status).toBe(200)
  return await response.json() as AiSettingsView
}

beforeAll(async () => {
  harness = await startTestRuntime()
}, 30_000)

beforeEach(async () => {
  harness.runtime.service.reset('test')
  // 每个用例从“未配置 API Key 的本地导学模式”开始；模型用例会自行 PUT 设置。
  const cleared = await putSettings({ clearKey: true })
  expect(cleared.status).toBe(200)
})

afterAll(async () => {
  await harness.dispose()
}, 30_000)

describe('OpenAI 兼容模型模式（mock Chat Completions）', () => {
  it('解析流式 delta 与跨 chunk 的 tool_calls：执行工具后继续流式讲解，并写入 Narration 与 AI 消息', async () => {
    const mock = await startMockModel([
      {
        kind: 'sse',
        events: [
          JSON.stringify({
            id: 'chatcmpl-round1',
            object: 'chat.completion.chunk',
            choices: [{
              index: 0,
              delta: {
                tool_calls: [{
                  index: 0,
                  id: 'call_go_5',
                  type: 'function',
                  function: { name: 'classroom_go_to_slide', arguments: '{"pag' },
                }],
              },
              finish_reason: null,
            }],
          }),
          // 参数被拆到下一个 chunk，且不再重复 id/name。
          JSON.stringify({
            choices: [{
              index: 0,
              delta: {
                tool_calls: [{ index: 0, function: { arguments: 'e": 5}' } }],
              },
              finish_reason: null,
            }],
          }),
          JSON.stringify({
            choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          }),
          '[DONE]',
        ],
      },
      {
        kind: 'sse',
        events: [
          JSON.stringify({ choices: [{ index: 0, delta: { content: '我们来到第 5 页《注意力：让每个词看见彼此》。' }, finish_reason: null }] }),
          JSON.stringify({ choices: [{ index: 0, delta: { content: '先看“它”到底指谁：' }, finish_reason: null }] }),
          JSON.stringify({ choices: [{ index: 0, delta: { content: '注意力让每个词回头给上面的词打分。' }, finish_reason: null }] }),
          JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }),
          '[DONE]',
        ],
      },
    ])
    const secretKey = 'sk-test-mock-key-1234'
    try {
      const settingsView = await enableMockModel(mock.url, secretKey)
      expect(settingsView).toEqual({
        providerName: 'Mock 模型',
        baseUrl: `${mock.url}/v1`,
        model: 'mock-teacher',
        hasKey: true,
        keyHint: '••••••••1234',
        mode: 'model',
      })
      expect(settingsView).not.toHaveProperty('apiKey')

      const prompt = '请翻到第 5 页并讲解注意力。'
      const { response, raw, events } = await postChat(prompt)
      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toContain('text/event-stream')

      const answerChunks = [
        '我们来到第 5 页《注意力：让每个词看见彼此》。',
        '先看“它”到底指谁：',
        '注意力让每个词回头给上面的词打分。',
      ]
      const fullAnswer = answerChunks.join('')

      // 事件顺序：meta → 工具 running/done → 第二轮流式 delta → done。
      expect(events.map(e => e.event)).toEqual(['meta', 'tool', 'tool', 'delta', 'delta', 'delta', 'done'])
      expect(events[0].data).toEqual({ mode: 'model', providerName: 'Mock 模型', model: 'mock-teacher' })
      expect(events[1].data).toEqual({ name: 'classroom_go_to_slide', title: '翻到指定页', status: 'running' })
      expect(events[2].data).toMatchObject({
        name: 'classroom_go_to_slide',
        title: '翻到指定页',
        status: 'done',
        message: '已翻到第 5 页。',
      })
      const deltaTexts = events.filter(e => e.event === 'delta').map(e => e.data.text as string)
      expect(deltaTexts).toEqual(answerChunks)
      expect(deltaTexts.join('')).toBe(fullAnswer)
      const done = events.at(-1)!.data as { messageId: string; narrationId: string }
      expect(done.messageId).toMatch(/^msg_/)
      expect(done.narrationId).toMatch(/^nar_/)
      expect(raw).not.toContain('call_go_5')

      // 验证 mock 模型收到的两次 Chat Completions 请求。
      expect(mock.requests).toHaveLength(2)
      for (const request of mock.requests) {
        expect(request.method).toBe('POST')
        expect(request.url).toBe('/v1/chat/completions')
        expect(request.headers.authorization).toBe(`Bearer ${secretKey}`)
        expect(request.headers['content-type']).toContain('application/json')
        expect(request.body).not.toBeNull()
        expect(request.body!.model).toBe('mock-teacher')
        expect(request.body!.stream).toBe(true)
        expect(request.body!.tool_choice).toBe('auto')
        // classroom_narrate 被排除，模型只拿到其余 11 个工具。
        expect(request.body!.tools).toHaveLength(11)
        expect(request.body!.tools.map(t => t.function.name)).toEqual(TOOL_NAMES_WITHOUT_NARRATE)
        expect(request.body!.tools.some(t => t.function.name === 'classroom_narrate')).toBe(false)
        for (const tool of request.body!.tools) {
          expect(tool.type).toBe('function')
          expect(tool.function.parameters.type).toBe('object')
        }
      }

      const firstRequest = mock.requests[0].body!
      expect(firstRequest.messages.map(m => m.role)).toEqual(['system', 'user'])
      expect(firstRequest.messages[0].content).toContain('LumenClass')
      expect(firstRequest.messages[0].content).toContain('从 Token 到 Agent')
      expect(firstRequest.messages[0].content).toContain('classroom_get_state')
      expect(firstRequest.messages[1]).toMatchObject({ role: 'user', content: prompt })

      const secondRequest = mock.requests[1].body!
      expect(secondRequest.messages.map(m => m.role)).toEqual(['system', 'user', 'assistant', 'tool'])
      const assistantRequestMessage = secondRequest.messages[2]
      expect(assistantRequestMessage).toMatchObject({
        role: 'assistant',
        content: null,
        tool_calls: [{
          id: 'call_go_5',
          type: 'function',
          function: { name: 'classroom_go_to_slide', arguments: '{"page": 5}' },
        }],
      })
      const toolMessage = secondRequest.messages[3]
      expect(toolMessage).toMatchObject({ role: 'tool', tool_call_id: 'call_go_5' })
      const toolPayload = JSON.parse(toolMessage.content!) as {
        ok: boolean
        message: string
        data: { page: number; changed: boolean; title: string }
      }
      expect(toolPayload).toEqual({
        ok: true,
        message: '已翻到第 5 页。',
        data: { page: 5, changed: true, title: SLIDES_META[4].title },
      })

      // 课堂状态：翻页 + AI 讲解 + 对话记录。
      expect(harness.runtime.service.currentPage).toBe(5)
      const snapshot = harness.runtime.service.getSnapshot({ role: 'host' })
      expect(snapshot.narrations).toHaveLength(1)
      expect(snapshot.narrations[0]).toMatchObject({
        id: done.narrationId,
        source: 'ai',
        author: 'AI 助教',
        text: fullAnswer,
        slide: 5,
      })
      const messages = snapshot.aiMessages ?? []
      expect(messages.map(m => m.role)).toEqual(['user', 'assistant'])
      expect(messages[0]).toMatchObject({ role: 'user', content: prompt })
      expect(messages[1]).toMatchObject({
        id: done.messageId,
        role: 'assistant',
        content: fullAnswer,
        mode: 'model',
        error: false,
        toolsUsed: ['classroom_go_to_slide'],
      })
      expect(harness.runtime.service.getAiHistory().map(m => m.content)).toEqual([prompt, fullAnswer])
      expect(harness.runtime.orchestrator.isBusy).toBe(false)
    }
    finally {
      await mock.close()
    }
  }, 30_000)

  it('模型返回 401 时产出 error SSE 与错误消息，API Key 在错误信息中被脱敏且错误消息不进历史', async () => {
    const secretKey = 'sk-test-secret-key'
    const mock = await startMockModel([
      {
        kind: 'http-error',
        status: 401,
        body: JSON.stringify({ error: { message: `Incorrect API key provided: ${secretKey}` } }),
      },
    ])
    try {
      await enableMockModel(mock.url, secretKey)
      const { response, raw, events } = await postChat('你好，请介绍一下这节课')

      expect(response.status).toBe(200)
      expect(mock.requests).toHaveLength(1)
      expect(events.map(e => e.event)).toEqual(['meta', 'error', 'done'])
      expect(events[0].data).toEqual({ mode: 'model', providerName: 'Mock 模型', model: 'mock-teacher' })
      const errorMessage = events[1].data.message as string
      expect(errorMessage).toContain('模型服务返回 401')
      expect(errorMessage).toContain('鉴权失败，请检查 API Key 是否正确')
      expect(errorMessage).toContain('••••')
      expect(errorMessage).not.toContain(secretKey)
      expect(raw).not.toContain(secretKey)
      const done = events[2].data as { messageId: string; narrationId: string }
      expect(done.messageId).toMatch(/^msg_/)

      const snapshot = harness.runtime.service.getSnapshot({ role: 'host' })
      expect(snapshot.narrations).toEqual([])
      const messages = snapshot.aiMessages ?? []
      expect(messages).toHaveLength(2)
      expect(messages[0]).toMatchObject({ role: 'user', content: '你好，请介绍一下这节课' })
      expect(messages[1]).toMatchObject({ id: done.messageId, role: 'assistant', mode: 'model', error: true })
      expect(messages[1].content).toContain('本次回答未能完成')
      expect(messages[1].content).toContain('模型服务返回 401')
      expect(messages[1].content).not.toContain(secretKey)
      expect(JSON.stringify(snapshot.aiMessages)).not.toContain(secretKey)

      // 错误提示不进入发给模型的历史。
      expect(harness.runtime.service.getAiHistory().map(m => m.role)).toEqual(['user'])
      expect(harness.runtime.orchestrator.isBusy).toBe(false)
    }
    finally {
      await mock.close()
    }
  }, 30_000)
})

describe('本地导学模式（未配置 API Key）', () => {
  it('无需模型即可流式讲解：meta=demo、delta 拼接为 Narration、done 返回 messageId/narrationId', async () => {
    const previousDelay = process.env.DEMO_STREAM_DELAY_MS
    process.env.DEMO_STREAM_DELAY_MS = '0'
    try {
      expect(await getSettings()).toMatchObject({ hasKey: false, mode: 'demo' })

      const { response, events } = await postChat('你好')
      expect(response.status).toBe(200)
      expect(events[0].data).toEqual({ mode: 'demo', providerName: '本地导学模式', model: 'offline-teacher' })
      expect(events.at(-1)!.event).toBe('done')
      expect(events.some(e => e.event === 'tool')).toBe(false)
      expect(events.some(e => e.event === 'error')).toBe(false)

      const deltas = events.filter(e => e.event === 'delta').map(e => e.data.text as string)
      expect(deltas.length).toBeGreaterThan(1)
      const narrationText = deltas.join('')
      expect(narrationText).toContain('你好！我是这节课的 AI 助教')
      expect(narrationText).toContain('第 1 页')
      expect(narrationText).toContain('从 Token 到 Agent')

      const done = events.at(-1)!.data as { messageId: string; narrationId: string }
      const snapshot = harness.runtime.service.getSnapshot({ role: 'host' })
      expect(snapshot.narrations).toHaveLength(1)
      expect(snapshot.narrations[0]).toMatchObject({
        id: done.narrationId,
        source: 'ai',
        author: 'AI 助教',
        text: narrationText,
        slide: 1,
      })
      const messages = snapshot.aiMessages ?? []
      expect(messages).toHaveLength(2)
      expect(messages[0]).toMatchObject({ role: 'user', content: '你好' })
      expect(messages[1]).toMatchObject({
        id: done.messageId,
        role: 'assistant',
        content: narrationText,
        mode: 'demo',
        error: false,
      })
      expect(messages[1].toolsUsed).toBeUndefined()
      expect(harness.runtime.service.currentPage).toBe(1)
      expect(harness.runtime.orchestrator.isBusy).toBe(false)
    }
    finally {
      if (previousDelay === undefined)
        delete process.env.DEMO_STREAM_DELAY_MS
      else
        process.env.DEMO_STREAM_DELAY_MS = previousDelay
    }
  }, 20_000)
})

describe('AI 设置接口（PUT/GET /api/host/ai/settings）', () => {
  it('校验 URL/名称/Key 并隐藏 API Key；clearKey 回到导学模式', async () => {
    const invalidCases: Array<[Record<string, unknown>, Record<string, unknown>]> = [
      [{ baseUrl: 'not-a-url' }, { error: 'Base URL 不是有效的网址', code: 'BAD_REQUEST' }],
      [{ baseUrl: 'ftp://example.com/v1' }, { error: 'Base URL 仅支持 http:// 或 https://', code: 'BAD_REQUEST' }],
      [{ baseUrl: 'https://user:pass@example.com/v1' }, { error: 'Base URL 不应包含用户名或密码', code: 'BAD_REQUEST' }],
      [{ providerName: '   ' }, { error: '服务商名称 不能为空', code: 'BAD_REQUEST' }],
      [{ model: '   ' }, { error: '模型名称 不能为空', code: 'BAD_REQUEST' }],
      [{ apiKey: 'sk-bad key' }, { error: 'API Key 不应包含空格或换行', code: 'BAD_REQUEST' }],
    ]
    for (const [body, expected] of invalidCases) {
      const response = await putSettings(body)
      expect(response.status, JSON.stringify(body)).toBe(400)
      expect(await response.json()).toMatchObject(expected)
    }

    // 非法更新不改变原有设置（仍为导学模式）。
    expect(await getSettings()).toMatchObject({ hasKey: false, mode: 'demo', keyHint: '' })

    const good = await putSettings({
      providerName: '  测试服务商  ',
      baseUrl: 'http://127.0.0.1:9/v1/',
      model: '  mock-teacher  ',
      apiKey: '  sk-settings-secret-9876  ',
    })
    expect(good.status).toBe(200)
    const view = await good.json() as AiSettingsView
    expect(view).toEqual({
      providerName: '测试服务商',
      baseUrl: 'http://127.0.0.1:9/v1',
      model: 'mock-teacher',
      hasKey: true,
      keyHint: '••••••••9876',
      mode: 'model',
    })
    expect(view).not.toHaveProperty('apiKey')
    expect(JSON.stringify(view)).not.toContain('sk-settings-secret-9876')
    expect(await getSettings()).toEqual(view)

    // 只提交 providerName 时其余字段保持不变。
    const renamed = await putSettings({ providerName: '另一个服务商' })
    expect(renamed.status).toBe(200)
    expect(await renamed.json()).toMatchObject({
      providerName: '另一个服务商',
      baseUrl: 'http://127.0.0.1:9/v1',
      model: 'mock-teacher',
      hasKey: true,
      mode: 'model',
    })

    // 传入空 API Key 不会清除已有 Key。
    const emptyKey = await putSettings({ apiKey: '   ' })
    expect(emptyKey.status).toBe(200)
    expect(await emptyKey.json()).toMatchObject({ hasKey: true, mode: 'model' })

    const cleared = await putSettings({ clearKey: true, providerName: '测试服务商' })
    expect(cleared.status).toBe(200)
    expect(await cleared.json()).toEqual({
      providerName: '测试服务商',
      baseUrl: 'http://127.0.0.1:9/v1',
      model: 'mock-teacher',
      hasKey: false,
      keyHint: '',
      mode: 'demo',
    })
    expect(await getSettings()).toMatchObject({ hasKey: false, mode: 'demo' })
  })

  it('chat 接口校验 text：空、缺失或过长返回 400；AI 消息类型与历史结构正确', async () => {
    const missing = await fetch(`${harness.baseUrl}/api/host/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-host-key': harness.hostKey },
      body: JSON.stringify({}),
    })
    expect(missing.status).toBe(400)
    expect(await missing.json()).toMatchObject({ error: '请输入想让 AI 助教完成的内容' })

    const empty = await fetch(`${harness.baseUrl}/api/host/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-host-key': harness.hostKey },
      body: JSON.stringify({ text: '   ' }),
    })
    expect(empty.status).toBe(400)
    expect(await empty.json()).toMatchObject({ error: '请输入想让 AI 助教完成的内容' })

    const tooLong = await fetch(`${harness.baseUrl}/api/host/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-host-key': harness.hostKey },
      body: JSON.stringify({ text: 'x'.repeat(1501) }),
    })
    expect(tooLong.status).toBe(400)
    expect(await tooLong.json()).toMatchObject({ error: '单条指令过长（最多 1500 字）' })

    expect(harness.runtime.service.getMessages()).toEqual([])
    const snapshot: RoomSnapshot = harness.runtime.service.getSnapshot({ role: 'host' })
    const aiMessages: AiMessage[] | undefined = snapshot.aiMessages
    expect(aiMessages).toEqual([])
  })
})
