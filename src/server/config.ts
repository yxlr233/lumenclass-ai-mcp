import { randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export interface AiDefaults {
  providerName: string
  baseUrl: string
  model: string
  apiKey: string
  ttsEnabled: boolean
  ttsBaseUrl: string
  ttsVoice: 'stella' | 'tide'
  requireModel: boolean
}

export interface AppConfig {
  rootDir: string
  dataDir: string
  port: number
  webOrigin: string
  publicUrl: string
  hostKey: string
  mcpToken: string
  roomId: string
  courseId: 'ai-literacy' | 'set-theory'
  deckUrl: string
  builtWebDir: string
  builtDeckDir: string
  isProductionAssets: boolean
  generatedSecrets: string[]
  aiDefaults: AiDefaults
}

function envValue(env: NodeJS.ProcessEnv, key: string, fallback = ''): string {
  return (env[key] ?? fallback).trim()
}

function positiveInt(value: string, fallback: number): number {
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function booleanValue(value: string, fallback: boolean): boolean {
  if (!value)
    return fallback
  return /^(1|true|yes|on)$/i.test(value)
}

function loadOrCreateRuntimeSecret(dataDir: string, env: NodeJS.ProcessEnv, kind: 'hostKey' | 'mcpToken'): { value: string; generated: boolean } {
  const fromEnv = envValue(env, kind === 'hostKey' ? 'HOST_KEY' : 'MCP_TOKEN')
  if (fromEnv)
    return { value: fromEnv, generated: false }

  mkdirSync(dataDir, { recursive: true })
  const file = path.join(dataDir, 'runtime-secrets.json')
  let saved: Record<string, string> = {}
  try {
    if (existsSync(file))
      saved = JSON.parse(readFileSync(file, 'utf8'))
  }
  catch {
    saved = {}
  }
  if (typeof saved[kind] === 'string' && saved[kind].length >= 16)
    return { value: saved[kind], generated: true }
  saved[kind] = randomBytes(24).toString('base64url')
  writeFileSync(file, `${JSON.stringify(saved, null, 2)}\n`, { mode: 0o600 })
  return { value: saved[kind], generated: true }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const rootDir = path.resolve(envValue(env, 'LUMEN_ROOT', process.cwd()))
  const dataDir = path.resolve(rootDir, envValue(env, 'DATA_DIR', '.data'))
  mkdirSync(dataDir, { recursive: true })

  const port = positiveInt(envValue(env, 'PORT'), 8787)
  const courseId = resolveCourseKeyFromEnv(envValue(env, 'COURSE_ID'))
  const builtWebDir = path.join(rootDir, 'dist', 'web')
  const builtDeckDir = path.join(rootDir, 'dist', courseId === 'set-theory' ? 'deck-set-theory' : 'deck')
  const host = loadOrCreateRuntimeSecret(dataDir, env, 'hostKey')
  const mcp = loadOrCreateRuntimeSecret(dataDir, env, 'mcpToken')
  const generatedSecrets: string[] = []
  if (host.generated)
    generatedSecrets.push('HOST_KEY')
  if (mcp.generated)
    generatedSecrets.push('MCP_TOKEN')

  return {
    rootDir,
    dataDir,
    port,
    webOrigin: envValue(env, 'WEB_ORIGIN', 'http://localhost:5173').replace(/\/+$/, ''),
    publicUrl: envValue(env, 'PUBLIC_URL', `http://localhost:${port}`).replace(/\/+$/, ''),
    hostKey: host.value,
    mcpToken: mcp.value,
    roomId: envValue(env, 'ROOM_ID', 'lumen-101').toLowerCase(),
    courseId,
    deckUrl: envValue(env, 'SLIDEV_URL', 'http://127.0.0.1:3030').replace(/\/+$/, ''),
    builtWebDir,
    builtDeckDir,
    isProductionAssets: existsSync(path.join(builtWebDir, 'index.html')),
    generatedSecrets,
    aiDefaults: {
      providerName: envValue(env, 'AI_PROVIDER_NAME', 'DeepSeek'),
      baseUrl: envValue(env, 'AI_BASE_URL', 'https://api.deepseek.com/v1').replace(/\/+$/, ''),
      model: envValue(env, 'AI_MODEL', 'deepseek-chat'),
      apiKey: envValue(env, 'AI_API_KEY'),
      ttsEnabled: booleanValue(envValue(env, 'AI_TTS_ENABLED'), Boolean(envValue(env, 'AI_API_KEY'))),
      ttsBaseUrl: envValue(env, 'AI_TTS_BASE_URL', envValue(env, 'AI_BASE_URL', 'https://api.deepseek.com/v1')).replace(/\/+$/, ''),
      ttsVoice: envValue(env, 'AI_TTS_VOICE', 'stella') === 'tide' ? 'tide' : 'stella',
      requireModel: booleanValue(envValue(env, 'AI_REQUIRE_MODEL'), false),
    },
  }
}

function resolveCourseKeyFromEnv(value: string): 'ai-literacy' | 'set-theory' {
  const key = value.trim().toLowerCase()
  return key === 'set-theory' || key === 'set-theory-01' ? 'set-theory' : 'ai-literacy'
}

export function secretsMatch(provided: string | undefined | null, expected: string): boolean {
  if (!provided)
    return false
  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  if (a.length !== b.length)
    return false
  return timingSafeEqual(a, b)
}
