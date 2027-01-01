import * as ai from './course-ai'
import * as setTheory from './course-set'
import type { CourseCatalogEntry, CourseMeta, FocusArea, SlideTeachingMeta } from './course-types'

export type { CourseCatalogEntry, CourseMeta, FocusArea, SlideTeachingMeta } from './course-types'

export const COURSES = {
  'ai-literacy': {
    meta: ai.COURSE_META,
    slides: ai.SLIDES_META,
    polls: ai.POLLS,
    getPollForSlide: ai.getPollForSlide,
  },
  'set-theory': {
    meta: setTheory.COURSE_META,
    slides: setTheory.SLIDES_META,
    polls: setTheory.POLLS,
    getPollForSlide: setTheory.getPollForSlide,
  },
} satisfies Record<string, CourseCatalogEntry>

export type CourseKey = keyof typeof COURSES

export function resolveCourseKey(value = process.env.COURSE_ID): CourseKey {
  const key = (value ?? '').trim().toLowerCase()
  return key === 'set-theory' || key === 'set-theory-01' ? 'set-theory' : 'ai-literacy'
}

const selected = COURSES[resolveCourseKey()]

export const COURSE_ID: CourseKey = resolveCourseKey()
export const COURSE_META: CourseMeta = selected.meta
export const SLIDES_META: SlideTeachingMeta[] = selected.slides
export const POLLS = selected.polls

export function getPollForSlide(slide: number) {
  return POLLS.find(p => p.slide === slide)
}
