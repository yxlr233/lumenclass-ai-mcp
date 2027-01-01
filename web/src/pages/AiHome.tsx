import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Clock,
  GraduationCap,
  Layers,
  LoaderCircle,
  Play,
  Presentation,
  Sparkles,
  WandSparkles,
} from 'lucide-react'
import type { AiLectureView } from './AiLecture'
import { apiJson, errorMessage } from '../lib/api'
import { relativeTime } from '../lib/format'
import { Brand } from '../components/Brand'

const SUGGESTIONS = ['概率论入门', '集合论入门', '导数与变化率', '什么是对称性']
const STAGES = ['理解主题与受众', '设计课程大纲', '生成 Slidev 幻灯片', '准备 AI 自动讲解']
const AUDIENCES = ['零基础学习者', '中学生', '大学生', '职场人', '对世界好奇的每一个人']
const LEVELS = ['零基础入门', '轻松科普', '大学先修']

export function sourceLabel(source: AiLectureView['source']): string {
  if (source === 'model')
    return '模型现场生成'
  if (source === 'offline-pack')
    return '离线知识包生成'
  return '离线导学模板生成'
}

export function statusLabel(status: AiLectureView['status']): string {
  if (status === 'playing')
    return 'AI 正在授课'
  if (status === 'complete')
    return '本课已讲完'
  if (status === 'error')
    return '授课中断'
  return '准备开讲'
}

