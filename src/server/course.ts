import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { CourseInfo, CourseOutlineItem, SlideDetail } from '../../shared/types'
import { COURSE_META, POLLS, SLIDES_META, resolveCourseKey } from './course-data'

export interface ParsedDeckSlide {
  index: number
  raw: string
  frontmatter: Record<string, string>
  heading: string
  body: string
  notes: string
}

function stripQuotes(value: string): string {
  return value.trim().replace(/^['"]|['"]$/g, '')
}

function parseSimpleFrontmatter(block: string): { data: Record<string, string>; rest: string } {
  const lines = block.split('\n')
  if (lines[0]?.trim() !== '---')
    return { data: {}, rest: block }
  const end = lines.findIndex((line, i) => i > 0 && line.trim() === '---')
  if (end === -1)
    return { data: {}, rest: block }
  const data: Record<string, string> = {}
  for (const line of lines.slice(1, end)) {
    const match = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/)
    if (match && match[2] !== '')
      data[match[1]] = stripQuotes(match[2])
  }
  return { data, rest: lines.slice(end + 1).join('\n') }
}

function stripNotes(body: string): { body: string; notes: string } {
  const match = body.match(/<Notes>\s*([\s\S]*?)\s*<\/Notes>/)
  if (!match)
    return { body: body.trim(), notes: '' }
  return {
    body: body.replace(match[0], '').replace(/\n{3,}/g, '\n\n').trim(),
    notes: match[1].trim(),
  }
}

function firstHeading(body: string): string {
  for (const line of body.split('\n')) {
    const match = line.match(/^#{1,2}\s+(.+?)\s*#*$/)
    if (match)
      return match[1].replace(/[*_`~]/g, '').trim()
  }
  return ''
}

/**
 * A naive `---` split leaves the lines of a per-slide frontmatter block as
 * their own chunk. Such a chunk contains only `key: value` lines. It belongs
 * to the next slide, not to a slide of its own.
 */
function looksLikeFrontmatterLines(raw: string): boolean {
  const meaningful = raw.split('\n').map(line => line.trim()).filter(Boolean)
  return meaningful.length > 0 && meaningful.every(line => /^[A-Za-z_][\w-]*:\s*.*$/.test(line))
}

/** Split a Slidev markdown deck into slides. Keeps code fences intact. */
export function parseDeck(source: string): { headmatter: Record<string, string>; slides: ParsedDeckSlide[] } {
  const text = source.replace(/\r\n/g, '\n').replace(/^\uFEFF/, '')
  const lines = text.split('\n')
  let cursor = 0
  let headmatter: Record<string, string> = {}

  if (lines[0]?.trim() === '---') {
    const end = lines.findIndex((line, i) => i > 0 && line.trim() === '---')
    if (end !== -1) {
      headmatter = parseSimpleFrontmatter(lines.slice(0, end + 1).join('\n')).data
      cursor = end + 1
    }
  }

  const blocks: string[][] = []
  let current: string[] = []
  let fence: string | null = null
  for (let i = cursor; i < lines.length; i++) {
    const line = lines[i]
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/)
    if (fenceMatch) {
      const marker = fenceMatch[1][0]
      if (!fence)
        fence = marker
      else if (fence === marker)
        fence = null
    }
    if (!fence && line.trim() === '---') {
      blocks.push(current)
      current = []
      continue
    }
    current.push(line)
  }
  blocks.push(current)

  const rawBlocks = blocks.map(block => block.join('\n').trim()).filter(Boolean)
  const slides: ParsedDeckSlide[] = []
  let pendingFrontmatter = ''
  for (let i = 0; i < rawBlocks.length; i++) {
    const block = rawBlocks[i]
    if (i < rawBlocks.length - 1 && looksLikeFrontmatterLines(block)) {
      pendingFrontmatter = block
      continue
    }
    const raw = pendingFrontmatter
      ? `---\n${pendingFrontmatter}\n---\n\n${block}`
      : block
    pendingFrontmatter = ''
    const { data, rest } = parseSimpleFrontmatter(raw)
    const { body, notes } = stripNotes(rest)
    slides.push({
      index: slides.length + 1,
      raw,
      frontmatter: data,
      heading: firstHeading(body),
      body,
      notes,
    })
  }
  return { headmatter, slides }
}

export function getSlidesPath(root = process.cwd()): string {
  const fallback = resolveCourseKey() === 'set-theory' ? 'slides/set-theory.md' : 'slides/slides.md'
  return path.resolve(root, process.env.SLIDES_FILE || fallback)
}

export function readDeck(root = process.cwd()): { headmatter: Record<string, string>; slides: ParsedDeckSlide[] } {
  const file = getSlidesPath(root)
  if (!existsSync(file))
    throw new Error(`Slidev deck not found at ${file}`)
  return parseDeck(readFileSync(file, 'utf8'))
}

export class CourseRepository {
  constructor(private readonly root = process.cwd()) {}

  getOutline(): CourseOutlineItem[] {
    return SLIDES_META.map(meta => ({
      index: meta.index,
      title: meta.title,
      section: meta.section,
      chapter: meta.chapter,
      summary: meta.summary,
      keyPoints: [...meta.keyPoints],
      durationMinutes: meta.durationMinutes,
      hasPoll: POLLS.some(p => p.slide === meta.index),
    }))
  }

  getInfo(): CourseInfo {
    return {
      ...COURSE_META,
      totalSlides: SLIDES_META.length,
      slides: this.getOutline(),
    }
  }

  getSlides(): SlideDetail[] {
    const parsed = readDeck(this.root).slides
    return SLIDES_META.map((meta) => {
      const source = parsed[meta.index - 1]
      const poll = POLLS.find(p => p.slide === meta.index)
      return {
        index: meta.index,
        title: meta.title,
        section: meta.section,
        chapter: meta.chapter,
        summary: meta.summary,
        keyPoints: [...meta.keyPoints],
        durationMinutes: meta.durationMinutes,
        hasPoll: Boolean(poll),
        pollId: poll?.id,
        body: source?.body ?? '',
        notes: source?.notes ?? source?.body ?? '',
      }
    })
  }

  getSlide(page: number): SlideDetail | undefined {
    return this.getSlides().find(s => s.index === page)
  }

  getDeckStats(): { parsed: number; expected: number; mismatches: number[] } {
    const parsed = readDeck(this.root).slides
    const mismatches: number[] = []
    for (const meta of SLIDES_META) {
      const heading = parsed[meta.index - 1]?.heading
      if (!heading || !meta.title.includes(heading.slice(0, 4)))
        mismatches.push(meta.index)
    }
    return { parsed: parsed.length, expected: SLIDES_META.length, mismatches }
  }
}
