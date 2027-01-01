import { randomUUID } from 'node:crypto'
import type { McpActivity, McpClientInfo } from '../../shared/types'

interface ClientInput {
  name: string
  version?: string
  transport: string
}

/** In-memory view of MCP clients and their recent tool calls, shown in the integration center. */
export class McpRegistry {
  private readonly clients = new Map<string, McpClientInfo>()
  private readonly activity: McpActivity[] = []
  private lastHttpClient = ''

  recordInitialize(input: ClientInput): McpClientInfo {
    const name = (input.name || 'MCP Client').slice(0, 80)
    const version = (input.version || 'unknown').slice(0, 40)
    const key = `${input.transport}:${name}@${version}`
    const now = new Date().toISOString()
    let client = this.clients.get(key)
    if (!client) {
      client = {
        id: key,
        name,
        version,
        transport: input.transport,
        firstSeen: now,
        lastSeen: now,
        calls: 0,
      }
      this.clients.set(key, client)
    }
    else {
      client.lastSeen = now
    }
    if (input.transport === 'http')
      this.lastHttpClient = key
    return client
  }

  private getOrCreateClient(transport: string): McpClientInfo {
    if (transport === 'http' && this.lastHttpClient) {
      const existing = this.clients.get(this.lastHttpClient)
      if (existing)
        return existing
    }
    const synthetic = this.recordInitialize({ name: transport === 'http' ? 'HTTP MCP Client' : 'MCP Client', version: 'unknown', transport })
    return synthetic
  }

  recordToolCall(input: { tool: string; ok: boolean; durationMs: number; summary?: string; transport?: string }): void {
    const transport = input.transport ?? 'http'
    const client = this.getOrCreateClient(transport)
    const now = new Date().toISOString()
    client.lastSeen = now
    client.calls += 1
    const activity: McpActivity = {
      id: `act_${randomUUID().slice(0, 10)}`,
      at: now,
      client: client.name,
      tool: input.tool,
      ok: input.ok,
      durationMs: Math.max(0, Math.round(input.durationMs)),
      summary: input.summary?.slice(0, 180),
    }
    this.activity.unshift(activity)
    if (this.activity.length > 40)
      this.activity.length = 40
  }

  getClients(): McpClientInfo[] {
    return [...this.clients.values()]
      .map(c => ({ ...c }))
      .sort((a, b) => b.lastSeen.localeCompare(a.lastSeen))
  }

  getActivity(): McpActivity[] {
    return this.activity.map(a => ({ ...a }))
  }
}
