import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  LoaderCircle,
  Play,
  Radio,
  RefreshCw,
  Sparkles,
  Volume2,
  VolumeX,
  WandSparkles,
} from 'lucide-react'
import { apiJson, errorMessage } from '../lib/api'
import { formatClock } from '../lib/format'
import { Brand } from '../components/Brand'
import { Markdown } from '../components/Markdown'

export interface AiLectureView {
  id: string
  topic: string
  title: string
  subtitle: string
  description: string
  eyebrow: string
  level: string
  audience: string
  source: 'model' | 'offline-pack' | 'offline-template'
  createdAt: string
  page: number
  pageCount: number
  status: 'ready' | 'playing' | 'complete' | 'error'
  voiceEnabled: boolean
  narration: string
  narrations: string[]
  error?: string
  outline: Array<{ page: number; title: string; section: string; summary: string }>
}

function sourceLabel(source: AiLectureView['source']): string {
  if (source === 'model')
    return '模型现场生成'
  if (source === 'offline-pack')
    return '离线知识包生成'
  return '离线导学模板生成'
}

function statusLabel(status: AiLectureView['status']): string {
  if (status === 'playing')
    return 'AI 正在授课'
  if (status === 'complete')
    return '本课已讲完'
  if (status === 'error')
    return '授课中断'
  return '准备开讲'
}

