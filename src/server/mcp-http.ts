import type { Request, Response } from 'express'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { secretsMatch, type AppConfig } from './config'
import { createAgentMcpServer, createClassroomMcpServer } from './mcp-server'
import type { McpRegistry } from './mcp-registry'
import type { TeachingContext } from './tools'

function rpcError(res: Response, status: number, message: string, code = -32000): void {
  res.status(status).json({ jsonrpc: '2.0', error: { code, message }, id: null })
}

function providedToken(req: Request): string | null {
  const header = req.headers.authorization
  if (typeof header === 'string' && /^Bearer\s+/i.test(header))
    return header.replace(/^Bearer\s+/i, '').trim()
  const query = req.query.token
  return typeof query === 'string' && query ? query : null
}

function isAuthorized(req: Request, config: AppConfig): boolean {
  return secretsMatch(providedToken(req), config.mcpToken)
}

function clientInfoFromBody(body: unknown): { name: string; version?: string } | null {
  if (!body || typeof body !== 'object')
    return null
  const candidate = body as { method?: unknown; params?: { clientInfo?: { name?: unknown; version?: unknown } } }
  if (candidate.method !== 'initialize' || !candidate.params?.clientInfo)
    return null
  const info = candidate.params.clientInfo
  if (typeof info.name !== 'string')
    return null
  return { name: info.name, version: typeof info.version === 'string' ? info.version : undefined }
}

export function createMcpPostHandler(ctx: TeachingContext, registry: McpRegistry, config: AppConfig) {
  return createMcpPostHandlerWithFactory(ctx, registry, config, createClassroomMcpServer, 'http')
}

export function createAgentMcpPostHandler(ctx: TeachingContext, registry: McpRegistry, config: AppConfig) {
  return createMcpPostHandlerWithFactory(ctx, registry, config, createAgentMcpServer, 'http-agent')
}

function createMcpPostHandlerWithFactory(
  ctx: TeachingContext,
  registry: McpRegistry,
  config: AppConfig,
  factory: (ctx: TeachingContext, registry?: McpRegistry, transport?: string) => ReturnType<typeof createClassroomMcpServer>,
  transportName: string,
) {
  return async (req: Request, res: Response): Promise<void> => {
    if (!isAuthorized(req, config)) {
      res.setHeader('WWW-Authenticate', 'Bearer realm="LumenClass MCP"')
      rpcError(res, 401, 'Unauthorized: provide Authorization: Bearer <MCP_TOKEN>', -32001)
      return
    }

    const clientInfo = clientInfoFromBody(req.body)
    if (clientInfo)
      registry.recordInitialize({ ...clientInfo, transport: 'http' })

    const server = factory(ctx, registry, transportName)
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    })
    res.on('close', () => {
      void transport.close().catch(() => {})
      void server.close().catch(() => {})
    })
    try {
      await server.connect(transport)
      await transport.handleRequest(req, res, req.body)
    }
    catch (error) {
      console.error('[lumen] MCP request failed:', error)
      if (!res.headersSent)
        rpcError(res, 500, 'Internal MCP server error', -32603)
      else if (!res.writableEnded)
        res.end()
    }
  }
}

export function createMcpMethodNotAllowedHandler(config: AppConfig) {
  return (req: Request, res: Response): void => {
    if (!isAuthorized(req, config)) {
      rpcError(res, 401, 'Unauthorized: provide Authorization: Bearer <MCP_TOKEN>', -32001)
      return
    }
    res.setHeader('Allow', 'POST')
    rpcError(res, 405, 'Method not allowed. This stateless MCP endpoint accepts POST requests.', -32000)
  }
}
