#!/usr/bin/env node
/**
 * LumenClass stdio ↔ Streamable HTTP bridge.
 *
 * For MCP clients that only support local stdio servers (Claude Desktop, Cursor, Cline…).
 * The bridge forwards tools/list and tools/call to the running LumenClass backend.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'

function readOption(name: string, envName: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`)
  const fromArg = index !== -1 ? process.argv[index + 1] : undefined
  return (fromArg || process.env[envName] || fallback).trim()
}

async function main(): Promise<void> {
  const url = readOption('url', 'LUMEN_MCP_URL', 'http://localhost:8787/mcp')
  const token = readOption('token', 'LUMEN_MCP_TOKEN', '')
  if (!token) {
    console.error('[lumen-mcp] Missing token. Set LUMEN_MCP_TOKEN or pass --token <MCP_TOKEN>.')
    process.exit(1)
  }

  const remote = new Client({ name: 'LumenClass Stdio Bridge', version: '0.1.0' })
  const transport = new StreamableHTTPClientTransport(new URL(url), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  })
  await remote.connect(transport)
  console.error(`[lumen-mcp] Connected to ${url}`)

  const local = new Server(
    { name: 'lumen-class', version: '0.1.0' },
    {
      capabilities: { tools: {} },
      instructions: 'LumenClass 实时课堂工具。先读取课堂状态，再用翻页、标注、投票、讲解等工具实时授课。',
    },
  )

  local.setRequestHandler(ListToolsRequestSchema, async () => {
    return await remote.listTools()
  })

  local.setRequestHandler(CallToolRequestSchema, async (request) => {
    return await remote.callTool(request.params)
  })

  const shutdown = () => {
    void remote.close().catch(() => {})
  }
  process.on('SIGINT', () => {
    shutdown()
    process.exit(0)
  })
  process.on('SIGTERM', () => {
    shutdown()
    process.exit(0)
  })

  await local.connect(new StdioServerTransport())
  console.error('[lumen-mcp] Ready on stdio.')
}

main().catch((error) => {
  console.error('[lumen-mcp] Fatal:', error instanceof Error ? error.message : error)
  process.exit(1)
})
