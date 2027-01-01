import { useEffect, useState, type FormEvent } from 'react'
import { Check, Cpu, Eye, EyeOff, KeyRound, LoaderCircle, RotateCcw, ShieldCheck, Sparkles, X } from 'lucide-react'
import type { AiSettingsView } from '../../../shared/types'
import { errorMessage, hostJson } from '../lib/api'

interface AiSettingsDialogProps {
  open: boolean
  settings: AiSettingsView | null
  hostKey: string
  onClose: () => void
  onSaved: (settings: AiSettingsView, message: string) => void
}

const PRESETS = [
  { id: 'deepseek', label: 'DeepSeek', providerName: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { id: 'openai', label: 'OpenAI', providerName: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4.1-mini' },
  { id: 'qwen', label: '通义千问', providerName: '通义千问', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  { id: 'ollama', label: 'Ollama 本地', providerName: 'Ollama（本地）', baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5:7b' },
]

export function AiSettingsDialog({ open, settings, hostKey, onClose, onSaved }: AiSettingsDialogProps) {
  const [providerName, setProviderName] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [busy, setBusy] = useState<'save' | 'clear' | null>(null)
  const [error, setError] = useState('')
  const [preset, setPreset] = useState('deepseek')

  useEffect(() => {
    if (!open || !settings)
      return
    setProviderName(settings.providerName)
    setBaseUrl(settings.baseUrl)
    setModel(settings.model)
    setApiKey('')
    setError('')
    setBusy(null)
    const matched = PRESETS.find(p => p.baseUrl === settings.baseUrl && p.model === settings.model)
    setPreset(matched?.id ?? 'custom')
  }, [open, settings])

  useEffect(() => {
    if (!open)
      return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy)
        onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, busy, onClose])

  if (!open)
    return null

  const choosePreset = (id: string) => {
    setPreset(id)
    const found = PRESETS.find(p => p.id === id)
    if (found) {
      setProviderName(found.providerName)
      setBaseUrl(found.baseUrl)
      setModel(found.model)
    }
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy('save')
    setError('')
    try {
      const payload: Record<string, unknown> = {
        providerName: providerName.trim(),
        baseUrl: baseUrl.trim(),
        model: model.trim(),
      }
      if (apiKey.trim())
        payload.apiKey = apiKey.trim()
      const saved = await hostJson<AiSettingsView>('/api/host/ai/settings', hostKey, 'PUT', payload)
      onSaved(saved, saved.hasKey ? `已启用 ${saved.providerName} · ${saved.model}` : '已保存设置')
      onClose()
    }
    catch (err) {
      setError(errorMessage(err))
    }
    finally {
      setBusy(null)
    }
  }

  const handleClearKey = async () => {
    setBusy('clear')
    setError('')
    try {
      const saved = await hostJson<AiSettingsView>('/api/host/ai/settings', hostKey, 'PUT', { clearKey: true })
      onSaved(saved, '已切换为本地导学模式')
      onClose()
    }
    catch (err) {
      setError(errorMessage(err))
    }
    finally {
      setBusy(null)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
      <div className="modal ai-modal" role="dialog" aria-modal="true" aria-labelledby="ai-settings-title">
        <div className="ai-modal__head">
          <div className="ai-modal__icon"><Sparkles size={22} /></div>
          <div>
            <div className="eyebrow">AI ENGINE</div>
            <h2 id="ai-settings-title">配置 AI 助教引擎</h2>
          </div>
          <button type="button" className="icon-btn ai-modal__close" onClick={onClose} disabled={Boolean(busy)} aria-label="关闭">
            <X size={19} />
          </button>
        </div>
        <p className="ai-modal__lead">
          兼容所有支持 <strong>OpenAI Chat Completions + Tool Calling</strong> 的服务。API Key 只保存在本机服务端，不会发送到浏览器或第三方。
        </p>
        <form onSubmit={handleSubmit}>
          <div className="ai-presets" role="group" aria-label="服务商预设">
            {PRESETS.map(p => (
              <button key={p.id} type="button" className={`ai-preset ${preset === p.id ? 'is-active' : ''}`} onClick={() => choosePreset(p.id)}>
                {preset === p.id && <Check size={13} />}
                {p.label}
              </button>
            ))}
            <button type="button" className={`ai-preset ${preset === 'custom' ? 'is-active' : ''}`} onClick={() => setPreset('custom')}>
              {preset === 'custom' && <Check size={13} />}
              自定义
            </button>
          </div>
          <div className="ai-form-grid">
            <label className="field">
              <span>显示名称</span>
              <input value={providerName} onChange={e => setProviderName(e.target.value)} placeholder="例如 DeepSeek" maxLength={40} />
            </label>
            <label className="field">
              <span>模型名称</span>
              <input value={model} onChange={e => setModel(e.target.value)} placeholder="例如 deepseek-chat" maxLength={120} />
            </label>
            <label className="field field--wide">
              <span>Base URL <em>需包含版本路径，如 /v1</em></span>
              <input value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="https://api.deepseek.com/v1" spellCheck={false} />
            </label>
            <label className="field field--wide">
              <span>API Key <em>留空保持当前配置</em></span>
              <div className="key-input">
                <KeyRound size={16} />
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={e => setApiKey(e.target.value)}
                  placeholder={settings?.hasKey ? `已保存 ${settings.keyHint}，留空则保持不变` : '尚未配置密钥 · 当前使用本地导学模式'}
                  autoComplete="off"
                />
                <button type="button" onClick={() => setShowKey(v => !v)} aria-label={showKey ? '隐藏密钥' : '显示密钥'}>
                  {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="ai-modal__note">
            <ShieldCheck size={16} />
            <span>没有密钥也能上课：本地导学模式内置讲解、翻页、标注、投票和学员问答，无需联网。</span>
          </div>
          <div className="ai-modal__actions">
            {settings?.hasKey ? (
              <button type="button" className="btn btn--ghost btn--sm" onClick={handleClearKey} disabled={Boolean(busy)}>
                {busy === 'clear' ? <LoaderCircle size={15} className="spin" /> : <RotateCcw size={15} />}
                停用密钥，改用本地导学
              </button>
            ) : <span className="ai-modal__mode"><Cpu size={15} /> 当前：本地导学模式</span>}
            <div className="ai-modal__actions-right">
              <button type="button" className="btn btn--ghost btn--sm" onClick={onClose} disabled={Boolean(busy)}>取消</button>
              <button type="submit" className="btn btn--ink btn--sm" disabled={Boolean(busy)}>
                {busy === 'save' ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}
                {apiKey.trim() ? '保存并启用' : '保存设置'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
