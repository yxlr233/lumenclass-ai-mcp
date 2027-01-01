import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  AnnotationSource,
  HighlightAnnotation,
  PenAnnotation,
  TextAnnotation,
} from '../shared/types'
import {
  ClassroomService,
  MAX_AI_MESSAGES,
  MAX_ANNOTATIONS,
  MAX_NARRATIONS,
  MAX_QUESTIONS,
  type NewAnnotationInput,
  type Presence,
  type ServiceChange,
} from '../src/server/classroom'
import { POLLS, SLIDES_META } from '../src/server/course-data'
import { AppError } from '../src/server/errors'

const ROOM = 'rules-room'
const ALICE = 'stu_alice01'
const BOB = 'stu_bob002'

function createService(options: { persist?: boolean; dataDir?: string; roomId?: string } = {}): ClassroomService {
  return new ClassroomService({
    roomId: options.roomId ?? ROOM,
    persist: options.persist ?? false,
    ...(options.dataDir ? { dataDir: options.dataDir } : {}),
  })
}

function join(service: ClassroomService, id = ALICE, name = '小艾') {
  return service.joinParticipant(id, name)
}

function expectAppError(fn: () => unknown, code?: string, status?: number): AppError {
  let caught: unknown
  try {
    fn()
  }
  catch (error) {
    caught = error
  }
  expect(caught).toBeInstanceOf(AppError)
  if (!(caught instanceof AppError))
    throw new Error('预期抛出 AppError，但没有')
  if (code !== undefined)
    expect(caught.code).toBe(code)
  if (status !== undefined)
    expect(caught.status).toBe(status)
  return caught
}

