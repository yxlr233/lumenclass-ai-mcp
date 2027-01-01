import { readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { CourseRepository, parseDeck, readDeck } from '../src/server/course'
import { POLLS, SLIDES_META } from '../src/server/course-data'
import { REPO_ROOT, createFixtureRoot, fixtureDeckSource } from './helpers'

/**
 * Self-made Slidev fixture. It intentionally contains the edge cases the real
 * deck may not exercise: headmatter values, quoted values, an empty headmatter
 * value, code fences containing `---`, `<Notes>`, missing notes, slide-level
 * frontmatter, CRLF line endings and a BOM.
 */
const FIXTURE_DECK = [
  '---',
  'theme: default',
  'title: "课堂解析 fixture"',
  'aspectRatio: 16/9',
  'emptyValue:',
  '---',
  '',
  '# 第一页：开场',
  '',
  '第一页正文，保留 **强调** 与 `代码`。',
  '',
  '<Notes>',
  '第一页讲师备注。',
  '</Notes>',
  '',
  '---',
  '',
  '## 第二页：代码块里的分隔线',
  '',
  '```yaml',
  'key: value',
  '---',
  'still: inside-fence',
  '```',
  '',
  '代码块之后的正文。',
  '',
  '---',
  '',
  '# 第三页：没有备注',
  '',
  '第三页正文。',
  '',
  '---',
  '',
  '### 只有三级标题',
  '',
  '没有一级或二级标题的页面。',
  '',
].join('\n')

describe('parseDeck', () => {
  it('解析 headmatter，并按分隔线切出幻灯片', () => {
    const { headmatter, slides } = parseDeck(FIXTURE_DECK)

    expect(headmatter).toEqual({
      theme: 'default',
      title: '课堂解析 fixture',
      aspectRatio: '16/9',
    })
    expect(slides).toHaveLength(4)
    expect(slides.map(s => s.index)).toEqual([1, 2, 3, 4])
  })

  it('提取一级/二级标题并忽略三级标题', () => {
    const { slides } = parseDeck(FIXTURE_DECK)

    expect(slides[0].heading).toBe('第一页：开场')
    expect(slides[1].heading).toBe('第二页：代码块里的分隔线')
    expect(slides[2].heading).toBe('第三页：没有备注')
    expect(slides[3].heading).toBe('')
  })

  it('去掉标题里的强调符号', () => {
    const { slides } = parseDeck('---\ntheme: default\n---\n\n# **加粗** 与 `代码` 标题\n\n正文\n')
    expect(slides).toHaveLength(1)
    expect(slides[0].heading).toBe('加粗 与 代码 标题')
    expect(slides[0].body).toContain('正文')
  })

  it('代码块里的 --- 不会被当作幻灯片分隔线', () => {
    const { slides } = parseDeck(FIXTURE_DECK)

    expect(slides[1].body).toContain('key: value')
    expect(slides[1].body).toContain('still: inside-fence')
    expect(slides[1].body).toContain('代码块之后的正文。')
    // 波浪线围栏同样受保护。
    const tilde = parseDeck('---\ntheme: default\n---\n\n# 页\n\n~~~\n---\n~~~\n\n尾\n')
    expect(tilde.slides).toHaveLength(1)
    expect(tilde.slides[0].body).toContain('尾')
  })

  it('提取 <Notes> 讲师备注，并从正文移除备注块', () => {
    const { slides } = parseDeck(FIXTURE_DECK)

    expect(slides[0].notes).toBe('第一页讲师备注。')
    expect(slides[0].body).toContain('第一页正文')
    expect(slides[0].body).not.toContain('<Notes>')
    expect(slides[0].body).not.toContain('第一页讲师备注')
    expect(slides[2].notes).toBe('')
    expect(slides[2].body).toBe('# 第三页：没有备注\n\n第三页正文。')
  })

  it('把多行 <Notes> 内容完整归入 notes', () => {
    const { slides } = parseDeck([
      '---',
      'theme: default',
      '---',
      '',
      '# 页',
      '',
      '正文',
      '',
      '<Notes>',
      '第一行备注',
      '',
      '第二行备注',
      '</Notes>',
      '',
      '备注之后的正文',
      '',
    ].join('\n'))
    expect(slides[0].notes).toContain('第一行备注')
    expect(slides[0].notes).toContain('第二行备注')
    expect(slides[0].body).toContain('备注之后的正文')
    expect(slides[0].body).not.toContain('第一行备注')
  })

  it('兼容 BOM 与 CRLF 换行', () => {
    const crlf = `\uFEFF${FIXTURE_DECK.replace(/\n/g, '\r\n')}`
    const { slides } = parseDeck(crlf)

    expect(slides).toHaveLength(4)
    expect(slides[0].heading).toBe('第一页：开场')
    expect(slides[0].notes).toBe('第一页讲师备注。')
    expect(slides[1].body).toContain('still: inside-fence')
    expect(slides[0].body).not.toContain('\r')
  })

  it('跳过连续分隔线产生的空白块', () => {
    const { slides } = parseDeck('---\ntheme: default\n---\n\n---\n\n---\n\n# 唯一一页\n\n正文\n---\n---\n')
    expect(slides).toHaveLength(1)
    expect(slides[0].heading).toBe('唯一一页')
  })

  it('保留原始 raw 文本用于调试', () => {
    const { slides } = parseDeck(FIXTURE_DECK)
    expect(slides[0].raw).toContain('# 第一页：开场')
    expect(slides[0].raw).toContain('<Notes>')
    expect(slides[0].raw.startsWith('# 第一页：开场')).toBe(true)
  })

  it('没有 headmatter 时也能解析普通幻灯片', () => {
    const { headmatter, slides } = parseDeck('# 第一页\n\n正文\n\n---\n\n# 第二页\n\n正文\n')
    expect(headmatter).toEqual({})
    expect(slides.map(s => s.heading)).toEqual(['第一页', '第二页'])
  })

  it('空文档得到零页', () => {
    expect(parseDeck('').slides).toEqual([])
    expect(parseDeck('---\ntheme: default\n---\n\n').slides).toEqual([])
  })

  it('每页 frontmatter 应作为同一页的元数据，而不是多切出一页', () => {
    const perSlideFrontmatter = [
      '---',
      'theme: default',
      '---',
      '',
      '# 第一页',
      '',
      '正文一',
      '',
      '---',
      'layout: two-cols',
      'title: "第二页 frontmatter"',
      '---',
      '',
      '# 第二页',
      '',
      '正文二',
      '',
    ].join('\n')
    const { slides } = parseDeck(perSlideFrontmatter)

    expect(slides).toHaveLength(2)
    expect(slides[1].frontmatter).toEqual({ layout: 'two-cols', title: '第二页 frontmatter' })
    expect(slides[1].heading).toBe('第二页')
    expect(slides[1].body).toBe('# 第二页\n\n正文二')
  })
})

describe('CourseRepository（自造 12 页 fixture）', () => {
  const root = createFixtureRoot()
  const repo = new CourseRepository(root)

  afterAll(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it('课程信息与目录来自 12 页课程元数据', () => {
    const info = repo.getInfo()
    const outline = repo.getOutline()

    expect(info.id).toBe('ai-literacy-03')
    expect(info.title).toBe('从 Token 到 Agent')
    expect(info.totalSlides).toBe(12)
    expect(info.slides).toHaveLength(12)
    expect(outline).toHaveLength(12)
    expect(outline.map(s => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(outline[0].title).toBe('从 Token 到 Agent')
    expect(outline[7].title).toBe('MCP：AI 世界的 USB-C')
    expect(outline[11].title).toBe('带走一句话')
    expect(outline.filter(s => s.hasPoll).map(s => s.index)).toEqual([4, 9, 12])
    expect(outline[0].keyPoints.length).toBeGreaterThan(0)
    expect(outline.every(s => s.durationMinutes > 0)).toBe(true)
  })

  it('getSlides 将解析后的正文/备注与 12 页元数据按 index 对齐', () => {
    const slides = repo.getSlides()

    expect(slides).toHaveLength(12)
    expect(slides.map(s => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    for (const meta of SLIDES_META) {
      const slide = slides.find(s => s.index === meta.index)
      expect(slide, `第 ${meta.index} 页`).toBeDefined()
      expect(slide!.title).toBe(meta.title)
      expect(slide!.section).toBe(meta.section)
      expect(slide!.summary).toBe(meta.summary)
      expect(slide!.keyPoints).toEqual(meta.keyPoints)
      expect(slide!.body).toContain(`第 ${meta.index} 页测试正文`)
      expect(slide!.notes).toContain(`第 ${meta.index} 页讲师备注`)
      expect(slide!.hasPoll).toBe([4, 9, 12].includes(meta.index))
    }
    expect(slides[3].pollId).toBe('poll-token')
    expect(slides[8].pollId).toBe('poll-mcp')
    expect(slides[11].pollId).toBe('poll-exit')
    expect(slides[0].pollId).toBeUndefined()
  })

  it('getSlide 按页码返回详情，未知页码返回 undefined', () => {
    expect(repo.getSlide(5)?.title).toBe('注意力：让每个词看见彼此')
    expect(repo.getSlide(5)?.body).toContain('第 5 页测试正文')
    expect(repo.getSlide(0)).toBeUndefined()
    expect(repo.getSlide(13)).toBeUndefined()
    expect(repo.getSlide(1.5)).toBeUndefined()
  })

  it('getDeckStats 对 12 页 fixture 报告完全匹配', () => {
    expect(repo.getDeckStats()).toEqual({ parsed: 12, expected: 12, mismatches: [] })
  })

  it('getDeckStats 能定位标题不匹配的页码', () => {
    const mismatchedRoot = createFixtureRoot(
      fixtureDeckSource().replace('# 文字，先变成一串数字', '# 完全无关的标题'),
    )
    try {
      const stats = new CourseRepository(mismatchedRoot).getDeckStats()
      expect(stats.parsed).toBe(12)
      expect(stats.expected).toBe(12)
      expect(stats.mismatches).toEqual([3])
    }
    finally {
      rmSync(mismatchedRoot, { recursive: true, force: true })
    }
  })

  it('getDeckStats 对缺页的 deck 报告缺失页码', () => {
    const shortSource = [
      '---',
      'theme: default',
      '---',
      '',
      ...SLIDES_META.slice(0, 11).map(meta => [
        '---',
        '',
        `# ${meta.title}`,
        '',
        '正文',
        '',
      ].join('\n')),
    ].join('\n')
    const shortRoot = createFixtureRoot(shortSource)
    try {
      const stats = new CourseRepository(shortRoot).getDeckStats()
      expect(stats.parsed).toBe(11)
      expect(stats.expected).toBe(12)
      expect(stats.mismatches).toEqual([12])
    }
    finally {
      rmSync(shortRoot, { recursive: true, force: true })
    }
  })

  it('真实 slides 缺失时读取会抛出清晰的错误', () => {
    const emptyRoot = createFixtureRoot()
    rmSync(path.join(emptyRoot, 'slides', 'slides.md'), { force: true })
    try {
      expect(() => readDeck(emptyRoot)).toThrow(/Slidev deck not found/)
    }
    finally {
      rmSync(emptyRoot, { recursive: true, force: true })
    }
  })
})

describe('课程元数据与投票定义', () => {
  it('12 页元数据完整且页码连续', () => {
    expect(SLIDES_META).toHaveLength(12)
    expect(SLIDES_META.map(s => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    for (const slide of SLIDES_META) {
      expect(slide.title.length).toBeGreaterThan(0)
      expect(slide.summary.length).toBeGreaterThan(0)
      expect(slide.keyPoints.length).toBeGreaterThan(0)
      expect(slide.demo.length).toBeGreaterThan(0)
      expect(slide.focus.label.length).toBeGreaterThan(0)
    }
  })

  it('3 道投票定义合法，页码与元数据 hasPoll 一致', () => {
    expect(POLLS).toHaveLength(3)
    expect(POLLS.map(p => p.id)).toEqual(['poll-token', 'poll-mcp', 'poll-exit'])
    expect(POLLS.map(p => p.slide)).toEqual([4, 9, 12])
    for (const poll of POLLS) {
      expect(poll.question.length).toBeGreaterThan(0)
      expect(poll.options.length).toBeGreaterThanOrEqual(2)
      expect(new Set(poll.options.map(o => o.id)).size).toBe(poll.options.length)
      expect(poll.explanation.length).toBeGreaterThan(0)
      if (poll.correctOption !== undefined)
        expect(poll.options.some(o => o.id === poll.correctOption)).toBe(true)
      expect(SLIDES_META[poll.slide - 1].hasPoll).toBe(true)
    }
    expect(POLLS.find(p => p.id === 'poll-exit')?.correctOption).toBeUndefined()
  })
})

/**
 * Optional real-deck validation. It is skipped while slides/slides.md is still
 * a smoke/probe deck (not 12 slides) and automatically starts guarding the real
 * course once the formal deck is in place. The repository data is read directly
 * (not through SLIDES_FILE) to keep this check independent from the environment.
 */
function loadRealDeck() {
  try {
    const source = readFileSync(path.join(REPO_ROOT, 'slides', 'slides.md'), 'utf8')
    return parseDeck(source)
  }
  catch {
    return { headmatter: {}, slides: [] }
  }
}

const realDeck = loadRealDeck()
const realDeckReady = realDeck.slides.length === 12

describe('真实 slides/slides.md（正式 12 页写入后自动启用）', () => {
  it.skipIf(!realDeckReady)('真实课件解析为 12 页，标题与 metadata 全部对齐，正文非空', () => {
    expect(realDeck.slides).toHaveLength(12)

    const mismatches = SLIDES_META.flatMap((meta) => {
      const heading = realDeck.slides[meta.index - 1]?.heading ?? ''
      return !heading || !meta.title.includes(heading.slice(0, 4)) ? [meta.index] : []
    })
    expect(mismatches).toEqual([])
    for (const meta of SLIDES_META) {
      const slide = realDeck.slides[meta.index - 1]
      expect(slide.body.trim().length, `第 ${meta.index} 页正文为空`).toBeGreaterThan(0)
      expect(slide.heading.length, `第 ${meta.index} 页缺少标题`).toBeGreaterThan(0)
    }
  })

  it('仓库级 CourseRepository 在正式 12 页课件下统计一致', () => {
    // 真实 slides 尚未就绪时只验证元数据（不读取仓库 deck），避免被 smoke 内容卡住。
    const repo = new CourseRepository(REPO_ROOT)
    const outline = repo.getOutline()
    expect(outline).toHaveLength(12)
    expect(repo.getInfo().totalSlides).toBe(12)
    if (realDeckReady) {
      const stats = repo.getDeckStats()
      expect(stats.parsed).toBe(12)
      expect(stats.expected).toBe(12)
      expect(stats.mismatches).toEqual([])
      expect(repo.getSlides()).toHaveLength(12)
      expect(repo.getSlides().every(s => s.body.trim().length > 0)).toBe(true)
    }
  })
})
