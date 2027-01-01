import {
  ANNOTATION_COLORS,
  type Annotation,
  type AnnotationColor,
  type NormalizedPoint,
  type NormalizedRect,
} from '../../../shared/types'

const W = 1000
const H = 562.5

export interface AnnotationDraft {
  kind: 'highlight' | 'pen'
  color: AnnotationColor
  rect?: NormalizedRect
  points?: NormalizedPoint[]
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function toPoints(points: NormalizedPoint[]): string {
  return points.map(p => `${(p.x * W).toFixed(1)},${(p.y * H).toFixed(1)}`).join(' ')
}

function Label({ x, y, text, color, size = 19 }: { x: number; y: number; text: string; color: string; size?: number }) {
  const width = clamp(Array.from(text).length * (size + 2) + 32, 70, 620)
  const left = clamp(x, 8, W - width - 8)
  const top = clamp(y, 8, H - size * 2 - 12)
  return (
    <g>
      <rect x={left} y={top} width={width} height={size * 2 - 2} rx="10" fill={color} />
      <text x={left + 16} y={top + size * 1.35} fill="#fffaf0" fontSize={size} fontWeight="650" className="annotation-label-text">
        {text}
      </text>
    </g>
  )
}

function HighlightShape({ rect, color, dashed = false, label }: { rect: NormalizedRect; color: AnnotationColor; dashed?: boolean; label?: string }) {
  const x = rect.x * W
  const y = rect.y * H
  const width = rect.w * W
  const height = rect.h * H
  const hex = ANNOTATION_COLORS[color]
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx="16" fill={hex} fillOpacity={dashed ? 0.13 : 0.17} stroke={hex} strokeWidth={4} strokeDasharray={dashed ? '12 10' : undefined} />
      <rect x={x} y={y} width={width} height={height} rx="16" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="1.5" />
      {label && <Label x={x + 6} y={y - 44 < 8 ? y + height + 10 : y - 44} text={label} color={hex} />}
    </g>
  )
}

export function AnnotationLayer({ annotations, page, draft = null }: { annotations: Annotation[]; page: number; draft?: AnnotationDraft | null }) {
  const visible = annotations.filter(annotation => annotation.page === page)
  return (
    <svg className="annotation-layer" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {visible.map((annotation) => {
        const hex = ANNOTATION_COLORS[annotation.color]
        if (annotation.kind === 'highlight')
          return <HighlightShape key={annotation.id} rect={annotation.rect} color={annotation.color} label={annotation.label} />
        if (annotation.kind === 'pen') {
          const points = toPoints(annotation.points)
          return (
            <g key={annotation.id}>
              <polyline points={points} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={points} fill="none" stroke={hex} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          )
        }
        return (
          <Label
            key={annotation.id}
            x={annotation.x * W}
            y={annotation.y * H - 24}
            text={annotation.text}
            color={hex}
            size={20}
          />
        )
      })}
      {draft?.kind === 'highlight' && draft.rect && (
        <HighlightShape rect={draft.rect} color={draft.color} dashed />
      )}
      {draft?.kind === 'pen' && draft.points && draft.points.length > 1 && (
        <g>
          <polyline points={toPoints(draft.points)} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={toPoints(draft.points)} fill="none" stroke={ANNOTATION_COLORS[draft.color]} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  )
}
