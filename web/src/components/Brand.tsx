import { Link } from 'react-router-dom'

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="#12251e" />
      <rect x="1" y="1" width="62" height="62" rx="17" fill="none" stroke="rgba(255,250,240,.14)" strokeWidth="2" />
      <path d="M14 40.5c8.5-1.3 14-5 18-12 3.7 7 9.3 10.7 18 12" fill="none" stroke="#ffb224" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M20 46.5c7.6-.5 13.3-2.8 19-7.5" fill="none" stroke="#f4efe5" strokeWidth="4" strokeLinecap="round" opacity=".86" />
      <circle cx="45.5" cy="19.5" r="6.2" fill="#ff6b4a" />
    </svg>
  )
}

export function Brand({ tone = 'ink', showText = true }: { tone?: 'ink' | 'paper'; showText?: boolean }) {
  return (
    <Link to="/" className={`brand brand--${tone}`} aria-label="LumenClass 首页">
      <BrandMark size={36} />
      {showText && (
        <span className="brand-text">
          <span className="brand-name">LumenClass</span>
          <span className="brand-cn">流明课堂</span>
        </span>
      )}
    </Link>
  )
}
