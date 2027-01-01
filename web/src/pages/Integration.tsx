import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Code2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Plug,
  Server,
  Settings2,
  ShieldCheck,
  Sparkles,
  Terminal,
  Users,
} from 'lucide-react'
import type { AiSettingsView, IntegrationInfo } from '../../../shared/types'
import { AiSettingsDialog } from '../components/AiSettingsDialog'
import { Brand } from '../components/Brand'
import { HostGate } from '../components/HostGate'
import { ApiError, errorMessage, hostFetch } from '../lib/api'
import { clearHostKey, getHostKey, setHostKey } from '../lib/auth'
import { copyText, relativeTime } from '../lib/format'

export default function Integration() {
  const [hostKey, setKeyState] = useState(() => getHostKey())
  const lock = useCallback(() => {
    clearHostKey()
    setKeyState('')
  }, [])

  useEffect(() => {
    document.title = 'MCP 集成中心 · LumenClass'
  }, [])

  if (!hostKey) {
    return (
      <HostGate
        eyebrow="MCP INTEGRATION"
        title="MCP 集成中心"
        subtitle="解锁后查看这间课堂的 MCP 端点、访问令牌与任意 AI 工具的接入配置。"
        onUnlocked={(key) => { setHostKey(key); setKeyState(key) }}
      />
    )
  }
  return <IntegrationCenter hostKey={hostKey} onLock={lock} />
}

