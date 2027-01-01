import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react'
import { ApiError, errorMessage, hostFetch } from '../lib/api'
import { setHostKey } from '../lib/auth'
import { Brand } from './Brand'

interface HostGateProps {
  eyebrow?: string
  title?: string
  subtitle?: string
  onUnlocked: (key: string) => void
}

export function HostGate({
  eyebrow = 'TEACHING STUDIO',
  title = '讲师工作台',
  subtitle = '输入讲师密钥，开始一堂可以被 AI 接管的实时课。',
  onUnlocked,
}: HostGateProps) {
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = key.trim()
    if (!trimmed) {
      setError('请输入讲师密钥')
      return
    }
    setBusy(true)
    setError('')
    try {
      await hostFetch('/api/host/snapshot', trimmed)
      setHostKey(trimmed)
      onUnlocked(trimmed)
    }
    catch (err) {
      if (err instanceof ApiError && err.status === 401)
        setError('密钥不正确。请检查项目根目录 .env 里的 HOST_KEY。')
      else
        setError(errorMessage(err))
    }
    finally {
      setBusy(false)
    }
  }

  return (
    <div className="gate">
      <div className="gate__top">
        <Brand tone="paper" />
        <Link to="/" className="gate__back"><ArrowLeft size={16} /> 返回课堂首页</Link>
      </div>
      <div className="gate__grid">
        <section className="gate__intro">
          <div className="eyebrow eyebrow--light">{eyebrow}</div>
          <h1>把讲台交给<span>会思考</span>的幻灯片。</h1>
          <p>这里连接着 Slidev 课件、现场每一位学员，以及任意支持 MCP 的 AI 工具。</p>
          <ul className="gate__points">
            <li><ShieldCheck size={18} /> 密钥只保存在此浏览器与服务端内存中</li>
            <li><span className="gate__dot" /> 讲师写操作全部经过鉴权</li>
            <li><span className="gate__dot" /> 学员端只能加入、投票、提问与举手</li>
          </ul>
          <div className="gate__art" aria-hidden="true">
            <div className="gate__orb gate__orb--a" />
            <div className="gate__orb gate__orb--b" />
            <div className="gate__scribble">04</div>
            <div className="gate__scribble-label">page / live</div>
          </div>
        </section>
        <section className="gate__card">
          <div className="gate__icon"><KeyRound size={24} /></div>
          <div className="eyebrow">{eyebrow}</div>
          <h2>{title}</h2>
          <p className="gate__subtitle">{subtitle}</p>
          <form onSubmit={handleSubmit} className="gate__form">
            <label htmlFor="host-key">讲师密钥 <span>HOST_KEY</span></label>
            <div className={`gate__input ${error ? 'has-error' : ''}`}>
              <KeyRound size={17} />
              <input
                id="host-key"
                type="password"
                autoComplete="current-password"
                placeholder="粘贴 .env 里的 HOST_KEY"
                value={key}
                onChange={(event) => { setKey(event.target.value); if (error) setError('') }}
                disabled={busy}
                autoFocus
              />
            </div>
            {error && <div className="gate__error" role="alert">{error}</div>}
            <button type="submit" className="btn btn--coral gate__submit" disabled={busy}>
              {busy ? <LoaderCircle size={18} className="spin" /> : <ArrowRight size={18} />}
              {busy ? '正在验证…' : '解锁工作台'}
            </button>
          </form>
          <div className="gate__hint">
            <span>本地开发时，密钥位于项目根目录的 <code>.env</code> 文件中。</span>
            <span>也可以访问 <code>/teach?key=…</code> 快速进入。</span>
          </div>
        </section>
      </div>
      <div className="gate__footer">LumenClass · Slidev × MCP · 为真实课堂而造</div>
    </div>
  )
}
