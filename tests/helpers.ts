import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLumenRuntime, type LumenRuntime } from '../src/server/app'
import { loadConfig } from '../src/server/config'
import { SLIDES_META } from '../src/server/course-data'

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** Deliberately test-only secrets; never the real HOST_KEY / MCP_TOKEN from .env. */
export const TEST_HOST_KEY = 'vitest-host-key-7f3a9c1d2b'
export const TEST_MCP_TOKEN = 'vitest-mcp-token-4e8b6a0f5c'
export const TEST_ROOM_ID = 'lumen-test'

/**
 * Build a complete, valid 12-slide Slidev deck from the real course metadata.
 * Tests use this instead of the repository deck so they never depend on the
 * (possibly still in-progress) real slides content.
 */
export function fixtureDeckSource(): string {
  const blocks = SLIDES_META.map(meta => [
    '---',
    '',
    `# ${meta.title}`,
    '',
    `第 ${meta.index} 页测试正文：${meta.summary}`,
    '',
    '<Notes>',
    `第 ${meta.index} 页讲师备注：${meta.summary}`,
    '</Notes>',
    '',
  ].join('\n'))
  return [
    '---',
    'theme: default',
    'title: 测试课件',
    '---',
    '',
    ...blocks,
  ].join('\n')
}

/** Create an isolated course root containing an arbitrary fixture deck. */
export function createFixtureRoot(deckSource: string = fixtureDeckSource()): string {
  const root = mkdtempSync(path.join(tmpdir(), 'lumen-course-'))
  mkdirSync(path.join(root, 'slides'), { recursive: true })
  writeFileSync(path.join(root, 'slides', 'slides.md'), deckSource, 'utf8')
  return root
}

export interface TestRuntimeOptions {
  /** Defaults to a fresh fixture root generated from the course metadata. */
  rootDir?: string
  /** Defaults to a fresh temp directory outside the repository. */
  dataDir?: string
  roomId?: string
  hostKey?: string
  mcpToken?: string
}

export interface TestRuntime {
  runtime: LumenRuntime
  baseUrl: string
  hostKey: string
  mcpToken: string
  roomId: string
  rootDir: string
  dataDir: string
  /** Close the HTTP/WS server and release resources. */
  close: () => Promise<void>
  /** Close the server and remove the temporary root/data directories created for this runtime. */
  dispose: () => Promise<void>
}

/**
 * Boot an isolated LumenClass runtime on a random loopback port.
 *
 * `loadConfig` maps PORT=0 to its 8787 default (`positiveInt` only accepts > 0),
 * which would collide with the developer server. We therefore bind the HTTP
 * server with `listen(0)` ourselves and write the actual port back to config.
 * All state (classroom, AI settings, generated secrets) lives in a temp dataDir.
 */
export async function startTestRuntime(options: TestRuntimeOptions = {}): Promise<TestRuntime> {
  const ownsRoot = options.rootDir === undefined
  const ownsDataDir = options.dataDir === undefined
  const rootDir = options.rootDir ?? createFixtureRoot()
  const dataDir = options.dataDir ?? mkdtempSync(path.join(tmpdir(), 'lumen-data-'))
  const hostKey = options.hostKey ?? TEST_HOST_KEY
  const mcpToken = options.mcpToken ?? TEST_MCP_TOKEN
  const roomId = options.roomId ?? TEST_ROOM_ID

  const env: NodeJS.ProcessEnv = {
    LUMEN_ROOT: rootDir,
    DATA_DIR: dataDir,
    HOST_KEY: hostKey,
    MCP_TOKEN: mcpToken,
    ROOM_ID: roomId,
    // Never let a unit test reach a real model: demo mode by default.
    AI_PROVIDER_NAME: 'Mock Provider',
    AI_BASE_URL: 'http://127.0.0.1:9/v1',
    AI_MODEL: 'mock-model',
    AI_API_KEY: '',
  }

  const config = loadConfig(env)
  config.port = 0
  const runtime = createLumenRuntime(config)
  runtime.server.listen(0, '127.0.0.1')
  await once(runtime.server, 'listening')
  const address = runtime.server.address() as AddressInfo
  const baseUrl = `http://127.0.0.1:${address.port}`
  // The integration endpoint reports publicUrl; keep it in sync with the ephemeral port.
  config.port = address.port
  config.publicUrl = baseUrl

  const close = async (): Promise<void> => {
    await runtime.close()
  }

  const dispose = async (): Promise<void> => {
    await close()
    if (ownsRoot)
      rmSync(rootDir, { recursive: true, force: true })
    if (ownsDataDir)
      rmSync(dataDir, { recursive: true, force: true })
  }

  return { runtime, baseUrl, hostKey, mcpToken, roomId, rootDir, dataDir, close, dispose }
}