function IntegrationCenter({ hostKey, onLock }: { hostKey: string; onLock: () => void }) {
  const [info, setInfo] = useState<IntegrationInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [showToken, setShowToken] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [copied, setCopied] = useState('')
  const [toast, setToast] = useState('')
  const copyTimer = useRef<number | null>(null)
  const toastTimer = useRef<number | null>(null)

  const load = useCallback(async (silent = false) => {
    if (!silent)
      setLoading(true)
    try {
      const data = await hostFetch<IntegrationInfo>('/api/host/integration', hostKey)
      setInfo(data)
      setLoadError('')
    }
    catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onLock()
        return
      }
      if (!silent)
        setLoadError(errorMessage(error))
    }
    finally {
      if (!silent)
        setLoading(false)
    }
  }, [hostKey, onLock])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => { void load(true) }, 3500)
    return () => {
      window.clearInterval(timer)
      if (copyTimer.current)
        window.clearTimeout(copyTimer.current)
      if (toastTimer.current)
        window.clearTimeout(toastTimer.current)
    }
  }, [load])

  const notify = (message: string) => {
    setToast(message)
    if (toastTimer.current)
      window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2600)
  }

  const handleCopy = async (id: string, text: string, message: string) => {
    if (await copyText(text)) {
      setCopied(id)
      notify(message)
      if (copyTimer.current)
        window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopied(''), 2000)
    }
    else {
      notify('复制失败，请手动选择并复制文本')
    }
  }

  if (loading && !info) {
    return (
      <div className="integration integration--loading">
        <Brand />
        <LoaderCircle size={28} className="spin" />
        <p>正在读取 MCP 接入信息…</p>
      </div>
    )
  }

  if (loadError && !info) {
    return (
      <div className="integration integration--loading">
        <Brand />
        <div className="integration-error">
          <h1>无法读取集成信息</h1>
          <p>{loadError}</p>
          <button type="button" className="btn btn--ink" onClick={() => { void load() }}>重试</button>
        </div>
      </div>
    )
  }

  if (!info)
    return null

  const tokenShown = showToken ? info.mcp.token : '•'.repeat(24)
  const httpConfig = JSON.stringify({
    mcpServers: {
      'lumen-class': {
        type: 'http',
        url: info.mcp.httpUrl,
        headers: { Authorization: `Bearer ${info.mcp.token}` },
      },
    },
  }, null, 2)
  const stdioConfig = JSON.stringify({
    mcpServers: {
      'lumen-class': {
        command: 'node',
        args: [info.mcp.stdioPath],
        env: {
          LUMEN_MCP_URL: info.mcp.httpUrl,
          LUMEN_MCP_TOKEN: info.mcp.token,
        },
      },
    },
  }, null, 2)
  const httpConfigDisplay = showToken ? httpConfig : httpConfig.split(info.mcp.token).join(tokenShown)
  const stdioConfigDisplay = showToken ? stdioConfig : stdioConfig.split(info.mcp.token).join(tokenShown)
  const hasKey = info.ai.hasKey

  const onAiSaved = (saved: AiSettingsView, message: string) => {
    setInfo(prev => prev ? { ...prev, ai: saved } : prev)
    notify(message)
  }

  return (
    <div className="integration">
      <header className="integration-nav">
        <Brand />
        <div className="integration-nav__links">
          <Link to="/teach"><ArrowLeft size={15} /> 返回讲师工作台</Link>
          <Link to="/">课堂首页</Link>
        </div>
      </header>

      <main className="integration-main">
        <section className="integration-hero">
          <div className="integration-hero__glow" aria-hidden="true" />
          <div className="integration-hero__copy">
            <div className="eyebrow eyebrow--light">MCP INTEGRATION CENTER</div>
            <h1>让任何 AI，<br /><span>走进你的课堂。</span></h1>
            <p>把这间实时课堂接进你正在使用的 AI 工具。读取当前页、翻页、标注、发起投票、向学员讲解——只需要一份标准 MCP 配置。</p>
            <div className="integration-hero__endpoint">
              <span className="integration-hero__endpoint-label"><Plug size={14} /> Streamable HTTP 端点</span>
              <code>{info.mcp.httpUrl}</code>
              <button type="button" onClick={() => { void handleCopy('endpoint', info.mcp.httpUrl, 'MCP 端点已复制') }} aria-label="复制 MCP 端点">
                {copied === 'endpoint' ? <Check size={15} /> : <Copy size={15} />}
              </button>
            </div>
          </div>
          <div className="integration-hero__stats">
            <div className="hero-stat"><span className="hero-stat__icon"><Plug size={20} /></span><strong>{info.mcp.tools.length}</strong><small>个课堂工具</small></div>
            <div className="hero-stat"><span className="hero-stat__icon"><Server size={20} /></span><strong>2</strong><small>种传输方式</small></div>
            <div className="hero-stat"><span className="hero-stat__icon"><Users size={20} /></span><strong>{info.clients.length}</strong><small>个已发现客户端</small></div>
            <div className="hero-stat"><span className="hero-stat__icon"><Sparkles size={20} /></span><strong>{hasKey ? info.ai.providerName : '本地导学'}</strong><small>当前 AI 引擎</small></div>
          </div>
        </section>

        <section className="integration-section">
          <div className="integration-section__head">
            <div>
              <div className="eyebrow">01 · CONNECT</div>
              <h2>选一种方式，<span className="serif-accent">把课堂接进去。</span></h2>
            </div>
            <p>远程客户端优先使用 Streamable HTTP；只支持本地 stdio 的桌面客户端，使用随项目构建好的桥接脚本。</p>
          </div>
          <div className="connect-grid">
            <article className="connect-card">
              <div className="connect-card__head">
                <span className="connect-card__icon"><Code2 size={20} /></span>
                <div>
                  <h3>Streamable HTTP</h3>
                  <p>推荐 · 适用于 VS Code、Dify、Cherry Studio 与支持远程 MCP 的客户端</p>
                </div>
                <span className="tag tag--mint">远程</span>
              </div>
              <div className="secret-box">
                <div>
                  <span>访问令牌 <em>Authorization: Bearer</em></span>
                  <code>{tokenShown}</code>
                </div>
                <div className="secret-box__actions">
                  <button type="button" className="icon-btn" onClick={() => setShowToken(v => !v)} title={showToken ? '隐藏令牌' : '显示令牌'} aria-label={showToken ? '隐藏令牌' : '显示令牌'}>
                    {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                  <button type="button" className="icon-btn" onClick={() => { void handleCopy('token', info.mcp.token, 'MCP 令牌已复制') }} title="复制令牌" aria-label="复制令牌">
                    {copied === 'token' ? <Check size={16} /> : <Copy size={16} />}
                  </button>
                </div>
              </div>
              <div className="code-block">
                <div className="code-block__bar"><span>JSON · 通用 mcpServers 配置</span><button type="button" onClick={() => { void handleCopy('http', httpConfig, 'HTTP MCP 配置已复制') }}>{copied === 'http' ? <Check size={14} /> : <Copy size={14} />}{copied === 'http' ? '已复制' : '复制配置'}</button></div>
                <pre><code>{httpConfigDisplay}</code></pre>
              </div>
              <p className="connect-card__note"><ShieldCheck size={14} /> 令牌是课堂的写权限。请只粘贴到你信任的 AI 工具，不要提交到公开仓库。</p>
            </article>

            <article className="connect-card">
              <div className="connect-card__head">
                <span className="connect-card__icon connect-card__icon--amber"><Terminal size={20} /></span>
                <div>
                  <h3>stdio 桥接</h3>
                  <p>适用于 Claude Desktop、Cursor、Cline 等只支持本地进程的客户端</p>
                </div>
                <span className="tag tag--amber">本地</span>
              </div>
              <div className="bridge-status">
                <span className={`bridge-status__dot ${info.mcp.stdioBuilt ? 'is-ok' : 'is-warn'}`} />
                <div>
                  <strong>{info.mcp.stdioBuilt ? '桥接脚本已就绪' : '桥接脚本尚未构建'}</strong>
                  <code title={info.mcp.stdioPath}>{info.mcp.stdioPath}</code>
                </div>
                {!info.mcp.stdioBuilt && <span className="bridge-status__hint">运行 pnpm build 后可用</span>}
              </div>
              <div className="code-block">
                <div className="code-block__bar"><span>JSON · Claude Desktop / Cursor</span><button type="button" onClick={() => { void handleCopy('stdio', stdioConfig, 'stdio MCP 配置已复制') }}>{copied === 'stdio' ? <Check size={14} /> : <Copy size={14} />}{copied === 'stdio' ? '已复制' : '复制配置'}</button></div>
                <pre><code>{stdioConfigDisplay}</code></pre>
              </div>
              <div className="connect-steps">
                <span><i>1</i> 复制左侧 JSON</span>
                <span><i>2</i> 粘贴到客户端的 MCP 配置并重启</span>
                <span><i>3</i> 对 AI 说：「把课堂翻到第 8 页，并讲解 MCP」</span>
              </div>
              <p className="connect-card__note"><Terminal size={14} /> 客户端启动桥接需要系统 PATH 中有 Node.js 22+；也可把 <code>command</code> 改为本机 node 的绝对路径。</p>
            </article>
          </div>
          <div className="integration-callout">
            <div className="integration-callout__icon"><Sparkles size={18} /></div>
            <div>
              <strong>接入后，先试试这句话</strong>
              <p>“读取课堂当前状态，翻到第 8 页，圈出 MCP 的核心图，用两句话向学员解释 N+M，然后发起随堂投票并等大家作答。”</p>
            </div>
          </div>
        </section>

        <section className="integration-section">
          <div className="integration-section__head">
            <div>
              <div className="eyebrow">02 · AI ENGINE</div>
              <h2>内置 AI 助教，<span className="serif-accent">也能换成你的模型。</span></h2>
            </div>
            <p>工作台右侧的 AI 助教兼容所有 OpenAI Chat Completions + Tool Calling 服务。没有密钥？本地导学模式无需联网也能完成完整演示。</p>
          </div>
          <div className="engine-card">
            <div className="engine-card__main">
              <div className={`engine-card__status ${hasKey ? 'is-model' : 'is-demo'}`}>
                <span className="engine-card__pulse" />
                {hasKey ? '模型已连接' : '本地导学模式'}
              </div>
              <h3>{hasKey ? `${info.ai.providerName} · ${info.ai.model}` : '无需 API Key，也能把课讲起来'}</h3>
              <p>{hasKey ? 'AI 助教正在使用你配置的模型进行讲解与工具调用。' : '本地导学模式内置了本课的讲解、划重点、翻页、投票与学员问答逻辑。配置任意兼容模型后，还可以自由问答、即兴举例、现场出题。'}</p>
              <div className="engine-card__meta">
                <div><span>服务商</span><strong>{info.ai.providerName}</strong></div>
                <div><span>模型</span><strong>{info.ai.model}</strong></div>
                <div><span>Base URL</span><strong title={info.ai.baseUrl}>{info.ai.baseUrl}</strong></div>
                <div><span>API Key</span><strong>{info.ai.hasKey ? info.ai.keyHint : '未配置'}</strong></div>
              </div>
            </div>
            <div className="engine-card__side">
              <div className="engine-card__icon"><Sparkles size={26} /></div>
              <p>密钥只保存在本机的服务端存储中，前端只会拿到掩码。</p>
              <button type="button" className="btn btn--ink" onClick={() => setSettingsOpen(true)}><Settings2 size={16} /> 配置 AI 引擎</button>
            </div>
          </div>
        </section>

        <section className="integration-section">
          <div className="integration-section__head">
            <div>
              <div className="eyebrow">03 · TEACHING TOOLS</div>
              <h2>十二个工具，<span className="serif-accent">覆盖一堂课的现场。</span></h2>
            </div>
            <p>工具由同一个实时课堂服务执行。无论调用来自内置 AI 还是外部 MCP 客户端，学员端看到的都是同一份同步状态。</p>
          </div>
          <div className="tools-grid">
            {info.mcp.tools.map((tool, index) => {
              const firstLine = tool.description.split('\n')[0]
              return (
                <article className="tool-card" key={tool.name}>
                  <div className="tool-card__top">
                    <span className="tool-card__num">{String(index + 1).padStart(2, '0')}</span>
                    <span className="tool-card__name"><code>{tool.name}</code></span>
                  </div>
                  <h3>{tool.title}</h3>
                  <p title={tool.description}>{firstLine.length > 116 ? `${firstLine.slice(0, 116)}…` : firstLine}</p>
                </article>
              )
            })}
          </div>
        </section>

        <section className="integration-section">
          <div className="integration-section__head">
            <div>
              <div className="eyebrow">04 · LIVE CONNECTIONS</div>
              <h2>谁在连接，<span className="serif-accent">做了什么。</span></h2>
            </div>
            <p>接入成功的客户端与最近 40 次工具调用会实时显示在这里。此页每 3.5 秒自动刷新。</p>
          </div>
          <div className="activity-grid">
            <article className="activity-card">
              <div className="activity-card__head">
                <h3><Plug size={17} /> 已发现的客户端</h3>
                <span><span className="status-dot status-dot--mint" /> 每 3.5 秒刷新</span>
              </div>
              {info.clients.length === 0 ? (
                <div className="activity-empty">
                  <div><Server size={25} /></div>
                  <strong>还没有客户端完成握手</strong>
                  <span>复制上方任意一份配置到你的 AI 工具并重启，这里就会出现它的名字。</span>
                </div>
              ) : (
                <div className="client-list">
                  {info.clients.map(client => (
                    <div className="client-row" key={client.id}>
                      <span className={`client-row__icon ${client.transport === 'stdio' ? 'is-stdio' : ''}`}><Plug size={18} /></span>
                      <div className="client-row__main">
                        <strong>{client.name} <small>v{client.version}</small></strong>
                        <span>{client.transport === 'stdio' ? 'stdio 桥接' : 'Streamable HTTP'} · 最近活动 {relativeTime(client.lastSeen)}</span>
                      </div>
                      <span className="client-row__calls"><strong>{client.calls}</strong><small>次工具调用</small></span>
                    </div>
                  ))}
                </div>
              )}
            </article>
            <article className="activity-card">
              <div className="activity-card__head">
                <h3><Activity size={17} /> 最近工具调用</h3>
                <span><Clock size={13} /> 最新在前</span>
              </div>
              {info.activity.length === 0 ? (
                <div className="activity-empty">
                  <div><Activity size={25} /></div>
                  <strong>还没有调用记录</strong>
                  <span>连接客户端后，让 AI 说一句「读取课堂状态」，这条轨迹就会亮起来。</span>
                </div>
              ) : (
                <div className="trace-list">
                  {info.activity.map(item => (
                    <div className="trace-row" key={item.id}>
                      <span className={`trace-row__dot ${item.ok ? 'is-ok' : 'is-error'}`} />
                      <div className="trace-row__main">
                        <div><code>{item.tool}</code><em>{item.client}</em></div>
                        <p>{item.summary ?? (item.ok ? '调用成功' : '调用失败')}</p>
                      </div>
                      <div className="trace-row__meta"><span>{relativeTime(item.at)}</span><small>{item.durationMs} ms</small></div>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </div>
        </section>

        <section className="integration-bottom">
          <div>
            <div className="eyebrow eyebrow--light">NOW GO TEACH</div>
            <h2>配置好了？<br />回课堂，让 AI 接管一次。</h2>
          </div>
          <div className="integration-bottom__actions">
            <Link to="/teach" className="btn btn--paper btn--lg"><ArrowLeft size={18} /> 回到讲师工作台</Link>
            <Link to={`/live?room=${encodeURIComponent(info.roomId)}`} target="_blank" rel="noreferrer" className="btn btn--onDarkGhost btn--lg">打开学员视角 <ArrowUpRight size={17} /></Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <Brand tone="ink" />
        <p>LumenClass · MCP 集成中心 · 令牌与配置仅对持钥讲师可见</p>
        <div className="landing-footer__links">
          <Link to="/teach">讲师工作台</Link>
          <Link to="/">课堂首页</Link>
        </div>
      </footer>

      <AiSettingsDialog
        open={settingsOpen}
        settings={info.ai}
        hostKey={hostKey}
        onClose={() => setSettingsOpen(false)}
        onSaved={onAiSaved}
      />
      {toast && <div className="studio-toast" role="status">{toast}</div>}
    </div>
  )
}
