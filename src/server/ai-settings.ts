import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { AiSettingsView } from '../../shared/types'
import { AppError } from './errors'
import type { AiDefaults, AppConfig } from './config'

export interface EffectiveAiSettings extends AiDefaults {}

export interface AiSettingsUpdate {
  providerName?: string
  baseUrl?: string
  model?: string
  apiKey?: string
  clearKey?: boolean
}

function cleanText(value: unknown, field: string, max: number, fallback = ''): string {
  if (value === undefined)
    return fallback
  if (typeof value !== 'string')
    throw new AppError(`${field} 必须是文本`)
  const trimmed = value.trim()
  if (!trimmed && field !== 'API Key')
    throw new AppError(`${field} 不能为空`)
  if (trimmed.length > max)
    throw new AppError(`${field} 过长（最多 ${max} 个字符）`)
  return trimmed
}

function normalizeBaseUrl(value: string): string {
  let url: URL
  try {
    url = new URL(value)
  }
  catch {
    throw new AppError('Base URL 不是有效的网址')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:')
    throw new AppError('Base URL 仅支持 http:// 或 https://')
  if (url.username || url.password)
    throw new AppError('Base URL 不应包含用户名或密码')
  return value.replace(/\/+$/, '')
}

export class AiSettingsStore {
  private settings: EffectiveAiSettings
  private readonly file: string

  constructor(private readonly config: AppConfig) {
    this.file = path.join(config.dataDir, 'ai-settings.json')
    this.settings = { ...config.aiDefaults }
    this.load()
  }

  private load(): void {
    if (!existsSync(this.file))
      return
    try {
      const saved = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<EffectiveAiSettings>
      if (typeof saved.providerName === 'string')
        this.settings.providerName = saved.providerName
      if (typeof saved.baseUrl === 'string')
        this.settings.baseUrl = saved.baseUrl
      if (typeof saved.model === 'string')
        this.settings.model = saved.model
      if (typeof saved.apiKey === 'string')
        this.settings.apiKey = saved.apiKey
    }
    catch {
      // A corrupt settings file falls back to environment defaults.
    }
  }

  get(): EffectiveAiSettings {
    return { ...this.settings }
  }

  get mode(): 'demo' | 'model' {
    return this.settings.apiKey ? 'model' : 'demo'
  }

  view(): AiSettingsView {
    const key = this.settings.apiKey
    return {
      providerName: this.settings.providerName,
      baseUrl: this.settings.baseUrl,
      model: this.settings.model,
      hasKey: Boolean(key),
      keyHint: key ? `••••••••${key.slice(-4)}` : '',
      mode: this.mode,
    }
  }

  update(input: AiSettingsUpdate): AiSettingsView {
    const next = { ...this.settings }
    if (input.providerName !== undefined) {
      const providerName = cleanText(input.providerName, '服务商名称', 40)
      next.providerName = providerName
    }
    if (input.baseUrl !== undefined)
      next.baseUrl = normalizeBaseUrl(cleanText(input.baseUrl, 'Base URL', 400))
    if (input.model !== undefined)
      next.model = cleanText(input.model, '模型名称', 120)
    if (input.clearKey === true) {
      next.apiKey = ''
    }
    else if (typeof input.apiKey === 'string' && input.apiKey.trim()) {
      const key = input.apiKey.trim()
      if (key.length > 500)
        throw new AppError('API Key 过长')
      if (/\s/.test(key))
        throw new AppError('API Key 不应包含空格或换行')
      next.apiKey = key
    }

    mkdirSync(path.dirname(this.file), { recursive: true })
    writeFileSync(this.file, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 })
    this.settings = next
    return this.view()
  }
}
