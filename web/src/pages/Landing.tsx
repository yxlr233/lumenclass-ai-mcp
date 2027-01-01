import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Clock,
  Copy,
  GraduationCap,
  Highlighter,
  KeyRound,
  Layers,
  MessageSquare,
  MousePointer2,
  Plug,
  Presentation,
  Radio,
  Sparkles,
  Users,
  Vote,
} from 'lucide-react'
import type { PublicOverview } from '../../../shared/types'
import { apiJson } from '../lib/api'
import { copyText } from '../lib/format'
import { Brand } from '../components/Brand'

const FALLBACK_CHAPTERS = [
  { name: '开场', range: '01–02', label: '先看一眼整张地图', accent: '#ffb224', chapter: '开场' },
  { name: '模型如何思考', range: '03–06', label: 'Token、预测、注意力与训练', accent: '#ff6b4a', chapter: '01 模型如何思考' },
  { name: '从对话到行动', range: '07–09', label: 'Agent、MCP 与现场实验', accent: '#2fb89b', chapter: '02 从对话到行动' },
  { name: '与 AI 同行', range: '10–12', label: '护栏、常见误解与收束', accent: '#7aa5ff', chapter: '03 与 AI 同行' },
]

export default function Landing() {
  const [overview, setOverview] = useState<PublicOverview | null>(null)
  const [offline, setOffline] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const data = await apiJson<PublicOverview>('/api/public/overview')
        if (alive) {
          setOverview(data)
          setOffline(false)
        }
      }
      catch {
        if (alive)
          setOffline(true)
      }
    }
    void load()
    const timer = window.setInterval(load, 5000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    if (!copied)
      return
    const timer = window.setTimeout(() => setCopied(false), 2200)
    return () => window.clearTimeout(timer)
  }, [copied])

  const live = overview?.live ?? false
  const roomId = overview?.roomId ?? 'lumen-101'
  const joinHref = `/live?room=${encodeURIComponent(roomId)}`
  const slides = overview?.course.slides ?? []
  const currentPage = overview?.currentPage ?? 1
  const totalSlides = overview?.totalSlides ?? 12
  const totalMinutes = overview?.course.totalMinutes ?? 45
  const chapterPalette = ['#ffb224', '#ff6b4a', '#2fb89b', '#7aa5ff', '#e5798a']
  const chapters = slides.length > 0
    ? [...new Set(slides.map(s => s.chapter))].map((chapter, index) => {
        const items = slides.filter(s => s.chapter === chapter)
        const first = items[0]?.index ?? 1
        const last = items[items.length - 1]?.index ?? first
        return {
          name: chapter.replace(/^\d+\s*/, ''),
          range: `${String(first).padStart(2, '0')}–${String(last).padStart(2, '0')}`,
          label: items.map(s => s.title).join(' · '),
          accent: chapterPalette[index % chapterPalette.length],
          chapter,
        }
      })
    : FALLBACK_CHAPTERS
  const statusText = offline
    ? '服务连接中…'
    : live
      ? `正在直播 · 第 ${currentPage} / ${totalSlides} 页`
      : '课堂已就绪 · 随时开课'

  const copyInvite = async () => {
    const ok = await copyText(`${window.location.origin}${joinHref}`)
    if (ok)
      setCopied(true)
  }

  return (
    <div className="landing">
      <header className="landing-nav">
        <Brand />
        <nav className="landing-nav__links" aria-label="主导航">
          <a href="#features">课堂特色</a>
          <a href="#course">课程内容</a>
          <Link to="/integrations">MCP 集成</Link>
        </nav>
        <div className="landing-nav__actions">
          <Link to="/teach" className="btn btn--ghost btn--sm landing-nav__teach">
            <Presentation size={16} />
            讲师工作台
          </Link>
          <Link to={joinHref} className="btn btn--ink btn--sm">
            进入课堂
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero__copy">
            <div className="hero__badges">
              <span className="pill pill--ink"><span className="pill__mark">S</span> Slidev × MCP</span>
              <span className={`live-pill ${live ? 'is-live' : ''} ${offline ? 'is-offline' : ''}`}>
                <span className="live-pill__dot" />
                {statusText}
              </span>
            </div>
            <h1 className="hero__title">
              让每一页幻灯片，
              <br />
              <span className="hero__title-accent">
                都能开口讲课。
                <svg viewBox="0 0 360 18" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M4 11C70 3 158 4 221 8c46 3 87 4 135 1" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                  <path d="M22 16c68-5 136-4 204-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".45" />
                </svg>
              </span>
            </h1>
            <p className="hero__lead">
              LumenClass 把 Slidev 课件变成一间真正的实时教室：AI 助教能讲解、翻页、圈重点、发起投票；
              Claude、Cursor、Cline……<strong>任何支持 MCP 的 AI 工具</strong>，都能接入你的课堂。
            </p>
            <div className="hero__cta">
              <Link to={joinHref} className="btn btn--ink btn--lg">
                <GraduationCap size={20} />
                以学员身份进入
                <ArrowRight size={18} />
              </Link>
              <Link to="/teach" className="btn btn--outline btn--lg">
                <KeyRound size={17} />
                打开讲师工作台
              </Link>
            </div>
            <div className="hero__meta">
              <button type="button" className="room-chip" onClick={() => { void copyInvite() }} title="复制学员邀请链接">
                <span>课堂码</span>
                <strong>{roomId.toUpperCase()}</strong>
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
              <span className="hero__meta-text">{copied ? '邀请链接已复制' : '无需安装客户端 · 打开浏览器就能上课'}</span>
            </div>
            <div className="hero__stats">
              <div>
                <span className="hero__stat-num">{overview?.onlineCount ?? 0}</span>
                <span className="hero__stat-label"><Users size={14} /> 在线学员</span>
              </div>
              <div>
                <span className="hero__stat-num">{currentPage}<small> / {totalSlides}</small></span>
                <span className="hero__stat-label"><Layers size={14} /> 幻灯片进度</span>
              </div>
              <div>
                <span className="hero__stat-num">12</span>
                <span className="hero__stat-label"><Plug size={14} /> 个 MCP 教学工具</span>
              </div>
              <div>
                <span className="hero__stat-num">{totalMinutes}<small> min</small></span>
                <span className="hero__stat-label"><Clock size={14} /> 完整体验</span>
              </div>
            </div>
          </div>

          <div className="hero__visual" aria-label="LumenClass 实时课堂预览">
            <div className="hero__halo" />
            <div className="hero__arc" aria-hidden="true" />
            <div className="hero-stage">
              <div className="hero-stage__chrome">
                <div className="hero-stage__dots"><i /><i /><i /></div>
                <div className="hero-stage__url"><span className="hero-stage__lock" /> lumenclass / live</div>
                <div className="hero-stage__live"><span /> LIVE</div>
              </div>
              <div className="hero-stage__screen">
                <img
                  src="/hero-deck.png"
                  alt={`${overview?.course.title ?? 'LumenClass'} Slidev 课件`}
                  onError={(event) => { event.currentTarget.style.display = 'none' }}
                />
                <div className="hero-stage__fallback">
                  <span>{overview?.course.eyebrow ?? 'AI 素养通识课 · 第 03 讲'}</span>
                  <strong>{overview?.course.id === 'ai-literacy-03' || !overview ? <>从 Token<br />到 Agent</> : overview.course.title}</strong>
                  <em>{overview?.course.subtitle ?? '大模型如何思考，又如何行动'}</em>
                </div>
                <div className="hero-stage__annotation"><Highlighter size={15} /> 重点已圈出</div>
              </div>
              <div className="hero-stage__foot">
                <span><Radio size={14} /> 第 {currentPage} / {totalSlides} 页</span>
                <span>讲师端 · 学员端 · 同屏同步</span>
              </div>
            </div>

            <div className="hero-float hero-float--ai">
              <div className="hero-float__icon"><Sparkles size={17} /></div>
              <div>
                <div className="hero-float__label">AI 助教 <span>正在讲解</span></div>
                <p>“翻到第 4 页，我把这一页的重点圈出来了。”</p>
              </div>
            </div>
            <div className="hero-float hero-float--poll">
              <div className="hero-float__poll-head"><Vote size={15} /> 随堂投票 <span>24 人已答</span></div>
              <div className="hero-float__bar"><i style={{ width: '18%' }} /><b>A</b><em>18%</em></div>
              <div className="hero-float__bar hero-float__bar--win"><i style={{ width: '68%' }} /><b>B</b><em>68%</em></div>
              <div className="hero-float__bar"><i style={{ width: '14%' }} /><b>C</b><em>14%</em></div>
            </div>
            <div className="hero-float hero-float--mcp">
              <span className="hero-float__pulse" />
              <Plug size={15} />
              <div><strong>MCP 已连接</strong><span>任意 AI 工具都能接管课堂</span></div>
            </div>
            <div className="hero__spark hero__spark--1">✦</div>
            <div className="hero__spark hero__spark--2">✦</div>
            <div className="hero__doodle" aria-hidden="true">
              <svg viewBox="0 0 120 70">
                <path d="M6 8c32 2 60 17 70 44" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 8" />
                <path d="m67 46 10 10 10-14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
        </section>

        <section className="ticker" aria-label="功能亮点">
          <div className="ticker__track">
            {[0, 1].map(copy => (
              <div className="ticker__group" key={copy} aria-hidden={copy === 1}>
                {['Slidev 原生渲染', '实时同步翻页', 'AI 讲解字幕', '随堂投票', '学员提问与举手', '线上标注与圈重点', 'MCP Streamable HTTP', 'stdio 桥接任意客户端', '本地导学模式'].map(item => (
                  <span key={item}><span className="ticker__star">✦</span>{item}</span>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="landing-section features" id="features">
          <div className="section-head">
            <div>
              <div className="eyebrow">ONE CLASSROOM · THREE PERSPECTIVES</div>
              <h2>一间教室，<span className="serif-accent">三种视角。</span></h2>
            </div>
            <p>不是把 PPT 搬到网页上，而是把「讲、学、答、练」重新放回同一块活着的屏幕。</p>
          </div>
          <div className="bento">
            <article className="bento-card bento-card--studio">
              <div className="bento-card__top">
                <span className="pill pill--onDark"><Presentation size={14} /> 讲师工作台</span>
                <span className="bento-card__num">01</span>
              </div>
              <h3>讲台，在你手里，<br />也在 AI 手里。</h3>
              <p>用键盘、按钮或一句话控制课堂。标注工具栏让重点落在幻灯片上，AI 助教把翻页、圈画和讲解串成一次流畅的演出。</p>
              <div className="bento-mock bento-mock--studio">
                <div className="bento-mock__bar">
                  <span className="dot dot--coral" /> 正在直播
                  <span className="bento-mock__page">04 / 12</span>
                </div>
                <div className="bento-mock__canvas">
                  <div className="bento-mock__kicker">01 · 预测机器</div>
                  <div className="bento-mock__title">本质：一场下一个词的接龙</div>
                  <div className="bento-mock__bars">
                    <span style={{ width: '58%' }}>好 <i>62%</i></span>
                    <span style={{ width: '28%' }}>不错 <i>18%</i></span>
                    <span style={{ width: '16%' }}>热 <i>9%</i></span>
                  </div>
                  <div className="bento-mock__highlight">概率分布 <MousePointer2 size={12} /></div>
                </div>
              </div>
              <Link to="/teach" className="text-link text-link--light">打开讲师工作台 <ArrowUpRight size={16} /></Link>
            </article>

            <article className="bento-card bento-card--student">
              <div className="bento-card__top">
                <span className="pill pill--paper"><GraduationCap size={14} /> 学员教室</span>
                <span className="bento-card__num">02</span>
              </div>
              <h3>抬头看幻灯片，<br />低头就能互动。</h3>
              <p>每翻一页、每段 AI 讲解、每次投票和标注，都实时同步到学员屏幕。提问、举手、传表情，课堂不再安静。</p>
              <div className="bento-mock bento-mock--student">
                <div className="bento-chat bento-chat--ai">
                  <div className="bento-chat__avatar"><Sparkles size={13} /></div>
                  <div><span>AI 助教 · 正在讲解</span><p>模型不是想好整段话再吐出来，而是像接龙一样，一次预测一个 token……</p></div>
                </div>
                <div className="bento-chat bento-chat--me">
                  <div><span>林同学</span><p>“它”为什么更可能指小猫呀？</p></div>
                  <div className="bento-chat__avatar bento-chat__avatar--paper">林</div>
                </div>
                <div className="bento-vote-row"><Vote size={13} /> 随堂投票 <b>B · 68%</b> <span>已公布</span></div>
              </div>
              <Link to={joinHref} className="text-link">进入学员教室 <ArrowRight size={16} /></Link>
            </article>

            <article className="bento-card bento-card--mcp">
              <div className="bento-card__top">
                <span className="pill pill--ink"><Plug size={14} /> MCP 集成中心</span>
                <span className="bento-card__num">03</span>
              </div>
              <div className="bento-mcp-grid">
                <div>
                  <h3>任何 MCP 工具，<br />都能成为你的助教。</h3>
                  <p>一份标准配置，把课堂接进 Claude Desktop、Cursor、Cline、Cherry Studio 或你自己的 Agent。12 个工具覆盖读取、翻页、标注、投票与讲解。</p>
                  <Link to="/integrations" className="text-link">查看接入配置 <ArrowRight size={16} /></Link>
                </div>
                <div className="code-window" aria-label="MCP 工具调用示例">
                  <div className="code-window__bar"><span /><span /><span /><em>mcp · lumen-class</em></div>
                  <pre><code><i>→</i> tool_call <b>classroom_go_to_slide</b>{'('}
{'{ '}page: <u>8</u>{' }'}{')'}</code></pre>
                  <pre><code><i>←</i> result <span>{'{ ok: true, page: 8 }'}</span></code></pre>
                  <pre><code><i>→</i> tool_call <b>classroom_narrate</b>{'('}
{'{ text: "MCP 就像…" }'}{')'}</code></pre>
                  <div className="code-window__status"><span /> 学员端已同步 <span className="code-window__time">0.42s</span></div>
                </div>
              </div>
            </article>
          </div>
        </section>

        <section className="landing-section course-section" id="course">
          <div className="course-panel">
            <div className="course-panel__intro">
              <div className="eyebrow eyebrow--light">THE LESSON · {totalMinutes} MINUTES</div>
              <h2>今天这堂课，<br /><span>不讲黑话。</span></h2>
              <p>{overview?.course.description ?? '从一句话被拆成 Token 开始，一路走到会调用工具的 Agent。每个概念都配一张图、一个比喻和一次现场实验。'}</p>
              <div className="course-panel__meta">
                <span><BookOpen size={15} /> {slides.length || 12} 页 Slidev</span>
                <span><Clock size={15} /> {totalMinutes} 分钟</span>
                <span><Sparkles size={15} /> 3 次随堂互动</span>
              </div>
              <div className="course-panel__badge">
                <div className="course-panel__badge-icon"><Sparkles size={20} /></div>
                <div>
                  <strong>{overview?.course.title ?? '从 Token 到 Agent'}</strong>
                  <span>{overview?.course.subtitle ?? '大模型如何思考，又如何行动'}</span>
                </div>
              </div>
              <div className="course-panel__actions">
                <Link to={joinHref} className="btn btn--coral btn--lg">进入这堂课 <ArrowRight size={18} /></Link>
                <Link to="/teach" className="btn btn--onDarkGhost btn--lg">以讲师身份预览</Link>
              </div>
            </div>
            <div className="course-panel__chapters">
              {chapters.map((chapter, index) => {
                const chapterSlides = slides.filter(s => s.chapter === chapter.chapter)
                const isCurrent = live && chapterSlides.some(s => s.index === currentPage)
                return (
                  <div className={`chapter-row ${isCurrent ? 'is-current' : ''}`} key={chapter.name} style={{ '--accent': chapter.accent } as CSSProperties}>
                    <div className="chapter-row__num">0{index + 1}</div>
                    <div className="chapter-row__main">
                      <div className="chapter-row__heading">
                        <h3>{chapter.name}</h3>
                        <span>{chapter.range}</span>
                      </div>
                      <p>{chapter.label}</p>
                      {chapterSlides.length > 0 && (
                        <div className="chapter-row__slides">
                          {chapterSlides.map(s => (
                            <span key={s.index} className={isCurrent && s.index === currentPage ? 'is-now' : ''}>
                              {s.index}. {s.title}
                              {isCurrent && s.index === currentPage && <i>正在讲</i>}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="chapter-row__arrow"><ArrowUpRight size={18} /></div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <section className="landing-section start-section" id="start">
          <div className="section-head section-head--center">
            <div>
              <div className="eyebrow">START IN 3 MINUTES</div>
              <h2>三步，让课堂<span className="serif-accent">活起来。</span></h2>
            </div>
          </div>
          <div className="steps-grid">
            <div className="step-card">
              <div className="step-card__top"><span>01</span><Presentation size={24} /></div>
              <h3>讲师打开工作台</h3>
              <p>用项目 <code>.env</code> 里的 <code>HOST_KEY</code> 解锁。无需安装客户端，浏览器就是你的讲台。</p>
              <div className="step-card__mock step-card__mock--key"><KeyRound size={16} /><span>HOST_KEY</span><i>••••••••••••••••</i><b>解锁</b></div>
            </div>
            <div className="step-card">
              <div className="step-card__top"><span>02</span><Users size={24} /></div>
              <h3>把课堂码交给学员</h3>
              <p>分享链接或课堂码，学员输入昵称即可加入。幻灯片、AI 讲解、标注、投票与提问实时同步。</p>
              <div className="step-card__mock step-card__mock--code"><span>课堂码</span><strong>{roomId.toUpperCase()}</strong><i><Copy size={13} /> 复制邀请链接</i></div>
            </div>
            <div className="step-card">
              <div className="step-card__top"><span>03</span><Sparkles size={24} /></div>
              <h3>对 AI 说一句话</h3>
              <p>在 AI 助教里输入「解释这一页，并圈出重点」，或在任意 MCP 客户端里下达同样的指令。</p>
              <div className="step-card__mock step-card__mock--prompt"><MessageSquare size={15} /><span>把 MCP 的重点圈出来</span><i><ArrowRight size={14} /></i></div>
            </div>
          </div>
        </section>

        <section className="landing-cta">
          <div className="landing-cta__inner">
            <div>
              <div className="eyebrow eyebrow--light">READY FOR YOUR NEXT CLASS?</div>
              <h2>下一堂课，<br />让幻灯片自己会讲。</h2>
            </div>
            <div className="landing-cta__actions">
              <Link to="/teach" className="btn btn--paper btn--lg"><Presentation size={18} /> 打开讲师工作台 <ArrowRight size={18} /></Link>
              <Link to="/integrations" className="btn btn--onDarkGhost btn--lg"><Plug size={17} /> 查看 MCP 接入方式</Link>
            </div>
          </div>
          <div className="landing-cta__lines" aria-hidden="true"><i /><i /><i /><i /></div>
        </section>
      </main>

      <footer className="landing-footer">
        <Brand tone="ink" />
        <p>AI × MCP 实时授课系统 · 基于 Slidev 构建 · 为真实课堂而造</p>
        <div className="landing-footer__links">
          <Link to="/teach">讲师工作台</Link>
          <Link to={joinHref}>学员教室</Link>
          <Link to="/integrations">MCP 集成</Link>
        </div>
      </footer>
    </div>
  )
}
