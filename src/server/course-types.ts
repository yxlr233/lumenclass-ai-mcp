import type { NormalizedRect, PollDefinition, SlideDetail } from '../../shared/types'

export interface FocusArea extends NormalizedRect {
  label: string
}

export interface SlideTeachingMeta extends Omit<SlideDetail, 'body' | 'notes' | 'pollId'> {
  focus: FocusArea
  /** A short, classroom-ready explanation used by the offline teaching assistant. */
  demo: string
  /** Extra topical keywords used by the offline Q&A matcher. */
  keywords?: string[]
}

export interface CourseMeta {
  id: string
  title: string
  subtitle: string
  description: string
  eyebrow: string
  level: string
  audience: string
  totalSlides: number
  totalMinutes: number
  /** Course-specific closing summary for the offline teaching assistant. */
  demoSummary?: string
}

export interface CourseCatalogEntry {
  meta: CourseMeta
  slides: SlideTeachingMeta[]
  polls: PollDefinition[]
  getPollForSlide: (slide: number) => PollDefinition | undefined
}
