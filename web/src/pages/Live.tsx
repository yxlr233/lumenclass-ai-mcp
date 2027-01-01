import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Hand,
  LoaderCircle,
  Maximize2,
  MessageCircle,
  MessagesSquare,
  Pencil,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  UserRound,
  Users,
  Vote,
} from 'lucide-react'
import {
  REACTION_EMOJIS,
  type PollView,
  type PublicOverview,
  type QuestionView,
  type RoomSnapshot,
} from '../../../shared/types'
import { apiJson } from '../lib/api'
import {
  getOrCreateParticipantId,
  getStudentName,
  saveStudentName,
} from '../lib/auth'
import { copyText, formatClock, initials, percent, relativeTime } from '../lib/format'
import { useClassroom } from '../lib/useClassroom'
import { AnnotationLayer } from '../components/AnnotationLayer'
import { Brand } from '../components/Brand'
import { Markdown } from '../components/Markdown'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

export default function Live() {
  const [params] = useSearchParams()
  const roomId = (params.get('room') || 'lumen-101').toLowerCase()
  const [name, setName] = useState(() => getStudentName())
  const [joined, setJoined] = useState(() => Boolean(getStudentName()))
  const [participantId, setParticipantId] = useState(() => getOrCreateParticipantId())

  useEffect(() => {
    document.title = joined ? `${name} · 实时课堂 · LumenClass` : '加入实时课堂 · LumenClass'
  }, [joined, name])

  if (!joined) {
    return (
      <JoinGate
        roomId={roomId}
        initialName={name}
        onJoin={(newName) => {
          saveStudentName(newName)
          setName(newName)
          setParticipantId(getOrCreateParticipantId())
          setJoined(true)
        }}
      />
    )
  }

  return (
    <LiveRoom
      roomId={roomId}
      participantId={participantId}
      name={name}
      onChangeName={() => setJoined(false)}
      onResetIdentity={() => {
        try {
          localStorage.removeItem('lumen.participantId')
        }
        catch {
          // Ignore.
        }
        setParticipantId(getOrCreateParticipantId())
      }}
    />
  )
}

function JoinGate({ roomId, initialName, onJoin }: { roomId: string; initialName: string; onJoin: (name: string) => void }) {
  const [value, setValue] = useState(initialName)
  const [error, setError] = useState('')
  const [joining, setJoining] = useState(false)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const cleaned = value.replace(/\s+/g, ' ').trim()
    if (!cleaned) {
      setError('先告诉大家怎么称呼你吧')
      return
    }
    if (Array.from(cleaned).length > 24) {
      setError('昵称最多 24 个字')
      return
    }
    setJoining(true)
    window.setTimeout(() => onJoin(cleaned), 180)
  }

  return (
    <div className="live-gate">
      <div className="live-gate__photo" aria-hidden="true" />
      <div className="live-gate__veil" aria-hidden="true" />
      <header className="live-gate__nav">
        <Brand tone="paper" />
        <Link to="/" className="live-gate__back">返回课堂首页</Link>
      </header>
      <main className="live-gate__content">
        <section className="live-gate__copy">
          <div className="eyebrow eyebrow--light">STUDENT · LIVE CLASSROOM</div>
          <h1>欢迎来到<br /><span>会呼吸的教室。</span></h1>
          <p>在这里，你看到的不只是幻灯片。AI 会讲解、会圈重点，会接住你的问题；老师翻到哪一页，你的屏幕就跟到哪一页。</p>
          <div className="live-gate__perks">
            <div><span><Sparkles size={17} /></span><div><strong>AI 实时讲解</strong><small>每一页都有即时字幕，听不懂就追问</small></div></div>
            <div><span><Vote size={17} /></span><div><strong>随堂投票</strong><small>你的每一票都会改变大屏上的结果</small></div></div>
            <div><span><MessageCircle size={17} /></span><div><strong>提问与举手</strong><small>问题会被看见，也可能由 AI 助教来回答</small></div></div>
          </div>
        </section>
        <form className="join-card" onSubmit={submit}>
          <div className="eyebrow">JOIN THE CLASS</div>
          <h2>加入实时课堂</h2>
          <p className="join-card__sub">课堂码 <strong>{roomId.toUpperCase()}</strong> · 你将以学员身份进入</p>
          <label htmlFor="student-name">怎么称呼你？</label>
          <div className={`join-card__input ${error ? 'has-error' : ''}`}>
            <UserRound size={19} />
            <input
              id="student-name"
              type="text"
              autoComplete="nickname"
              autoFocus
              maxLength={24}
              placeholder="输入一个课堂昵称"
              value={value}
              onChange={(event) => { setValue(event.target.value); if (error) setError('') }}
              disabled={joining}
            />
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button type="submit" className="btn btn--coral btn--lg join-card__submit" disabled={joining}>
            {joining ? <LoaderCircle size={19} className="spin" /> : <ArrowRight size={19} />}
            {joining ? '正在推开教室的门…' : '进入课堂'}
          </button>
          <p className="join-card__privacy"><ShieldCheck size={14} /> 你的昵称、提问与投票会展示给课堂中的其他人。</p>
        </form>
      </main>
      <div className="live-gate__foot">
        <span><Radio size={13} /> {roomId.toUpperCase()}</span>
        <span>Slidev × MCP · 实时互动课堂</span>
      </div>
    </div>
  )
}