function presence(online: string[] = [], hostOnline = true): Presence {
  return { onlineParticipantIds: new Set(online), hostOnline, deckOnline: false }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('翻页与边界', () => {
  it('初始位于第 1 页，总页数来自 12 页课程元数据', () => {
    const service = createService()
    expect(SLIDES_META).toHaveLength(12)
    expect(service.totalSlides).toBe(12)
    expect(service.currentPage).toBe(1)
    expect(service.revision).toBe(0)
    expect(service.roomId).toBe(ROOM)
    expect(Number.isNaN(Date.parse(service.startedAt))).toBe(false)
  })

  it('goToPage 校验整数与 1–12 边界，非法调用不改状态', () => {
    const service = createService()
    const cases = [0, 13, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]
    for (const page of cases) {
      const error = expectAppError(() => service.goToPage(page), 'INVALID_PAGE', 400)
      expect(error.message).toBe('页码必须在 1–12 之间')
    }
    expect(service.currentPage).toBe(1)
    expect(service.revision).toBe(0)
  })

  it('goToPage 只在页码变化时增加 revision 并发出事件', () => {
    const service = createService()
    const changes: ServiceChange[] = []
    service.on('change', (change: ServiceChange) => { changes.push(change) })

    expect(service.goToPage(4)).toEqual({ page: 4, changed: true })
    expect(service.revision).toBe(1)
    expect(changes).toEqual([{ kind: 'page', pageChanged: true, actor: 'host' }])

    expect(service.goToPage(4)).toEqual({ page: 4, changed: false })
    expect(service.revision).toBe(1)
    expect(changes).toHaveLength(1)

    expect(service.goToPage(6, 'mcp')).toEqual({ page: 6, changed: true })
    expect(service.revision).toBe(2)
    expect(changes[1]).toEqual({ kind: 'page', pageChanged: true, actor: 'mcp' })
  })

  it('next 在末页 clamp 并返回 boundary，prev 在首页同理', () => {
    const service = createService()

    expect(service.prev()).toEqual({ page: 1, changed: false, boundary: 'start' })
    expect(service.next()).toEqual({ page: 2, changed: true })
    expect(service.next(20)).toEqual({ page: 12, changed: true })
    expect(service.next()).toEqual({ page: 12, changed: false, boundary: 'end' })
    expect(service.next(20)).toEqual({ page: 12, changed: false, boundary: 'end' })
    expect(service.currentPage).toBe(12)
    expect(service.revision).toBe(2)

    expect(service.prev(20)).toEqual({ page: 1, changed: true })
    expect(service.prev()).toEqual({ page: 1, changed: false, boundary: 'start' })
    expect(service.revision).toBe(3)

    service.goToPage(11)
    expect(service.next(5)).toEqual({ page: 12, changed: true })
    service.goToPage(2)
    expect(service.prev(5)).toEqual({ page: 1, changed: true })
  })

  it('next/prev 只接受 1–20 的整数步长', () => {
    const service = createService()
    for (const step of [0, 21, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const error = expectAppError(() => service.next(step))
      expect(error.message).toBe('step 必须是 1–20 的整数')
      expect(expectAppError(() => service.prev(step)).message).toBe('step 必须是 1–20 的整数')
    }
    expect(service.currentPage).toBe(1)
    expect(service.revision).toBe(0)
  })

  it('syncFromHostDeck 忽略非法页码，合法页码按 deck actor 同步', () => {
    const service = createService()
    const changes: ServiceChange[] = []
    service.on('change', (change: ServiceChange) => { changes.push(change) })

    expect(service.syncFromHostDeck(0)).toEqual({ page: 1, changed: false })
    expect(service.syncFromHostDeck(13)).toEqual({ page: 1, changed: false })
    expect(service.syncFromHostDeck(2.5)).toEqual({ page: 1, changed: false })
    expect(service.revision).toBe(0)

    expect(service.syncFromHostDeck(3)).toEqual({ page: 3, changed: true })
    expect(service.revision).toBe(1)
    expect(changes[0]).toEqual({ kind: 'page', pageChanged: true, actor: 'deck' })

    expect(service.syncFromHostDeck(12)).toEqual({ page: 12, changed: true })
    expect(service.currentPage).toBe(12)
  })
})

describe('标注校验', () => {
  it('未指定 page 时落在当前页，highlight 使用默认颜色与 host 来源', () => {
    const service = createService()
    service.goToPage(4)
    const before = service.revision

    const annotation = service.addAnnotation({
      kind: 'highlight',
      rect: { x: 0.1, y: 0.2, w: 0.3, h: 0.2 },
      label: '重点',
    }, 'host') as HighlightAnnotation

    expect(annotation.id).toMatch(/^ann_/)
    expect(annotation.kind).toBe('highlight')
    expect(annotation.page).toBe(4)
    expect(annotation.color).toBe('amber')
    expect(annotation.source).toBe('host')
    expect(annotation.rect).toEqual({ x: 0.1, y: 0.2, w: 0.3, h: 0.2 })
    expect(annotation.label).toBe('重点')
    expect(Number.isNaN(Date.parse(annotation.createdAt))).toBe(false)
    expect(service.revision).toBe(before + 1)
    expect(service.getSnapshot({ role: 'host' }).annotations).toEqual([annotation])
  })

  it('highlight 将越界/反向矩形裁剪到 0–1 并输出正向宽高', () => {
    const service = createService()

    const clipped = service.addAnnotation({
      kind: 'highlight',
      page: 2,
      color: 'sky',
      rect: { x: -0.2, y: 0.8, w: 0.5, h: 0.5 },
    }, 'ai') as HighlightAnnotation
    expect(clipped.rect).toEqual({ x: 0, y: 0.8, w: 0.3, h: 0.2 })
    expect(clipped.color).toBe('sky')
    expect(clipped.source).toBe('ai')

    const reversed = service.addAnnotation({
      kind: 'highlight',
      page: 2,
      rect: { x: 0.8, y: 0.7, w: -0.5, h: -0.4 },
    }, 'mcp') as HighlightAnnotation
    expect(reversed.rect).toEqual({ x: 0.3, y: 0.3, w: 0.5, h: 0.4 })

    const rounded = service.addAnnotation({
      kind: 'highlight',
      page: 2,
      rect: { x: 0.123456, y: 0.2, w: 0.333333, h: 0.111111 },
    }, 'host') as HighlightAnnotation
    expect(rounded.rect).toEqual({ x: 0.1235, y: 0.2, w: 0.3333, h: 0.1111 })
  })

  it('highlight 拒绝缺失/非有限矩形、过小区域、非法颜色与过长标签', () => {
    const service = createService()
    const addRaw = (input: Record<string, unknown>, source: AnnotationSource = 'host') =>
      service.addAnnotation(input as unknown as NewAnnotationInput, source)

    expect(expectAppError(() => addRaw({ kind: 'highlight' })).message).toContain('highlight 类型需要 rect')
    expect(expectAppError(() => addRaw({ kind: 'highlight', rect: { x: Number.NaN, y: 0.2, w: 0.3, h: 0.2 } })).message)
      .toContain('highlight 类型需要 rect')
    expect(expectAppError(() => addRaw({ kind: 'highlight', rect: { x: 0.5, y: 0.5, w: 0, h: 0 } })).message)
      .toBe('高亮区域太小或完全位于画面之外')
    expect(expectAppError(() => addRaw({ kind: 'highlight', rect: { x: 2, y: 2, w: 0.1, h: 0.1 } })).message)
      .toBe('高亮区域太小或完全位于画面之外')
    expect(expectAppError(() => addRaw({ kind: 'highlight', rect: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, color: 'red' })).message)
      .toBe('color 仅支持：amber、coral、mint、sky、ink')
    expect(expectAppError(() => addRaw({ kind: 'highlight', rect: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, label: 'x'.repeat(61) })).message)
      .toBe('标注文字 过长（最多 60 个字符）')
    expect(expectAppError(() => addRaw({ kind: 'highlight', rect: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, color: 123 })).message)
      .toBe('color 仅支持：amber、coral、mint、sky、ink')
    expect(service.getSnapshot({ role: 'host' }).annotations).toEqual([])
    expect(service.revision).toBe(0)
  })

  it('pen 校验点数、数值并将坐标裁剪到 0–1', () => {
    const service = createService()
    const addRaw = (input: Record<string, unknown>) => service.addAnnotation(input as unknown as NewAnnotationInput, 'host')

    expect(expectAppError(() => addRaw({ kind: 'pen', points: [{ x: 0, y: 0 }] })).message)
      .toBe('pen 类型需要至少 2 个点：points: [{ x, y }, ...]')
    expect(expectAppError(() => addRaw({ kind: 'pen' })).message)
      .toBe('pen 类型需要至少 2 个点：points: [{ x, y }, ...]')
    const tooMany = Array.from({ length: 501 }, (_, i) => ({ x: i / 501, y: 0.5 }))
    expect(expectAppError(() => addRaw({ kind: 'pen', points: tooMany })).message)
      .toBe('手绘笔迹最多 500 个点，请简化路径')
    expect(expectAppError(() => addRaw({ kind: 'pen', points: [{ x: '0', y: 0 }, { x: 1, y: 1 }] })).message)
      .toBe('points[0] 需要数值 x、y')
    expect(expectAppError(() => addRaw({ kind: 'pen', points: [{ x: 0, y: 0 }, { x: 1, y: Number.NaN }] })).message)
      .toBe('points[1] 需要数值 x、y')

    const pen = service.addAnnotation({
      kind: 'pen',
      points: [{ x: -0.5, y: 0.2 }, { x: 1.5, y: 0.8 }, { x: 0.33333, y: 0.66666 }],
      color: 'mint',
    }, 'host') as PenAnnotation
    expect(pen.kind).toBe('pen')
    expect(pen.points).toEqual([
      { x: 0, y: 0.2 },
      { x: 1, y: 0.8 },
      { x: 0.3333, y: 0.6667 },
    ])
    expect(pen.color).toBe('mint')
    expect(service.getSnapshot({ role: 'host' }).annotations).toHaveLength(1)
  })

  it('text 校验坐标与文本，默认 ink 颜色并清洗文本', () => {
    const service = createService()
    const addRaw = (input: Record<string, unknown>) => service.addAnnotation(input as unknown as NewAnnotationInput, 'host')

    const text = service.addAnnotation({ kind: 'text', x: 0.25, y: 0.5, text: '  重点\n提示  ' }, 'host') as TextAnnotation
    expect(text).toMatchObject({ kind: 'text', page: 1, color: 'ink', source: 'host', x: 0.25, y: 0.5, text: '重点 提示' })

    expect(expectAppError(() => addRaw({ kind: 'text', y: 0.5, text: '缺 x' })).message)
      .toBe('text 类型需要 x、y 坐标（0–1 的归一化值）')
    expect(expectAppError(() => addRaw({ kind: 'text', x: 1.2, y: 0.5, text: '越界' })).message)
      .toBe('x、y 必须在 0–1 之间')
    expect(expectAppError(() => addRaw({ kind: 'text', x: 0.2, y: 0.3, text: '   ' })).message)
      .toBe('标注文本 不能为空')
    expect(expectAppError(() => addRaw({ kind: 'text', x: 0.2, y: 0.3, text: 'x'.repeat(91) })).message)
      .toBe('标注文本 过长（最多 90 个字符）')
    expect(expectAppError(() => addRaw({ kind: 'text', x: 0.2, y: 0.3 })).message)
      .toBe('标注文本 必须是文本')
  })

  it('拒绝非法 kind 与非法标注页码', () => {
    const service = createService()
    expect(expectAppError(() => service.addAnnotation({ kind: 'circle' } as unknown as NewAnnotationInput, 'host')).message)
      .toBe('kind 仅支持 highlight、pen、text')

    for (const page of [0, 13, 1.5]) {
      expect(expectAppError(() => service.addAnnotation({
        kind: 'text',
        page,
        x: 0.2,
        y: 0.3,
        text: '页码非法',
      }, 'host')).message).toBe('标注页码必须在 1–12 之间')
    }
    expect(service.getSnapshot({ role: 'host' }).annotations).toEqual([])
  })

  it('clearAnnotations 可按页或全部清除，并返回实际清除数量', () => {
    const service = createService()
    const add = (page: number, text: string) => service.addAnnotation({ kind: 'text', page, x: 0.2, y: 0.3, text }, 'host')
    add(1, '一页甲')
    add(2, '二页甲')
    add(2, '二页乙')
    add(3, '三页甲')
    service.goToPage(2)

    const before = service.revision
    expect(service.clearAnnotations({ page: 1 }, 'host')).toEqual({ removed: 1 })
    expect(service.revision).toBe(before + 1)
    expect(service.getSnapshot({ role: 'host' }).annotations.map(a => a.page)).toEqual([2, 2, 3])

    // 未指定 page/all 时清除当前页（第 2 页）。
    expect(service.clearAnnotations({}, 'host')).toEqual({ removed: 2 })
    expect(service.getSnapshot({ role: 'host' }).annotations.map(a => a.page)).toEqual([3])

    const revisionAtNoop = service.revision
    expect(service.clearAnnotations({ page: 2 }, 'host')).toEqual({ removed: 0 })
    expect(service.revision).toBe(revisionAtNoop)

    add(1, '一页乙')
    expect(service.clearAnnotations({ all: true }, 'host')).toEqual({ removed: 2 })
    expect(service.getSnapshot({ role: 'host' }).annotations).toEqual([])

    for (const page of [0, 13, 1.5]) {
      expect(expectAppError(() => service.clearAnnotations({ page }, 'host')).message).toBe('页码必须在 1–12 之间')
    }
  })

  it('标注数量达到上限后拒绝新增，清除后恢复', () => {
    const service = createService()
    expect(MAX_ANNOTATIONS).toBe(300)
    for (let i = 0; i < MAX_ANNOTATIONS; i++)
      service.addAnnotation({ kind: 'text', page: 1, x: 0.5, y: 0.5, text: `n${i}` }, 'host')

    const error = expectAppError(
      () => service.addAnnotation({ kind: 'text', page: 1, x: 0.5, y: 0.5, text: 'overflow' }, 'host'),
      'ANNOTATION_LIMIT',
      409,
    )
    expect(error.message).toBe('标注数量已达上限，请先清除部分标注')
    expect(service.getSnapshot({ role: 'host' }).annotations).toHaveLength(MAX_ANNOTATIONS)

    expect(service.clearAnnotations({ all: true }, 'host')).toEqual({ removed: MAX_ANNOTATIONS })
    expect(() => service.addAnnotation({ kind: 'text', page: 1, x: 0.5, y: 0.5, text: 'again' }, 'host')).not.toThrow()
  })
})

describe('随堂投票', () => {
  it('openPoll 跳到配套页；公布前 host 可见 counts/correctOption，student 与 deck 隐藏', () => {
    const service = createService()
    const opened = service.openPoll('poll-token')

    expect(opened.poll.id).toBe('poll-token')
    expect(opened.poll.slide).toBe(4)
    expect(opened.pageChanged).toBe(true)
    expect(service.currentPage).toBe(4)
    expect(service.activePollId).toBe('poll-token')

    const hostView = service.buildPollView('host')
    expect(hostView).not.toBeNull()
    expect(hostView).toMatchObject({
      id: 'poll-token',
      slide: 4,
      question: POLLS[0].question,
      status: 'open',
      totalVotes: 0,
      counts: { a: 0, b: 0, c: 0, d: 0 },
      correctOption: 'b',
      explanation: POLLS[0].explanation,
      revealedAt: null,
    })
    expect(hostView!.openedAt.length).toBeGreaterThan(0)
    expect(hostView!.myVote).toBeUndefined()

    for (const [role, participantId] of [['student', ALICE], ['student', undefined], ['deck', undefined]] as const) {
      const hidden = service.buildPollView(role, participantId)
      expect(hidden).not.toBeNull()
      expect(hidden!.status).toBe('open')
      expect(hidden!.counts).toBeNull()
      expect(hidden!.totalVotes).toBe(0)
      expect(hidden!.correctOption).toBeUndefined()
      expect('correctOption' in hidden!).toBe(false)
      expect(hidden!.explanation).toBe('')
    }
    expect(service.buildPollView('student', ALICE)!.myVote).toBeNull()
    expect(service.buildPollView('host')!.counts).toEqual({ a: 0, b: 0, c: 0, d: 0 })
  })

  it('openPoll 对未知投票报错且不改变当前课堂', () => {
    const service = createService()
    const error = expectAppError(() => service.openPoll('poll-nope'), 'POLL_NOT_FOUND')
    expect(error.message).toContain('没有找到投票 poll-nope')
    expect(error.message).toContain('poll-token')
    expect(service.currentPage).toBe(1)
    expect(service.activePollId).toBeNull()
    expect(service.buildPollView('host')).toBeNull()
    expect(service.revision).toBe(0)
  })

  it('vote 记录并可改票；host 实时看到 counts，其他学员只看到自己的 myVote', () => {
    const service = createService()
    join(service, ALICE, '小艾')
    join(service, BOB, '小博')
    service.openPoll('poll-token')

    expect(service.vote(ALICE, 'poll-token', 'a')).toEqual({ pollId: 'poll-token', optionId: 'a' })
    expect(service.buildPollView('host')).toMatchObject({ counts: { a: 1, b: 0, c: 0, d: 0 }, totalVotes: 1 })
    expect(service.buildPollView('student', ALICE)).toMatchObject({ myVote: 'a', counts: null, totalVotes: 1 })
    expect(service.buildPollView('student', BOB)).toMatchObject({ myVote: null, counts: null, totalVotes: 1 })
    expect(service.getSnapshot({ role: 'host' }).poll).toMatchObject({
      counts: { a: 1, b: 0, c: 0, d: 0 },
      totalVotes: 1,
    })

    // 同一学员改票：总票数不变，旧选项归零。
    service.vote(ALICE, 'poll-token', 'b')
    expect(service.buildPollView('host')).toMatchObject({ counts: { a: 0, b: 1, c: 0, d: 0 }, totalVotes: 1 })
    expect(service.buildPollView('student', ALICE)!.myVote).toBe('b')

    service.vote(BOB, 'poll-token', 'b')
    expect(service.buildPollView('host')).toMatchObject({ counts: { a: 0, b: 2, c: 0, d: 0 }, totalVotes: 2 })
    const studentSnapshot = service.getSnapshot({ role: 'student', participantId: ALICE, presence: presence([ALICE, BOB]) })
    expect(studentSnapshot.poll).toMatchObject({ myVote: 'b', counts: null, totalVotes: 2 })
  })

  it('vote 拒绝未开始/已切换/已公布/选项不存在的投票', () => {
    const service = createService()
    expect(expectAppError(() => service.vote(ALICE, 'poll-token', 'a'), 'POLL_CLOSED', 409).message)
      .toBe('投票已结束或已更换，请刷新页面')

    service.openPoll('poll-token')
    expect(expectAppError(() => service.vote(ALICE, 'poll-mcp', 'a'), 'POLL_CLOSED', 409).message)
      .toBe('投票已结束或已更换，请刷新页面')
    expect(expectAppError(() => service.vote(ALICE, 'poll-token', 'z')).message).toBe('选项不存在')
    expect(service.buildPollView('host')!.totalVotes).toBe(0)

    service.vote(ALICE, 'poll-token', 'a')
    service.revealPoll()
    expect(expectAppError(() => service.vote(BOB, 'poll-token', 'b'), 'POLL_REVEALED', 409).message)
      .toBe('答案已经公布，本轮投票已截止')
    expect(service.buildPollView('host')!.totalVotes).toBe(1)
  })

  it('revealPoll 截止投票并向学员公开 counts / correctOption / explanation', () => {
    const service = createService()
    join(service, ALICE)
    join(service, BOB)
    service.openPoll('poll-token')
    service.vote(ALICE, 'poll-token', 'a')
    service.vote(BOB, 'poll-token', 'b')

    const before = service.revision
    expect(service.revealPoll()).toEqual({ revealed: true })
    expect(service.revision).toBe(before + 1)

    const hostView = service.buildPollView('host')!
    expect(hostView.status).toBe('revealed')
    expect(hostView.revealedAt).not.toBeNull()
    expect(Number.isNaN(Date.parse(hostView.revealedAt!))).toBe(false)
    expect(hostView.counts).toEqual({ a: 1, b: 1, c: 0, d: 0 })

    const aliceView = service.buildPollView('student', ALICE)!
    expect(aliceView.status).toBe('revealed')
    expect(aliceView.counts).toEqual({ a: 1, b: 1, c: 0, d: 0 })
    expect(aliceView.totalVotes).toBe(2)
    expect(aliceView.correctOption).toBe('b')
    expect(aliceView.explanation).toBe(POLLS[0].explanation)
    expect(aliceView.myVote).toBe('a')

    const bobView = service.buildPollView('student', BOB)!
    expect(bobView.myVote).toBe('b')
    expect(bobView.correctOption).toBe('b')

    const deckView = service.buildPollView('deck')!
    expect(deckView.counts).toEqual({ a: 1, b: 1, c: 0, d: 0 })
    expect(deckView.correctOption).toBe('b')

    const revisionAfterReveal = service.revision
    expect(service.revealPoll()).toEqual({ revealed: false })
    expect(service.revision).toBe(revisionAfterReveal)
  })

  it('没有进行中投票时 revealPoll 报错，poll 视图为 null', () => {
    const service = createService()
    expect(service.buildPollView('host')).toBeNull()
    expect(service.buildPollView('student', ALICE)).toBeNull()
    expect(service.buildPollView('deck')).toBeNull()
    expect(expectAppError(() => service.revealPoll(), 'NO_ACTIVE_POLL').message).toBe('当前没有进行中的投票')
    expect(service.revision).toBe(0)
  })

  it('重新 openPoll 会重置票数，切题后课堂翻到新题页码', () => {
    const service = createService()
    join(service, ALICE)
    service.openPoll('poll-token')
    service.vote(ALICE, 'poll-token', 'a')

    const switched = service.openPoll('poll-mcp')
    expect(switched.poll.id).toBe('poll-mcp')
    expect(switched.pageChanged).toBe(true)
    expect(service.currentPage).toBe(9)
    expect(service.activePollId).toBe('poll-mcp')
    expect(service.buildPollView('host')).toMatchObject({
      id: 'poll-mcp',
      status: 'open',
      counts: { a: 0, b: 0, c: 0, d: 0 },
      totalVotes: 0,
      correctOption: 'c',
    })
    expect(service.buildPollView('student', ALICE)!.myVote).toBeNull()
    expect(expectAppError(() => service.vote(ALICE, 'poll-token', 'a'), 'POLL_CLOSED', 409)).toBeInstanceOf(AppError)

    service.vote(ALICE, 'poll-mcp', 'c')
    const reopened = service.openPoll('poll-mcp')
    expect(reopened.pageChanged).toBe(false)
    expect(service.currentPage).toBe(9)
    expect(service.buildPollView('host')!.totalVotes).toBe(0)
  })

  it('主观投票（poll-exit）公布后可见票数与解析，但始终没有 correctOption', () => {
    const service = createService()
    join(service, ALICE)
    service.openPoll('poll-exit')
    expect(service.currentPage).toBe(12)
    service.vote(ALICE, 'poll-exit', 'c')

    expect('correctOption' in service.buildPollView('host')!).toBe(false)
    service.revealPoll()
    const studentView = service.buildPollView('student', ALICE)!
    expect(studentView.counts).toEqual({ a: 0, b: 0, c: 1, d: 0 })
    expect(studentView.totalVotes).toBe(1)
    expect(studentView.correctOption).toBeUndefined()
    expect(studentView.myVote).toBe('c')
    expect(studentView.explanation.length).toBeGreaterThan(0)
  })

  it('getSnapshot 与 getToolState 中的投票视图遵守同样的可见性规则', () => {
    const service = createService()
    join(service, ALICE)
    service.openPoll('poll-token')
    service.vote(ALICE, 'poll-token', 'b')

    const hostSnapshot = service.getSnapshot({ role: 'host' })
    expect(hostSnapshot.poll).toMatchObject({ status: 'open', counts: { a: 0, b: 1, c: 0, d: 0 }, correctOption: 'b' })

    const studentSnapshot = service.getSnapshot({ role: 'student', participantId: ALICE, presence: presence([ALICE]) })
    expect(studentSnapshot.poll).toMatchObject({ status: 'open', counts: null, totalVotes: 1, myVote: 'b' })
    expect(studentSnapshot.poll!.correctOption).toBeUndefined()
    expect(studentSnapshot.poll!.explanation).toBe('')

    const toolState = service.getToolState(presence([ALICE]))
    expect(toolState.currentPage).toBe(4)
    expect(toolState.activePoll).toMatchObject({
      id: 'poll-token',
      status: 'open',
      counts: { a: 0, b: 1, c: 0, d: 0 },
      totalVotes: 1,
      correctOption: 'b',
    })
  })
})

describe('学员、提问与作答状态', () => {
  it('joinParticipant 校验参与者标识与昵称，重名不改 revision', () => {
    const service = createService()
    expect(expectAppError(() => service.joinParticipant('short', '小明'), 'INVALID_PARTICIPANT').message)
      .toBe('参与者标识无效')
    expect(expectAppError(() => service.joinParticipant('bad id!', '小明'), 'INVALID_PARTICIPANT').message)
      .toBe('参与者标识无效')
    expect(expectAppError(() => service.joinParticipant('x'.repeat(65), '小明'), 'INVALID_PARTICIPANT').message)
      .toBe('参与者标识无效')
    expect(expectAppError(() => service.joinParticipant(ALICE, '   ')).message).toBe('昵称 不能为空')
    expect(expectAppError(() => service.joinParticipant(ALICE, 'x'.repeat(25))).message)
      .toBe('昵称 过长（最多 24 个字符）')
    expect(expectAppError(() => service.joinParticipant(ALICE, 123 as unknown as string)).message)
      .toBe('昵称 必须是文本')

    const participant = service.joinParticipant(ALICE, '  小艾  ')
    expect(participant).toMatchObject({ id: ALICE, name: '小艾', handRaised: false })
    expect(service.getParticipantRecords()).toHaveLength(1)
    const revision = service.revision

    expect(service.joinParticipant(ALICE, '小艾')).toEqual(participant)
    expect(service.revision).toBe(revision)

    expect(service.joinParticipant(ALICE, '艾老师').name).toBe('艾老师')
    expect(service.revision).toBe(revision + 1)
    expect(service.getParticipantRecords()).toHaveLength(1)
  })

  it('setHand 要求先加入，重复举手/放下不改 revision', () => {
    const service = createService()
    expect(expectAppError(() => service.setHand(ALICE, true), 'PARTICIPANT_NOT_FOUND', 404).message).toBe('请先加入课堂')
    join(service, ALICE)

    expect(service.setHand(ALICE, true)).toEqual({ raised: true, changed: true })
    const revision = service.revision
    expect(service.setHand(ALICE, true)).toEqual({ raised: true, changed: false })
    expect(service.revision).toBe(revision)
    expect(service.getParticipantRecords()[0].handRaised).toBe(true)

    expect(service.setHand(ALICE, false)).toEqual({ raised: false, changed: true })
    expect(service.getParticipantRecords()[0].handRaised).toBe(false)
  })

  it('快照按 presence 过滤学员与举手：host 看全部，student 只看在线', () => {
    const service = createService()
    join(service, ALICE, '小艾')
    join(service, BOB, '小博')
    service.setHand(ALICE, true)
    service.setHand(BOB, true)

    const hostSnapshot = service.getSnapshot({
      role: 'host',
      presence: presence([ALICE]),
    })
    expect(hostSnapshot.participants).toHaveLength(2)
    expect(hostSnapshot.participants.find(p => p.id === ALICE)).toMatchObject({ name: '小艾', online: true, handRaised: true })
    expect(hostSnapshot.participants.find(p => p.id === BOB)).toMatchObject({ name: '小博', online: false, handRaised: false })
    expect(hostSnapshot.onlineCount).toBe(1)
    expect(hostSnapshot.handCount).toBe(1)
    expect(hostSnapshot.hostOnline).toBe(true)
    expect(hostSnapshot.deckOnline).toBe(false)
    expect(hostSnapshot.aiMessages).toBeDefined()

    const studentSnapshot = service.getSnapshot({
      role: 'student',
      participantId: ALICE,
      presence: presence([ALICE]),
    })
    expect(studentSnapshot.participants.map(p => p.id)).toEqual([ALICE])
    expect(studentSnapshot.participants[0]).toMatchObject({ online: true, handRaised: true })
    expect(studentSnapshot.onlineCount).toBe(1)
    expect(studentSnapshot.handCount).toBe(1)
    expect(studentSnapshot.aiMessages).toBeUndefined()

    const emptySnapshot = service.getSnapshot({ role: 'student', participantId: ALICE })
    expect(emptySnapshot.participants).toEqual([])
    expect(emptySnapshot.onlineCount).toBe(0)
    expect(emptySnapshot.handCount).toBe(0)
    expect(emptySnapshot.hostOnline).toBe(false)
  })

  it('addQuestion 要求已加入、清洗文本并校验长度', () => {
    const service = createService()
    expect(expectAppError(() => service.addQuestion(ALICE, '未加入也能问吗'), 'PARTICIPANT_NOT_FOUND', 404).message)
      .toBe('请先加入课堂')
    join(service, ALICE, '小艾')

    expect(expectAppError(() => service.addQuestion(ALICE, ' a ')).message).toBe('问题太短了，至少写 2 个字')
    expect(expectAppError(() => service.addQuestion(ALICE, '   ')).message).toBe('问题 不能为空')
    expect(expectAppError(() => service.addQuestion(ALICE, 'x'.repeat(241))).message)
      .toBe('问题 过长（最多 240 个字符）')
    expect(expectAppError(() => service.addQuestion(ALICE, 123 as unknown as string)).message).toBe('问题 必须是文本')

    const question = service.addQuestion(ALICE, '  什么是   Token？  ')
    expect(question.id).toMatch(/^q_/)
    expect(question).toMatchObject({
      author: '小艾',
      text: '什么是 Token？',
      status: 'pending',
      upvotes: 0,
      myUpvote: false,
    })
    expect(Number.isNaN(Date.parse(question.createdAt))).toBe(false)
    expect(service.getSnapshot({ role: 'host' }).pendingQuestionCount).toBe(1)
    expect(service.getSnapshot({ role: 'student', participantId: ALICE }).pendingQuestionCount).toBe(1)
  })

  it('同一学员 2.5 秒内重复提问会被限流，冷却后可再次提问', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
    const service = createService()
    join(service, ALICE)

    const first = service.addQuestion(ALICE, '第一个问题')
    const error = expectAppError(() => service.addQuestion(ALICE, '第二个问题'), 'ASK_COOLDOWN', 429)
    expect(error.message).toBe('提问太快了，先等两秒再发')

    vi.setSystemTime(new Date('2026-01-01T00:00:00.800Z'))
    expectAppError(() => service.addQuestion(ALICE, '还是太快'), 'ASK_COOLDOWN', 429)
    expect(service.getQuestionViews()).toHaveLength(1)

    // 不同学员不受同一人的冷却影响。
    join(service, BOB, '小博')
    const bobQuestion = service.addQuestion(BOB, '小博的问题')
    expect(bobQuestion.id).not.toBe(first.id)

    vi.setSystemTime(new Date('2026-01-01T00:00:02.600Z'))
    const second = service.addQuestion(ALICE, '冷却结束的问题')
    expect(second.id).not.toBe(first.id)
    expect(service.getQuestionViews()).toHaveLength(3)
  })

  it('提问数量达到上限后拒绝新增，reset 后恢复', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-02-01T00:00:00.000Z'))
    const service = createService()
    join(service, ALICE)
    expect(MAX_QUESTIONS).toBe(120)

    for (let i = 0; i < MAX_QUESTIONS; i++) {
      vi.setSystemTime(new Date(Date.UTC(2026, 1, 1, 0, 0, i * 3)))
      service.addQuestion(ALICE, `问题编号 ${i}`)
    }
    expect(service.getQuestionViews()).toHaveLength(MAX_QUESTIONS)

    vi.setSystemTime(new Date('2026-02-02T00:00:00.000Z'))
    const error = expectAppError(() => service.addQuestion(ALICE, '第 121 个问题'), 'QUESTION_LIMIT', 409)
    expect(error.message).toBe('提问数量已达上限，请等待讲师清理')

    service.reset()
    vi.setSystemTime(new Date('2026-02-03T00:00:00.000Z'))
    expect(() => service.addQuestion(ALICE, '重置后的新问题')).not.toThrow()
    expect(service.getQuestionViews()).toHaveLength(1)
    expect(service.getQuestionViews()[0]).toMatchObject({ author: '小艾', status: 'pending' })
  })

  it('upvoteQuestion 对同一学员切换点赞，myUpvote 按学员区分', () => {
    const service = createService()
    join(service, ALICE, '小艾')
    join(service, BOB, '小博')
    const question = service.addQuestion(ALICE, '注意力到底在看什么？')

    expect(service.upvoteQuestion(ALICE, question.id)).toEqual({ upvoted: true })
    expect(service.getQuestionViews(ALICE)[0]).toMatchObject({ upvotes: 1, myUpvote: true })
    expect(service.getQuestionViews(BOB)[0]).toMatchObject({ upvotes: 1, myUpvote: false })
    expect(service.getQuestionViews()[0]).toMatchObject({ upvotes: 1, myUpvote: false })

    expect(service.upvoteQuestion(BOB, question.id)).toEqual({ upvoted: true })
    expect(service.getQuestionViews()[0]).toMatchObject({ upvotes: 2 })
    expect(service.getSnapshot({ role: 'host' }).questions[0]).toMatchObject({ upvotes: 2 })

    expect(service.upvoteQuestion(ALICE, question.id)).toEqual({ upvoted: false })
    expect(service.getQuestionViews(ALICE)[0]).toMatchObject({ upvotes: 1, myUpvote: false })
    expect(service.getQuestionViews(BOB)[0]).toMatchObject({ upvotes: 1, myUpvote: true })

    expect(expectAppError(() => service.upvoteQuestion(ALICE, 'q_missing'), 'QUESTION_NOT_FOUND', 404).message)
      .toBe('问题不存在')
    expect(expectAppError(() => service.upvoteQuestion('stu_ghost01', question.id), 'PARTICIPANT_NOT_FOUND', 404).message)
      .toBe('请先加入课堂')
  })

  it('setQuestionStatus 在 pending/answered 间切换并维护待回答计数', () => {
    const service = createService()
    join(service, ALICE)
    join(service, BOB, '小博')
    const first = service.addQuestion(ALICE, '第一个待回答问题')
    const second = service.addQuestion(BOB, '第二个待回答问题')
    expect(service.getSnapshot({ role: 'host' }).pendingQuestionCount).toBe(2)

    expect(service.setQuestionStatus(first.id, 'answered', 'host')).toEqual({ changed: true })
    expect(service.getQuestionViews()[0]).toMatchObject({ id: first.id, status: 'answered' })
    expect(service.getSnapshot({ role: 'host' }).pendingQuestionCount).toBe(1)

    expect(service.setQuestionStatus(first.id, 'answered', 'host')).toEqual({ changed: false })
    const revision = service.revision
    expect(service.setQuestionStatus(first.id, 'answered', 'host')).toEqual({ changed: false })
    expect(service.revision).toBe(revision)

    expect(service.setQuestionStatus(first.id, 'pending', 'host')).toEqual({ changed: true })
    expect(service.getSnapshot({ role: 'host' }).pendingQuestionCount).toBe(2)
    expect(service.getQuestionViews().map(q => q.id)).toEqual([first.id, second.id])

    expect(expectAppError(() => service.setQuestionStatus('q_missing', 'answered'), 'QUESTION_NOT_FOUND', 404).message)
      .toBe('问题不存在')
    expect(expectAppError(() => service.setQuestionStatus(first.id, 'done' as never)).message)
      .toBe('status 仅支持 pending 或 answered')
  })

  it('getToolState 的 pendingQuestions 只含待回答并按点赞数降序取前 8 条', () => {
    const service = createService()
    const voterIds = Array.from({ length: 10 }, (_, i) => `stu_voter_${String(i).padStart(2, '0')}`)
    for (let i = 0; i < voterIds.length; i++)
      join(service, voterIds[i], `参与者 ${i}`)

    // 第 i 个问题由参与者 i 提出，并恰好获得 i 个赞（0,1,2,…,9），
    // 从而让“越晚提出且票数越高”的问题排在最前，验证按票数排序而非时间排序。
    const questions: Array<{ id: string; text: string }> = []
    for (let i = 0; i < voterIds.length; i++) {
      const question = service.addQuestion(voterIds[i], `问题 ${i}`)
      questions.push({ id: question.id, text: question.text })
      for (let j = 0; j < i; j++)
        service.upvoteQuestion(voterIds[j], question.id)
    }
    expect(questions).toHaveLength(10)

    const pending = service.getToolState().pendingQuestions as Array<{ id: string; upvotes: number; text: string; author: string }>
    expect(pending).toHaveLength(8)
    expect(pending.map(q => q.upvotes)).toEqual([9, 8, 7, 6, 5, 4, 3, 2])
    expect(pending[0].id).toBe(questions[9].id)
    expect(pending[0].text).toBe('问题 9')
    expect(pending[0].author).toBe('参与者 9')

    service.setQuestionStatus(questions[9].id, 'answered')
    const afterAnswer = service.getToolState().pendingQuestions as Array<{ id: string }>
    expect(afterAnswer.some(q => q.id === questions[9].id)).toBe(false)
    expect(afterAnswer).toHaveLength(8)
    expect(afterAnswer[0].id).toBe(questions[8].id)
  })
})

