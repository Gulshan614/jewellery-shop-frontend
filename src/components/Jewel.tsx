import type { ReactNode } from 'react'

/**
 * Original gold line-art for jewellery categories. The backend stores no product
 * photos, so these stand in for imagery: the product category picks the drawing.
 */

export type JewelKind =
  | 'ring'
  | 'necklace'
  | 'chain'
  | 'bangle'
  | 'earrings'
  | 'pendant'
  | 'anklet'
  | 'coin'
  | 'gem'

// Earrings first: 'earrings' contains 'ring'.
const MATCHERS: [RegExp, JewelKind][] = [
  [/ear|jhumk|stud|bali/i, 'earrings'],
  [/ring|band|solitaire/i, 'ring'],
  [/necklace|haar|mangal|choker|set/i, 'necklace'],
  [/chain/i, 'chain'],
  [/bangle|kada|bracelet|kangan/i, 'bangle'],
  [/pendant|locket/i, 'pendant'],
  [/anklet|payal/i, 'anklet'],
  [/coin|bar|biscuit/i, 'coin'],
]

function jewelFor(category: string | null | undefined): JewelKind {
  if (!category) return 'gem'
  for (const [re, kind] of MATCHERS) if (re.test(category)) return kind
  return 'gem'
}

const PATHS: Record<JewelKind, ReactNode> = {
  ring: (
    <>
      <ellipse cx="32" cy="40" rx="15" ry="15" />
      <ellipse cx="32" cy="40" rx="11" ry="11" opacity=".5" />
      <path d="M26 24l6-9 6 9-6 4z" />
      <path d="M26 24h12M29 19.5l3 8.5 3-8.5" opacity=".6" />
    </>
  ),
  necklace: (
    <>
      <path d="M12 14c2 18 10 28 20 28s18-10 20-28" />
      <path d="M16 15c2 14 8 22 16 22s14-8 16-22" opacity=".45" />
      {[18, 23, 28, 36, 41, 46].map((x, i) => (
        <circle key={x} cx={x} cy={[27, 33, 36.5, 36.5, 33, 27][i]} r="1.6" />
      ))}
      <path d="M32 42l-4 5 4 7 4-7z" />
    </>
  ),
  chain: (
    <>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={10 + i * 11} y={i % 2 ? 27 : 24} width="14" height={i % 2 ? 10 : 16} rx={i % 2 ? 5 : 7} />
      ))}
    </>
  ),
  bangle: (
    <>
      <ellipse cx="32" cy="34" rx="20" ry="12" />
      <ellipse cx="32" cy="30" rx="20" ry="12" />
      <path d="M12 30v4M52 30v4" />
      {[20, 26, 32, 38, 44].map((x) => (
        <circle key={x} cx={x} cy={x === 32 ? 42 : x === 26 || x === 38 ? 41 : 39} r="1.2" opacity=".7" />
      ))}
    </>
  ),
  earrings: (
    <>
      {[20, 44].map((x) => (
        <g key={x}>
          <circle cx={x} cy="13" r="3" />
          <path d={`M${x} 16v4`} />
          <path d={`M${x - 9} 34a9 9 0 0 1 18 0z`} />
          <path d={`M${x - 9} 34h18`} />
          {[-6, -2, 2, 6].map((d) => (
            <path key={d} d={`M${x + d} 34v5`} opacity=".7" />
          ))}
          <path d={`M${x} 20l-3 5h6z`} opacity=".6" />
        </g>
      ))}
    </>
  ),
  pendant: (
    <>
      <path d="M14 10c3 10 9 16 18 16s15-6 18-16" opacity=".55" />
      <circle cx="32" cy="27" r="2" />
      <path d="M32 29c-8 4-11 11-8 18s8 9 8 9 5-2 8-9-0-14-8-18z" />
      <path d="M32 35l-3 6 3 6 3-6z" opacity=".6" />
    </>
  ),
  anklet: (
    <>
      <path d="M10 26c6 8 14 12 22 12s16-4 22-12" />
      {[14, 20, 26, 32, 38, 44, 50].map((x, i) => (
        <g key={x}>
          <path d={`M${x} ${[30, 34, 37, 38, 37, 34, 30][i]}v4`} opacity=".6" />
          <circle cx={x} cy={[35.5, 39.5, 42.5, 43.5, 42.5, 39.5, 35.5][i]} r="1.6" />
        </g>
      ))}
    </>
  ),
  coin: (
    <>
      <circle cx="32" cy="32" r="18" />
      <circle cx="32" cy="32" r="14" opacity=".5" />
      <path d="M32 22l2.6 6.2 6.6.4-5.1 4.2 1.7 6.5-5.8-3.6-5.8 3.6 1.7-6.5-5.1-4.2 6.6-.4z" />
    </>
  ),
  gem: (
    <>
      <path d="M18 24l7-9h14l7 9-14 26z" />
      <path d="M18 24h28M25 15l7 9 7-9M32 24v26" opacity=".6" />
    </>
  ),
}

export function Jewel({
  kind,
  className = 'h-10 w-10',
  strokeWidth = 1.6,
}: {
  kind: JewelKind
  className?: string
  strokeWidth?: number
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[kind]}
    </svg>
  )
}

/** Round "shop by category" style tile used for product categories. */
export function JewelBadge({ category, size = 'md' }: { category: string | null | undefined; size?: 'xs' | 'sm' | 'md' | 'lg' }) {
  const dims = size === 'xs' ? 'h-7 w-7' : size === 'sm' ? 'h-10 w-10' : size === 'lg' ? 'h-24 w-24' : 'h-14 w-14'
  const icon = size === 'xs' ? 'h-5 w-5' : size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-16 w-16' : 'h-10 w-10'
  return (
    <span
      className={`inline-flex ${dims} shrink-0 items-center justify-center rounded-full bg-linear-to-br from-gold-wash via-white to-maroon-wash text-gold ring-1 ring-gold/25`}
    >
      <Jewel kind={jewelFor(category)} className={icon} strokeWidth={size === 'lg' ? 1.3 : 1.6} />
    </span>
  )
}

/** Thin gold rule with a small diamond, used as a section ornament. */
export function Ornament({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 text-gold ${className}`} aria-hidden="true">
      <span className="h-px flex-1 bg-linear-to-r from-transparent via-gold/50 to-gold/70" />
      <svg viewBox="0 0 24 12" className="h-3 w-6" fill="currentColor">
        <path d="M12 0l4 6-4 6-4-6z" />
        <circle cx="3" cy="6" r="1.2" />
        <circle cx="21" cy="6" r="1.2" />
      </svg>
      <span className="h-px flex-1 bg-linear-to-l from-transparent via-gold/50 to-gold/70" />
    </div>
  )
}

/** The shop's own mark: a cut diamond in gold. */
export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="brand-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3dc94" />
          <stop offset=".5" stopColor="#d4af37" />
          <stop offset="1" stopColor="#a87c22" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="19" fill="none" stroke="url(#brand-gold)" strokeWidth="1" opacity=".7" />
      <path d="M11 16l5-6h8l5 6-9 15z" fill="none" stroke="url(#brand-gold)" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M11 16h18M16 10l4 6 4-6M20 16v15" fill="none" stroke="url(#brand-gold)" strokeWidth="1" />
    </svg>
  )
}