function LiveRoom({
  roomId,
  participantId,
  name,
  onChangeName,
  onResetIdentity,
}: {
  roomId: string
  participantId: string
  name: string
  onChangeName: () => void
  onResetIdentity: () => void
}) {
  const classroom = useClassroom({ enabled: true, role: 'student', roomId, participantId, name })
  const { snapshot, status, fatalError, notice, streamingNarration, reactions, send, showNotice } = classroom
  const [overview, setOverview] = useState<PublicOverview | null>(null)
  const [sideTab, setSideTab] = useState<'questions' | 'people'>('questions')
  const [askText, setAskText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const captionRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    apiJson<PublicOverview>('/api/public/overview')
      .then(data => { if (alive) setOverview(data) })
      .catch(() => {})
    return () => { alive = false }
  }, [roomId])

  const narrationText = streamingNarration?.text ?? (snapshot?.narrations.length ? snapshot.narrations[snapshot.narrations.length - 1].text : '')
  const isStreaming = Boolean(streamingNarration)
  const narrationAuthor = streamingNarration?.author ?? (snapshot?.narrations.length ? snapshot.narrations[snapshot.narrations.length - 1].author : 'AI 助教')
  const latestNarration = snapshot?.narrations.length ? snapshot.narrations[snapshot.narrations.length - 1] : null

  useEffect(() => {
    if (captionRef.current)
      captionRef.current.scrollTop = captionRef.current.scrollHeight
  }, [narrationText])

  useEffect(() => {
    if (!copied)
      return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])

  const deckSrc = `/deck/?room=${encodeURIComponent(roomId)}&deckRole=audience`
  const myHand = useMemo(() => snapshot?.participants.find(p => p.id === participantId)?.handRaised ?? false, [snapshot, participantId])
  const sortedQuestions = useMemo(() => {
    if (!snapshot)
      return []
    return [...snapshot.questions].sort((a, b) => {
      if (a.status !== b.status)
        return a.status === 'pending' ? -1 : 1
      if (b.upvotes !== a.upvotes)
        return b.upvotes - a.upvotes
      return a.createdAt.localeCompare(b.createdAt)
    })
  }, [snapshot])
  const sortedPeople = useMemo(() => {
    if (!snapshot)
      return []
    return [...snapshot.participants].sort((a, b) => {
      if (a.online !== b.online)
        return a.online ? -1 : 1
      if (a.handRaised !== b.handRaised)
        return a.handRaised ? -1 : 1
      return a.joinedAt.localeCompare(b.joinedAt)
    })
  }, [snapshot])

  if (status === 'error' && fatalError) {
    return (
      <div className="live-fatal">
        <Brand tone="paper" />
        <div className="live-fatal__card">
          <div className="live-fatal__icon"><RefreshCw size={24} /></div>
          <h1>没能进入这间教室</h1>
          <p>{fatalError}</p>
          <div className="live-fatal__actions">
            <button type="button" className="btn btn--coral" onClick={onResetIdentity}><RefreshCw size={17} /> 重置身份后重试</button>
            <Link to="/" className="btn btn--onDarkGhost">返回首页</Link>
          </div>
        </div>
      </div>
    )
  }

  if (!snapshot) {
    return (
      <div className="live live--loading">
        <Brand tone="paper" />
        <div className="live-loading__orb"><LoaderCircle size={30} className="spin" /></div>
        <h1>正在推开教室的门…</h1>
        <p>连接实时课堂 {roomId.toUpperCase()}</p>
      </div>
    )
  }

  const currentPage = snapshot.page
  const outline = overview?.course.slides ?? []
  const currentSlide = outline.find(s => s.index === currentPage)
  const connected = status === 'connected'

  const handleVote = (optionId: string) => {
    if (!snapshot.poll)
      return
    if (!send({ type: 'student:vote', pollId: snapshot.poll.id, optionId }))
      showNotice('连接暂时中断，请稍后再试', 'OFFLINE')
  }

  const handleAsk = (event: FormEvent) => {
    event.preventDefault()
    const text = askText.trim()
    if (text.length < 2) {
      showNotice('问题太短了，至少写 2 个字', 'ASK_TOO_SHORT')
      return
    }
    if (!send({ type: 'student:ask', text })) {
      showNotice('连接暂时中断，请稍后再试', 'OFFLINE')
      return
    }
    setAskText('')
    setSubmitting(true)
    window.setTimeout(() => setSubmitting(false), 350)
  }

  const handleUpvote = (question: QuestionView) => {
    if (!send({ type: 'student:upvote', questionId: question.id }))
      showNotice('连接暂时中断，请稍后再试', 'OFFLINE')
  }

  const toggleHand = () => {
    if (!send({ type: 'student:hand', raised: !myHand }))
      showNotice('连接暂时中断，请稍后再试', 'OFFLINE')
  }

  const react = (emoji: string) => {
    if (!send({ type: 'student:react', emoji }))
      showNotice('连接暂时中断，请稍后再试', 'OFFLINE')
  }

  const copyRoom = async () => {
    if (await copyText(roomId.toUpperCase()))
      setCopied(true)
  }

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement)
        await stageRef.current?.requestFullscreen()
      else
        await document.exitFullscreen()
    }
    catch {
      showNotice('当前浏览器不支持全屏，请按 F11', 'FULLSCREEN')
    }
  }

  return (
    <div className="live">
      <header className="live-top">
        <Brand tone="paper" />
        <div className="live-top__center">
          <button type="button" className="live-code" onClick={() => { void copyRoom() }} title="复制课堂码">
            <span className="live-code__dot" /> 课堂 {roomId.toUpperCase()} {copied ? <Check size={13} /> : null}
          </button>
          <span className={`live-conn ${connected ? 'is-on' : 'is-off'}`}>
            <i />
            {status === 'reconnecting' ? '正在重连…' : connected ? (snapshot.hostOnline ? '正在直播' : '讲师暂时离开') : '连接中…'}
          </span>
          <span className="live-top__page">第 {currentPage} / {snapshot.totalSlides} 页</span>
        </div>
        <div className="live-top__right">
          <div className="live-top__people"><Users size={15} /> {snapshot.onlineCount}</div>
          <div className="live-me">
            <span className="avatar avatar--coral">{initials(name)}</span>
            <span className="live-me__name">{name}</span>
            <button type="button" className="icon-btn icon-btn--dark" title="修改昵称" onClick={onChangeName}><Pencil size={14} /></button>
          </div>
        </div>
      </header>

      {notice && <div className="live-toast" role="status">{notice.message}</div>}

      <main className="live-grid">
        <section className="live-main">
          <div className="live-stage-head">
            <div>
              <span className="stage-kicker">{currentSlide?.section ?? 'LIVE CLASSROOM'}</span>
              <h1>{currentSlide?.title ?? '实时课堂'}</h1>
            </div>
            <button type="button" className="live-fullscreen" onClick={() => { void toggleFullscreen() }}><Maximize2 size={15} /> 全屏</button>
          </div>

          <div className="live-stage-frame" ref={stageRef}>
            <iframe
              title="实时幻灯片"
              src={deckSrc}
              allow="fullscreen"
              tabIndex={-1}
              loading="eager"
            />
            <AnnotationLayer annotations={snapshot.annotations} page={currentPage} />
            <div className="reaction-layer" aria-hidden="true">
              {reactions.map((reaction, index) => (
                <span
                  key={reaction.id}
                  className="reaction-float"
                  style={{ '--rx': `${16 + ((index * 37) % 62)}%`, '--rd': `${(index % 4) * 0.08}s` } as CSSProperties}
                >
                  <b>{reaction.emoji}</b>
                  <small>{reaction.name}</small>
                </span>
              ))}
            </div>
            <div className="live-stage-frame__gradient" aria-hidden="true" />
          </div>

          <div className="live-progress" aria-label={`课堂进度：第 ${currentPage} 页，共 ${snapshot.totalSlides} 页`}>
            {Array.from({ length: snapshot.totalSlides }, (_, index) => (
              <span
                key={index}
                className={`live-progress__dot ${index + 1 === currentPage ? 'is-current' : ''} ${index + 1 < currentPage ? 'is-done' : ''}`}
                aria-hidden="true"
              />
            ))}
          </div>

          <div className={`live-caption ${isStreaming ? 'is-streaming' : ''} ${narrationText ? '' : 'is-empty'}`}>
            <div className="live-caption__head">
              <div className="live-caption__orb"><Sparkles size={16} /></div>
              <div className="live-caption__who">
                <strong>{narrationAuthor}</strong>
                <span>
                  {isStreaming
                    ? '正在实时讲解'
                    : latestNarration
                      ? `第 ${latestNarration.slide} 页 · ${formatClock(latestNarration.createdAt)}`
                      : 'AI 讲解会实时出现在这里'}
                </span>
              </div>
              {isStreaming ? <span className="live-caption__now"><i /> LIVE</span> : latestNarration?.source === 'mcp' ? <span className="live-caption__via">via MCP</span> : null}
            </div>
            <div className="live-caption__body" ref={captionRef}>
              {narrationText
                ? <Markdown className="live-caption__md">{narrationText}</Markdown>
                : (
                  <div className="live-caption__placeholder">
                    <p>当 AI 助教开口讲解，或在 MCP 集成中心连接了外部 AI 后，讲解文字会实时出现在这里。</p>
                    <span>没听懂？在右侧提问，老师或 AI 会回答你。</span>
                  </div>
                )}
              {isStreaming && <span className="typing-caret" aria-hidden="true" />}
            </div>
          </div>

          <div className="live-actions">
            <button type="button" className={`hand-button ${myHand ? 'is-raised' : ''}`} onClick={toggleHand} disabled={!connected}>
              <Hand size={16} />
              {myHand ? '已举手 · 点击放下' : '举手'}
            </button>
            <div className="reaction-bar">
              <span>回应一下</span>
              {REACTION_EMOJIS.map(emoji => (
                <button key={emoji} type="button" onClick={() => react(emoji)} disabled={!connected} title={`发送 ${emoji}`}>{emoji}</button>
              ))}
            </div>
            <span className="live-actions__hint"><Radio size={13} /> 你的回应会飘过大屏</span>
          </div>
        </section>

        <aside className="live-side">
          {snapshot.poll && <StudentPoll poll={snapshot.poll} onVote={handleVote} />}

          <section className="live-panel">
            <div className="live-tabs" role="tablist" aria-label="课堂互动">
              <button type="button" role="tab" aria-selected={sideTab === 'questions'} className={sideTab === 'questions' ? 'is-active' : ''} onClick={() => setSideTab('questions')}>
                <MessagesSquare size={16} /> 提问
                {snapshot.pendingQuestionCount > 0 && <span className="tab-badge">{snapshot.pendingQuestionCount}</span>}
              </button>
              <button type="button" role="tab" aria-selected={sideTab === 'people'} className={sideTab === 'people' ? 'is-active' : ''} onClick={() => setSideTab('people')}>
                <Users size={16} /> 同学
                <span className="tab-count">{snapshot.onlineCount}</span>
              </button>
            </div>

            {sideTab === 'questions' && (
              <div className="live-panel__body">
                <form className="ask-box" onSubmit={handleAsk}>
                  <div className="ask-box__top">
                    <MessageCircle size={15} />
                    <span>哪里没听懂？直接问</span>
                    <em>{askText.length}/240</em>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={240}
                    placeholder="例如：为什么“它”更可能指小猫？"
                    value={askText}
                    onChange={event => setAskText(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault()
                        void handleAsk(event)
                      }
                    }}
                    disabled={!connected}
                  />
                  <div className="ask-box__foot">
                    <span>问题会进入课堂问题池，可被点赞顶上去</span>
                    <button type="submit" className="btn btn--coral btn--sm" disabled={!connected || !askText.trim() || submitting}>
                      {submitting ? <LoaderCircle size={14} className="spin" /> : <Send size={14} />}
                      发送
                    </button>
                  </div>
                </form>

                <div className="question-list">
                  {sortedQuestions.length === 0 && (
                    <div className="empty-state">
                      <div className="empty-state__icon"><MessageCircle size={22} /></div>
                      <strong>还没有人提问</strong>
                      <span>做第一个举手提问的人吧。</span>
                    </div>
                  )}
                  {sortedQuestions.map((question, index) => (
                    <article key={question.id} className={`question-card ${question.status === 'answered' ? 'is-answered' : ''}`}>
                      <div className="question-card__head">
                        <span className={`avatar avatar--sm avatar--tone${index % 4}`}>{initials(question.author)}</span>
                        <strong>{question.author}</strong>
                        <span className="question-card__time">{relativeTime(question.createdAt)}</span>
                        {question.status === 'answered' && <span className="question-card__done"><CheckCircle2 size={13} /> 已解答</span>}
                      </div>
                      <p>{question.text}</p>
                      <div className="question-card__foot">
                        <button type="button" className={`upvote-btn ${question.myUpvote ? 'is-upvoted' : ''}`} onClick={() => handleUpvote(question)} disabled={!connected}>
                          <ThumbsUp size={14} /> {question.upvotes > 0 ? question.upvotes : '赞同'}
                        </button>
                        {question.status === 'pending' && <span>等老师或 AI 助教来回答</span>}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {sideTab === 'people' && (
              <div className="live-panel__body people-panel">
                <div className="people-summary">
                  <span><i className="status-dot status-dot--mint" /> 在线 {snapshot.onlineCount} 人</span>
                  <span><Hand size={14} /> 举手 {snapshot.handCount} 人</span>
                </div>
                {sortedPeople.length === 0 && (
                  <div className="empty-state">
                    <div className="empty-state__icon"><Users size={22} /></div>
                    <strong>教室里还没有其他人</strong>
                    <span>把课堂链接分享给同学吧。</span>
                  </div>
                )}
                <div className="people-list">
                  {sortedPeople.map((person, index) => (
                    <div key={person.id} className={`person-row ${person.id === participantId ? 'is-me' : ''} ${person.online ? '' : 'is-offline'}`}>
                      <span className={`avatar avatar--tone${index % 4}`}>{initials(person.name)}</span>
                      <div>
                        <strong>{person.name}{person.id === participantId ? '（我）' : ''}</strong>
                        <span>{person.handRaised ? '正在举手' : person.online ? '在线' : '暂时离开'}</span>
                      </div>
                      {person.handRaised && <span className="person-row__hand"><Hand size={15} /></span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </aside>
      </main>

      <footer className="live-foot">
        <span><Clock size={13} /> 实时同步 · 本页内容由讲师端与 Slidev 同步</span>
        <span>LumenClass · 流明课堂</span>
      </footer>
    </div>
  )
}

function StudentPoll({ poll, onVote }: { poll: PollView; onVote: (optionId: string) => void }) {
  const revealed = poll.status === 'revealed'
  const counts = poll.counts
  const voted = Boolean(poll.myVote)

  return (
    <section className={`student-poll ${revealed ? 'is-revealed' : 'is-open'}`}>
      <div className="student-poll__head">
        <span className="student-poll__label"><Vote size={15} /> 随堂投票</span>
        <span className={`student-poll__state ${revealed ? 'is-done' : ''}`}><i /> {revealed ? '结果已公布' : '进行中'}</span>
      </div>
      <h2>{poll.question}</h2>
      <div className="student-poll__options">
        {poll.options.map((option, index) => {
          const count = counts?.[option.id] ?? 0
          const pct = percent(count, poll.totalVotes)
          const mine = poll.myVote === option.id
          const correct = revealed && poll.correctOption === option.id
          const wrong = revealed && Boolean(poll.correctOption) && mine && !correct && poll.myVote !== poll.correctOption
          return (
            <button
              key={option.id}
              type="button"
              className={`student-option ${mine ? 'is-mine' : ''} ${correct ? 'is-correct' : ''} ${wrong ? 'is-wrong' : ''}`}
              onClick={() => onVote(option.id)}
              disabled={revealed}
            >
              {revealed && <span className="student-option__fill" style={{ width: `${pct}%` }} />}
              <span className="student-option__letter">{LETTERS[index] ?? index + 1}</span>
              <span className="student-option__label">{option.label}</span>
              {revealed
                ? <span className="student-option__result"><strong>{pct}%</strong><em>{count} 票</em></span>
                : mine ? <span className="student-option__check"><Check size={16} /></span> : null}
              {correct && <span className="student-option__tag">正确答案</span>}
              {wrong && <span className="student-option__tag student-option__tag--wrong">你的选择</span>}
            </button>
          )
        })}
      </div>
      {revealed ? (
        <div className="student-poll__explain">
          <strong>{poll.correctOption ? '答案解析' : '结果小结'}</strong>
          <p>{poll.explanation}</p>
          <span>共 {poll.totalVotes} 位同学参与 · {poll.myVote ? '你的选择已计入' : '本轮未参与投票'}</span>
        </div>
      ) : (
        <div className="student-poll__foot">
          <span>{voted ? `已收到你的选择 · 当前共 ${poll.totalVotes} 票` : poll.totalVotes > 0 ? `已有 ${poll.totalVotes} 位同学作答` : '选择你认为正确的一项'}</span>
          <em>{voted ? '公布前可以改选' : '结果公布后揭晓'}</em>
        </div>
      )}
    </section>
  )
}