describe('讲解、AI 消息与重置', () => {
  it('addNarration 清洗文本、按来源设置默认作者并 clamp 页码', () => {
    const service = createService()
    service.goToPage(3)

    const mcp = service.addNarration({ source: 'mcp', text: '  大家好，我们看这一页。  ' })
    expect(mcp.id).toMatch(/^nar_/)
    expect(mcp).toMatchObject({ source: 'mcp', author: '外部 AI', text: '大家好，我们看这一页。', slide: 3 })
    expect(service.addNarration({ source: 'ai', text: 'AI 讲解' }).author).toBe('AI 助教')
    expect(service.addNarration({ source: 'host', text: '老师讲解' }).author).toBe('讲师')

    expect(service.addNarration({ source: 'mcp', author: '自定义讲师', text: '自定义', slide: 99 })).toMatchObject({
      author: '自定义讲师',
      slide: 12,
    })
    expect(service.addNarration({ source: 'mcp', text: '负页码', slide: -5 }).slide).toBe(1)
    expect(service.addNarration({ source: 'mcp', text: '零页码', slide: 0 }).slide).toBe(1)
    expect(service.addNarration({ source: 'mcp', author: 'x'.repeat(100), text: '长作者' }).author).toHaveLength(60)

    expect(expectAppError(() => service.addNarration({ source: 'mcp', text: 123 as unknown as string })).message)
      .toBe('讲解内容必须是文本')
    expect(expectAppError(() => service.addNarration({ source: 'mcp', text: '   ' })).message).toBe('讲解内容不能为空')
    expect(expectAppError(() => service.addNarration({ source: 'mcp', text: 'x'.repeat(12001) })).message)
      .toBe('单次讲解内容过长（最多 12000 字）')

    const snapshot = service.getSnapshot({ role: 'host' })
    expect(snapshot.narrations.at(-1)).toMatchObject({ source: 'mcp', author: 'x'.repeat(60), text: '长作者' })
  })

  it('讲解保留最近 30 条到快照，内部上限为 MAX_NARRATIONS', () => {
    const dataDir = mkdtempSync(path.join(tmpdir(), 'lumen-narr-'))
    try {
      const service = createService({ persist: true, dataDir, roomId: 'narr-room' })
      expect(MAX_NARRATIONS).toBe(40)
      for (let i = 0; i < MAX_NARRATIONS + 2; i++)
        service.addNarration({ source: 'host', text: `讲解 ${i}`, slide: 1 })

      const snapshot = service.getSnapshot({ role: 'host' })
      expect(snapshot.narrations).toHaveLength(30)
      expect(snapshot.narrations.at(-1)!.text).toBe(`讲解 ${MAX_NARRATIONS + 1}`)
      expect(snapshot.narrations[0].text).toBe(`讲解 ${MAX_NARRATIONS + 1 - 29}`)

      const persisted = JSON.parse(readFileSync(path.join(dataDir, 'room-narr-room.json'), 'utf8')) as { narrations: unknown[] }
      expect(persisted.narrations).toHaveLength(MAX_NARRATIONS)
    }
    finally {
      rmSync(dataDir, { recursive: true, force: true })
    }
  })

  it('AI 消息清洗、截断，并可从历史中过滤错误提示', () => {
    const service = createService()

    const user = service.addUserMessage('  请解释这一页  ')
    expect(user).toMatchObject({ role: 'user', content: '请解释这一页' })
    expect(user.id).toMatch(/^msg_/)
    expect(expectAppError(() => service.addUserMessage('   ')).message).toBe('消息 不能为空')
    expect(expectAppError(() => service.addUserMessage('x'.repeat(1501))).message).toBe('消息 过长（最多 1500 个字符）')

    const first = service.addAssistantMessage({ content: '讲解 A', mode: 'model', toolsUsed: ['classroom_go_to_slide'] })
    expect(first).toMatchObject({
      role: 'assistant',
      content: '讲解 A',
      mode: 'model',
      error: false,
      toolsUsed: ['classroom_go_to_slide'],
    })
    const failed = service.addAssistantMessage({ content: '> ⚠️ 本次回答未能完成：网络错误', mode: 'model', error: true })
    expect(failed.error).toBe(true)
    expect(service.addAssistantMessage({ content: '讲解 B', mode: 'demo', toolsUsed: [] }).toolsUsed).toBeUndefined()
    expect(service.addAssistantMessage({ content: 'x'.repeat(20010), mode: 'model' }).content).toHaveLength(20000)

    expect(service.getMessages()).toHaveLength(5)
    expect(service.getAiHistory(16).map(m => m.content)).toEqual(['请解释这一页', '讲解 A', '讲解 B', 'x'.repeat(20000)])
    expect(service.getAiHistory(2).map(m => m.content)).toEqual(['讲解 B', 'x'.repeat(20000)])
    expect(service.getAiHistory(99).some(m => m.error)).toBe(false)
    expect(MAX_AI_MESSAGES).toBe(80)
    expect(service.getSnapshot({ role: 'host' }).aiMessages).toHaveLength(5)
    expect(service.getSnapshot({ role: 'student', participantId: ALICE }).aiMessages).toBeUndefined()
  })

  it('reset 清空互动状态、保留学员并放下所有举手，同时广播 reset 事件', () => {
    const service = createService()
    join(service, ALICE, '小艾')
    join(service, BOB, '小博')
    service.setHand(ALICE, true)
    service.setHand(BOB, true)
    service.addQuestion(ALICE, '重置前的问题')
    service.upvoteQuestion(BOB, service.getQuestionViews()[0].id)
    service.openPoll('poll-token')
    service.vote(ALICE, 'poll-token', 'a')
    service.goToPage(6)
    service.addAnnotation({ kind: 'highlight', page: 6, rect: { x: 0.1, y: 0.1, w: 0.3, h: 0.2 } }, 'host')
    service.addAnnotation({ kind: 'text', page: 2, x: 0.2, y: 0.3, text: '另一页便签' }, 'host')
    service.addNarration({ source: 'ai', text: '重置前的讲解', slide: 6 })
    service.addUserMessage('重置前的提问')
    service.addAssistantMessage({ content: '重置前的回答', mode: 'demo' })

    const before = service.getSnapshot({ role: 'host', presence: presence([ALICE, BOB]) })
    expect(before.annotations).toHaveLength(2)
    expect(before.questions).toHaveLength(1)
    expect(before.poll).not.toBeNull()
    expect(before.narrations).toHaveLength(1)
    expect(before.aiMessages).toHaveLength(2)

    const changes: ServiceChange[] = []
    service.on('change', (change: ServiceChange) => { changes.push(change) })
    const revision = service.revision
    const startedAt = service.startedAt
    service.reset('host')

    expect(service.revision).toBe(revision + 1)
    expect(service.currentPage).toBe(1)
    expect(service.activePollId).toBeNull()
    expect(changes).toEqual([{ kind: 'reset', pageChanged: true, actor: 'host' }])
    expect(Number.isNaN(Date.parse(service.startedAt))).toBe(false)
    expect(service.startedAt >= startedAt).toBe(true)

    const after = service.getSnapshot({ role: 'host', presence: presence([ALICE, BOB]) })
    expect(after.page).toBe(1)
    expect(after.annotations).toEqual([])
    expect(after.questions).toEqual([])
    expect(after.pendingQuestionCount).toBe(0)
    expect(after.poll).toBeNull()
    expect(after.narrations).toEqual([])
    expect(after.aiMessages).toEqual([])
    expect(after.participants).toHaveLength(2)
    expect(after.participants.every(p => p.handRaised === false)).toBe(true)
    expect(after.onlineCount).toBe(2)
    expect(after.handCount).toBe(0)

    expect(service.getParticipantRecords().map(p => p.id)).toEqual([ALICE, BOB])
    expect(service.getMessages()).toEqual([])
    expect(service.getAiHistory()).toEqual([])
    const toolState = service.getToolState(presence([ALICE, BOB]))
    expect(toolState).toMatchObject({ currentPage: 1, activePoll: null, pendingQuestions: [], annotationsOnCurrentPage: 0, recentNarrations: [] })

    expect(expectAppError(() => service.vote(ALICE, 'poll-token', 'a'), 'POLL_CLOSED', 409)).toBeInstanceOf(AppError)
    expectAppError(() => service.revealPoll(), 'NO_ACTIVE_POLL')
    expect(expectAppError(() => service.upvoteQuestion(ALICE, 'q_old'), 'QUESTION_NOT_FOUND', 404)).toBeInstanceOf(AppError)

    // reset 之后课堂可以重新使用。
    service.goToPage(2)
    expect(service.addAnnotation({ kind: 'text', page: 2, x: 0.1, y: 0.1, text: '新便签' }, 'host').page).toBe(2)
    expect(service.addQuestion(BOB, '重置后的新问题').author).toBe('小博')
    expect(service.setHand(ALICE, true)).toEqual({ raised: true, changed: true })
  })

  it('persist=true 将状态写入 dataDir，重建服务后恢复', () => {
    const dataDir = mkdtempSync(path.join(tmpdir(), 'lumen-persist-'))
    const roomId = 'persist-room'
    const file = path.join(dataDir, `room-${roomId}.json`)
    try {
      const first = createService({ persist: true, dataDir, roomId })
      join(first, ALICE, '小艾')
      join(first, BOB, '小博')
      first.setHand(ALICE, true)
      first.addQuestion(ALICE, '持久化的问题')
      first.openPoll('poll-token')
      first.vote(BOB, 'poll-token', 'b')
      first.goToPage(7)
      first.addAnnotation({ kind: 'text', page: 7, x: 0.2, y: 0.3, text: '持久化便签' }, 'host')
      first.addNarration({ source: 'mcp', text: '持久化讲解', slide: 7 })
      first.addUserMessage('持久化消息')
      first.addAssistantMessage({ content: '持久化回答', mode: 'demo' })

      expect(existsSync(file)).toBe(true)
      const persisted = JSON.parse(readFileSync(file, 'utf8')) as {
        version: number
        roomId: string
        page: number
        poll: { pollId: string; status: string; votes: Record<string, string> }
        annotations: unknown[]
        questions: unknown[]
        narrations: unknown[]
        aiMessages: unknown[]
        participants: unknown[]
      }
      expect(persisted).toMatchObject({ version: 1, roomId, page: 7 })
      expect(persisted.poll).toMatchObject({ pollId: 'poll-token', status: 'open', votes: { [BOB]: 'b' } })
      expect(persisted.annotations).toHaveLength(1)
      expect(persisted.questions).toHaveLength(1)
      expect(persisted.narrations).toHaveLength(1)
      expect(persisted.aiMessages).toHaveLength(2)
      expect(persisted.participants).toHaveLength(2)

      const restored = createService({ persist: true, dataDir, roomId })
      expect(restored.currentPage).toBe(7)
      expect(restored.revision).toBe(first.revision)
      expect(restored.startedAt).toBe(first.startedAt)
      expect(restored.activePollId).toBe('poll-token')
      expect(restored.getParticipantRecords().map(p => p.name)).toEqual(['小艾', '小博'])
      expect(restored.getQuestionViews()[0]).toMatchObject({ text: '持久化的问题', status: 'pending', author: '小艾' })
      expect(restored.getMessages().map(m => m.content)).toEqual(['持久化消息', '持久化回答'])

      const snapshot = restored.getSnapshot({ role: 'host', presence: presence([ALICE, BOB]) })
      expect(snapshot.annotations).toHaveLength(1)
      expect(snapshot.annotations[0]).toMatchObject({ page: 7, kind: 'text', text: '持久化便签' })
      expect(snapshot.narrations[0]).toMatchObject({ source: 'mcp', text: '持久化讲解', slide: 7 })
      expect(snapshot.poll).toMatchObject({ id: 'poll-token', status: 'open', counts: { a: 0, b: 1, c: 0, d: 0 } })
      expect(snapshot.participants.find(p => p.id === ALICE)).toMatchObject({ handRaised: true })
      expect(snapshot.participants.find(p => p.id === BOB)).toMatchObject({ handRaised: false })
    }
    finally {
      rmSync(dataDir, { recursive: true, force: true })
    }
  })

  it('损坏的持久化文件不会阻止服务启动（回退到干净课堂）', () => {
    const dataDir = mkdtempSync(path.join(tmpdir(), 'lumen-corrupt-'))
    const roomId = 'corrupt-room'
    try {
      const file = path.join(dataDir, `room-${roomId}.json`)
      rmSync(file, { force: true })
      // 先写坏文件；服务在构造时读取并应忽略它。
      writeFileSync(file, '{ not valid json', 'utf8')
      const service = createService({ persist: true, dataDir, roomId })
      expect(service.currentPage).toBe(1)
      expect(service.revision).toBe(0)
      expect(service.getSnapshot({ role: 'host' }).annotations).toEqual([])
      expect(service.getSnapshot({ role: 'host' }).questions).toEqual([])
      expect(service.getParticipantRecords()).toEqual([])
    }
    finally {
      rmSync(dataDir, { recursive: true, force: true })
    }
  })
})

describe('规则常量', () => {
  it('上限与冷却常量符合产品规则', () => {
    expect(MAX_ANNOTATIONS).toBe(300)
    expect(MAX_QUESTIONS).toBe(120)
    expect(MAX_NARRATIONS).toBe(40)
    expect(MAX_AI_MESSAGES).toBe(80)
    expect(POLLS).toHaveLength(3)
  })
})
