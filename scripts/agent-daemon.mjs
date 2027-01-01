#!/usr/bin/env node

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const node = process.execPath
const bridge = path.join(root, 'dist', 'mcp-stdio.mjs')
const endpoint = (process.env.LUMEN_MCP_URL || 'http://localhost:8787/mcp/agent').replace(/\/+$/, '')
const token = process.env.LUMEN_MCP_TOKEN || readTokenFromEnv()
const intervalMs = Math.max(1000, Number(process.env.LUMEN_AGENT_POLL_MS || 5000))

function readTokenFromEnv() {
  try {
    const env = readFileSync(path.join(root, '.env'), 'utf8')
    return env.match(/^MCP_TOKEN=(.*)$/m)?.[1]?.trim() || ''
  }
  catch {
    return ''
  }
}

if (!token) {
  console.error('[lumen-agent] Missing LUMEN_MCP_TOKEN or MCP_TOKEN in .env')
  process.exit(1)
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
let stopping = false
let transport
let client

async function close() {
  stopping = true
  await client?.close().catch(() => {})
  await transport?.close().catch(() => {})
}

process.once('SIGINT', () => { void close() })
process.once('SIGTERM', () => { void close() })

while (!stopping) {
  try {
    transport = new StdioClientTransport({
      command: node,
      args: [bridge],
      env: {
        ...process.env,
        LUMEN_MCP_URL: endpoint,
        LUMEN_MCP_TOKEN: token,
      },
    })
    client = new Client({ name: 'LumenClass Persistent Agent', version: '0.1.0' })
    await client.connect(transport)
    const tools = await client.listTools()
    console.log(`[lumen-agent] connected ${endpoint}; tools=${tools.tools.map(tool => tool.name).join(',')}`)

    const opened = await client.callTool({ name: 'agent_open_course', arguments: {} })
    console.log('[lumen-agent] course opened; hand this MCP session to your model agent for narration and interaction')
    if (opened.isError)
      throw new Error('agent_open_course failed')

    while (!stopping) {
      const state = await client.callTool({ name: 'classroom_get_state', arguments: {} })
      const text = state.content?.find(item => item.type === 'text')?.text || '{}'
      let parsed
      try { parsed = JSON.parse(text) } catch { parsed = null }
      const page = parsed?.data?.page ?? parsed?.data?.currentPage ?? '?'
      const total = parsed?.data?.totalSlides ?? '?'
      console.log(`[lumen-agent] classroom state page=${page}/${total}`)
      await sleep(intervalMs)
    }
  }
  catch (error) {
    if (!stopping)
      console.error(`[lumen-agent] disconnected; retrying in ${intervalMs}ms: ${error instanceof Error ? error.message : String(error)}`)
  }
  finally {
    await client?.close().catch(() => {})
    await transport?.close().catch(() => {})
    client = undefined
    transport = undefined
  }
  if (!stopping)
    await sleep(intervalMs)
}

console.log('[lumen-agent] stopped')