export default function AiLecture() {
  const { id = '' } = useParams<{ id: string }>()
  const [lecture, setLecture] = useState<AiLectureView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [replaying, setReplaying] = useState(false)
  const [voiceOn, setVoiceOn] = useState(false)
  const [voiceError, setVoiceError] = useState('')

  useEffect(() => {
    document.title = 'AI 课堂 · LumenClass'
    let alive = true
    let source: EventSource | null = null
    setLoading(true)
    setError('')
    apiJson<{ lecture: AiLectureView }>(`/api/ai/lectures/${encodeURIComponent(id)}`)
      .then(({ lecture: data }) => {
        if (!alive)
          return
        setLecture(data)
        setLoading(false)
        source = new EventSource(`/api/ai/lectures/${encodeURIComponent(id)}/events`)
        source.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data) as
              | { type: 'state'; state: AiLectureView }
              | { type: 'delta'; text: string }
            if (payload.type === 'state') {
              setLecture(payload.state)
            }
            else if (payload.type === 'delta') {
              setLecture(prev => prev ? { ...prev, narration: prev.narration + payload.text, status: 'playing' } : prev)
            }
          }
          catch {
            // Ignore malformed keep-alive frames; EventSource reconnects automatically.
          }
        }
      })
      .catch((err) => {
        if (!alive)
          return
        setError(errorMessage(err))
        setLoading(false)
      })
    return () => {
      alive = false
      source?.close()
    }
  }, [id])

  useEffect(() => {
    if (lecture)
      document.title = `${lecture.title} · AI 课堂`
  }, [lecture])

  useEffect(() => {
    if (!voiceOn || !lecture || lecture.status !== 'playing' || !lecture.voiceEnabled)
      return
    const audio = new Audio(`/api/ai/lectures/${encodeURIComponent(lecture.id)}/audio/${lecture.page}`)
    audio.play().catch(() => setVoiceError('浏览器拦截了自动播放，请再点一次语音按钮。'))
    return () => {
      audio.pause()
      audio.src = ''
    }
  }, [voiceOn, lecture?.id, lecture?.page, lecture?.status, lecture?.voiceEnabled])

  const replay = async () => {
    if (!lecture)
      return
    setReplaying(true)
    try {
      const result = await apiJson<{ ok: boolean; lecture: AiLectureView }>(`/api/ai/lectures/${encodeURIComponent(lecture.id)}/play`, { method: 'POST' })
      setLecture(result.lecture)
    }
    catch (err) {
      setError(errorMessage(err))
    }
    finally {
      setReplaying(false)
    }
  }

  if (loading) {
    return (
      <div className="ai-class-state">
        <Brand />
        <LoaderCircle size={30} className="spin" />
        <p>正在打开 AI 课堂…</p>
      </div>
    )
  }

  if (!lecture || error) {
    return (
      <div className="ai-class-state">
        <Brand />
        <div className="ai-class-state__card">
          <h1>这堂课暂时打不开</h1>
          <p>{error || '没有找到这堂课。'}</p>
          <Link to="/" className="btn btn--ink"><ArrowLeft size={17} /> 回到 AI 课堂首页</Link>
        </div>
      </div>
    )
  }

  const current = lecture.outline[lecture.page - 1] ?? lecture.outline[0]
  const playing = lecture.status === 'playing'
  const complete = lecture.status === 'complete'
  const deckSrc = `/generated/${encodeURIComponent(lecture.id)}/?standalone=1#/${lecture.page}`

  return (
    <div className="ai-class">
      <header className="ai-class__top">
        <Brand />
        <div className="ai-class__top-meta">
          <span><i className={`ai-live-dot ${playing ? 'is-live' : ''}`} /> {statusLabel(lecture.status)}</span>
          <span><BookOpen size={14} /> {lecture.pageCount} 页 Slidev</span>
          <span><Clock size={14} /> {formatClock(lecture.createdAt)} 生成</span>
        </div>
        <Link to="/" className="ai-class__new"><WandSparkles size={15} /> 换一个主题</Link>
      </header>

      <main className="ai-class__layout">
        <section className="ai-class__stage">
          <div className="ai-class__heading">
            <div className="eyebrow"><Sparkles size={14} /> AI-GENERATED LESSON · {lecture.level}</div>
            <h1>{lecture.title}</h1>
            <p>{lecture.subtitle}</p>
          </div>

          <div className="ai-class__deck">
            <iframe
              key={`${lecture.id}-${lecture.page}`}
              src={deckSrc}
              title={`${lecture.title} · 第 ${lecture.page} 页`}
              allow="fullscreen"
            />
            <div className="ai-class__badge"><WandSparkles size={14} /> 课件由 AI 现场生成</div>
          </div>

          <div className="ai-class__progress">
            <div className="ai-class__dots" aria-label={`课堂进度：第 ${lecture.page} / ${lecture.pageCount} 页`}>
              {Array.from({ length: lecture.pageCount }, (_, index) => (
                <span key={index} className={index + 1 < lecture.page || complete ? 'is-done' : index + 1 === lecture.page ? 'is-current' : ''} />
              ))}
            </div>
            <span>第 {lecture.page} / {lecture.pageCount} 页</span>
            <span className="ai-class__source">{sourceLabel(lecture.source)}</span>
          </div>

          <div className="ai-class__about">
            <div><strong>学习对象</strong><span>{lecture.audience}</span></div>
            <div><strong>课程简介</strong><span>{lecture.description}</span></div>
          </div>
        </section>

        <aside className="ai-class__side">
          <section className={`ai-teacher ${playing ? 'is-live' : ''}`}>
            <div className="ai-teacher__head">
              <div className="ai-teacher__avatar"><Sparkles size={22} /></div>
              <div>
                <span className="ai-teacher__eyebrow">YOUR AI TEACHER</span>
                <h2>AI 老师</h2>
              </div>
              <span className={`ai-teacher__status ${playing ? 'is-live' : complete ? 'is-done' : ''}`}>
                {playing ? <><Radio size={13} /> 正在授课</> : complete ? <><Check size={13} /> 已讲完</> : lecture.status === 'error' ? '已中断' : '准备中'}
              </span>
            </div>

            {lecture.voiceEnabled && (
              <button
                type="button"
                className="ai-teacher__voice"
                onClick={() => { setVoiceError(''); setVoiceOn(value => !value) }}
                title="DeepSeek TTS 语音讲解"
              >
                {voiceOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
                {voiceOn ? 'DeepSeek TTS 已开启' : '开启 DeepSeek TTS'}
              </button>
            )}
            {voiceError && <p className="ai-teacher__voice-error">{voiceError}</p>}

            <div className="ai-teacher__slide">
              <span>第 {lecture.page} 页 · {current?.section}</span>
              <strong>{current?.title}</strong>
            </div>

            <div className={`ai-teacher__narration ${playing && !lecture.narration ? 'is-thinking' : ''}`}>
              {lecture.narration
                ? <><Markdown>{lecture.narration}</Markdown>{playing && <span className="typing-caret" aria-hidden="true" />}</>
                : playing
                  ? <div className="ai-thinking"><i /><i /><i /><span>AI 正在组织讲解…</span></div>
                  : <p>AI 老师准备开讲。</p>}
              {lecture.status === 'error' && lecture.error && <div className="ai-teacher__error">{lecture.error}</div>}
            </div>

            {complete && (
              <div className="ai-teacher__done">
                <div><Check size={17} /><div><strong>本堂课已自动讲完</strong><span>可以从头再听一遍，或换一个主题。</span></div></div>
                <button type="button" className="btn btn--coral" onClick={() => { void replay() }} disabled={replaying}>
                  {replaying ? <LoaderCircle size={16} className="spin" /> : <RefreshCw size={16} />}
                  {replaying ? '正在重新开讲…' : '重新讲一遍'}
                </button>
              </div>
            )}
            {lecture.status === 'error' && (
              <button type="button" className="btn btn--coral ai-teacher__retry" onClick={() => { void replay() }} disabled={replaying}>
                <RefreshCw size={16} /> 再试一次
              </button>
            )}
            {lecture.status === 'ready' && (
              <button type="button" className="btn btn--coral ai-teacher__retry" onClick={() => { void replay() }} disabled={replaying}>
                <Play size={16} /> 开始由 AI 授课
              </button>
            )}
            <p className="ai-teacher__note">
              {lecture.source === 'model'
                ? '本课由 AI 模型根据你的主题现场设计、生成并讲授。'
                : '当前为离线演示生成；配置 AI 模型后，可为任意主题现场生成完整课程。'}
            </p>
          </section>

          <section className="ai-outline">
            <div className="ai-outline__head"><h3>本课目录</h3><span>AI 自动推进</span></div>
            <div className="ai-outline__list">
              {lecture.outline.map(item => {
                const done = item.page < lecture.page || complete
                const active = item.page === lecture.page && !complete
                return (
                  <div key={item.page} className={`ai-outline__item ${done ? 'is-done' : ''} ${active ? 'is-active' : ''}`}>
                    <span className="ai-outline__num">{done ? <Check size={12} /> : String(item.page).padStart(2, '0')}</span>
                    <div><strong>{item.title}</strong><small>{item.section}</small></div>
                    {active && <i>正在讲</i>}
                  </div>
                )
              })}
            </div>
          </section>
        </aside>
      </main>

      <footer className="ai-class__foot">
        <span><Sparkles size={14} /> 没有讲师，没有手动翻页：这是一堂由 AI 现场生成并自动讲授的课。</span>
        <Link to="/">再开一堂课 <ArrowRight size={14} /></Link>
      </footer>
    </div>
  )
}