export default function AiHome() {
  const navigate = useNavigate()
  const [topic, setTopic] = useState('')
  const [audience, setAudience] = useState(AUDIENCES[0])
  const [level, setLevel] = useState(LEVELS[0])
  const [generating, setGenerating] = useState(false)
  const [stage, setStage] = useState(0)
  const [error, setError] = useState('')
  const [lectures, setLectures] = useState<AiLectureView[]>([])

  useEffect(() => {
    document.title = 'LumenClass · 说一个主题，AI 现场开课'
    let alive = true
    apiJson<{ lectures: AiLectureView[] }>('/api/ai/lectures')
      .then(data => { if (alive) setLectures(data.lectures) })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (!generating)
      return
    const timer = window.setInterval(() => setStage(s => Math.min(s + 1, STAGES.length - 1)), 1100)
    return () => window.clearInterval(timer)
  }, [generating])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = topic.trim()
    if (trimmed.length < 2) {
      setError('先告诉我一个想学的主题，至少 2 个字')
      return
    }
    setGenerating(true)
    setStage(0)
    setError('')
    try {
      const result = await apiJson<{ ok: boolean; lecture: AiLectureView }>('/api/ai/lectures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: trimmed, audience, level }),
      })
      navigate(`/lecture/${result.lecture.id}`)
    }
    catch (err) {
      setError(errorMessage(err))
    }
    finally {
      setGenerating(false)
    }
  }

  return (
    <div className="ai-home">
      <nav className="ai-nav">
        <Brand />
        <div className="ai-nav__links">
          <a href="#how">它怎么上课</a>
          <a href="#recent">最近课堂</a>
          <a href="https://github.com/yxlr233/lumenclass-ai-mcp" target="_blank" rel="noreferrer">GitHub</a>
        </div>
        <span className="ai-nav__badge"><i /> AI-ONLY CLASSROOM</span>
      </nav>

      <main>
        <section className="ai-hero">
          <div className="ai-hero__copy">
            <div className="eyebrow"><Sparkles size={14} /> ZERO TEACHER · PURE AI</div>
            <h1>说一个主题，<br /><span>AI 现场开一堂课。</span></h1>
            <p className="ai-hero__lead">
              不再有讲师工作台，也不用手动翻页。告诉我你想学什么，AI 会现场设计课程、生成 Slidev 课件，然后自己站上讲台，一页一页讲给你听。
            </p>

            <form className="ai-create" onSubmit={handleSubmit}>
              <label htmlFor="lecture-topic">今天想学什么？</label>
              <div className="ai-create__input">
                <WandSparkles size={20} />
                <input
                  id="lecture-topic"
                  value={topic}
                  onChange={(event) => { setTopic(event.target.value); if (error) setError('') }}
                  placeholder="例如：概率论入门、导数与变化率……"
                  maxLength={40}
                  disabled={generating}
                  autoComplete="off"
                />
                <span>{topic.length}/40</span>
              </div>
              <div className="ai-create__row">
                <label>
                  <span><GraduationCap size={14} /> 讲给谁听</span>
                  <select value={audience} onChange={event => setAudience(event.target.value)} disabled={generating}>
                    {AUDIENCES.map(item => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label>
                  <span><Layers size={14} /> 难度</span>
                  <select value={level} onChange={event => setLevel(event.target.value)} disabled={generating}>
                    {LEVELS.map(item => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <button type="submit" className="btn btn--coral ai-create__submit" disabled={generating || topic.trim().length < 2}>
                  {generating ? <LoaderCircle size={18} className="spin" /> : <Sparkles size={18} />}
                  {generating ? '正在现场生成…' : '生成课件并开课'}
                  {!generating && <ArrowRight size={18} />}
                </button>
              </div>
              {error && <div className="ai-create__error" role="alert"><AlertCircle size={16} /> {error}</div>}
              {generating && (
                <div className="ai-progress" aria-live="polite">
                  {STAGES.map((item, index) => (
                    <span key={item} className={index < stage ? 'is-done' : index === stage ? 'is-active' : ''}>
                      {index < stage ? <Check size={13} /> : index === stage ? <LoaderCircle size={13} className="spin" /> : <i />}
                      {item}
                    </span>
                  ))}
                </div>
              )}
            </form>

            <div className="ai-suggestions">
              <span>没想好？试试</span>
              {SUGGESTIONS.map(item => (
                <button key={item} type="button" onClick={() => { setTopic(item); setError('') }} disabled={generating}>
                  {item}<ChevronRight size={13} />
                </button>
              ))}
            </div>
            <p className="ai-hero__hint">
              <i /> 配置 AI 模型后可生成任意主题；当前演示模式内置了概率论、集合论等现场生成知识包。
            </p>
          </div>

          <div className="ai-hero__visual" aria-hidden="true">
            <div className="ai-halo" />
            <div className="ai-mock">
              <div className="ai-mock__bar"><span><i /><i /><i /></span><em>lumenclass / live</em><b><i /> AI 授课中</b></div>
              <div className="ai-mock__slide">
                <small>AI 现场生成 · 数学通识</small>
                <h3>概率论入门</h3>
                <p>从随机事件到不确定性的一把尺子</p>
                <div className="ai-mock__formula">P(A | B) = P(A ∩ B) / P(B)</div>
                <div className="ai-mock__cards"><span>随机事件</span><span>概率公理</span><span>贝叶斯更新</span></div>
              </div>
              <div className="ai-mock__foot"><span>Slidev 实时渲染</span><span>AI 自动翻页 · 自动讲解</span></div>
            </div>
            <div className="ai-bubble ai-bubble--teacher">
              <div className="ai-bubble__avatar"><Sparkles size={17} /></div>
              <div><strong>AI 老师 <i>正在讲解</i></strong><p>“把 B 当作新的全集，我们重新算比例……”</p></div>
            </div>
            <div className="ai-bubble ai-bubble--generated">
              <Presentation size={16} /><div><strong>课件已生成</strong><span>7 页 · 用时 1.8 秒</span></div>
            </div>
            <div className="ai-spark ai-spark--1">✦</div>
            <div className="ai-spark ai-spark--2">✦</div>
          </div>
        </section>

        <section className="ai-how" id="how">
          <div className="ai-section-head">
            <div>
              <div className="eyebrow">ONE PROMPT · A WHOLE LESSON</div>
              <h2>从一句话，到<span>一堂完整的课。</span></h2>
            </div>
            <p>你只负责提出好奇。课程设计、Slidev 排版和课堂讲授，全部交给 AI。</p>
          </div>
          <div className="ai-steps">
            <article>
              <span className="ai-steps__num">01</span>
              <div className="ai-steps__icon"><BookOpen size={22} /></div>
              <h3>说出主题</h3>
              <p>输入任何想学的内容，选择讲给谁听、希望多难。不需要写大纲，也不需要准备材料。</p>
              <div className="ai-steps__mock"><span>今天想学</span><b>概率论入门</b></div>
            </article>
            <article>
              <span className="ai-steps__num">02</span>
              <div className="ai-steps__icon ai-steps__icon--coral"><WandSparkles size={22} /></div>
              <h3>AI 现场生成课件</h3>
              <p>AI 现场规划学习路径、写讲稿、设计版式，并真正构建出一份可播放的 Slidev 课件。</p>
              <div className="ai-steps__mock ai-steps__mock--bars"><span>大纲</span><i style={{ width: '88%' }} /><span>讲稿</span><i style={{ width: '72%' }} /><span>版式</span><i style={{ width: '94%' }} /></div>
            </article>
            <article>
              <span className="ai-steps__num">03</span>
              <div className="ai-steps__icon ai-steps__icon--mint"><Play size={22} /></div>
              <h3>AI 自己开讲</h3>
              <p>课件打开，AI 自动翻页、逐字讲解、抛出思考题；讲完还能一键重新讲一遍。</p>
              <div className="ai-steps__mock ai-steps__mock--live"><span><i /> LIVE</span><b>第 3 / 7 页</b><em>AI 正在讲解…</em></div>
            </article>
          </div>
        </section>

        <section className="ai-recent" id="recent">
          <div className="ai-section-head">
            <div>
              <div className="eyebrow">RECENT CLASSROOMS</div>
              <h2>最近由 AI <span>现场开的课。</span></h2>
            </div>
            <p>每一堂课都有独立链接，可以直接分享，也可以回来重听。</p>
          </div>
          {lectures.length === 0 ? (
            <div className="ai-empty"><Presentation size={26} /><strong>还没有课堂</strong><p>输入一个主题，让 AI 现场开第一堂课。</p></div>
          ) : (
            <div className="ai-lecture-grid">
              {lectures.map((lecture, index) => (
                <Link key={lecture.id} to={`/lecture/${lecture.id}`} className="ai-lecture-card">
                  <div className="ai-lecture-card__top">
                    <span className="ai-lecture-card__num">{String(index + 1).padStart(2, '0')}</span>
                    <span className={`ai-lecture-card__status is-${lecture.status}`}>{statusLabel(lecture.status)}</span>
                  </div>
                  <h3>{lecture.title}</h3>
                  <p>{lecture.subtitle}</p>
                  <div className="ai-lecture-card__meta">
                    <span><BookOpen size={13} /> {lecture.pageCount} 页</span>
                    <span><Clock size={13} /> {relativeTime(lecture.createdAt)}</span>
                    <span><Sparkles size={13} /> {sourceLabel(lecture.source)}</span>
                  </div>
                  <div className="ai-lecture-card__foot"><span>进入课堂</span><ArrowRight size={16} /></div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="ai-footer">
        <Brand />
        <p>LumenClass · 让 AI 现场生成课件，也现场把课讲好。</p>
        <span>Slidev × AI · Pure teaching, zero teacher desk.</span>
      </footer>
    </div>
  )
}
