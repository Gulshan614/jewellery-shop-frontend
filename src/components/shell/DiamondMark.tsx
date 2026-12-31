import { motion, useReducedMotion } from 'framer-motion'

const LINES = ['M2 15 14 2h32l12 13-28 33z', 'M2 15h56', 'M14 2l5 13L30 2l11 13 5-13', 'M19 15l11 33 11-33']
/** Each facet and how much light it catches, from 0 in shadow to 5 at its brightest. */
const FACETS: [shape: string, light: number][] = [
  ['M2.44 14.8L13.89 2.39L18.67 14.8Z', 2],
  ['M14.31 2.19L29.59 2.19L19.09 14.61Z', 5],
  ['M30 2.39L40.51 14.8L19.5 14.8Z', 4],
  ['M30.41 2.19L45.69 2.19L40.91 14.61Z', 3],
  ['M46.1 2.39L57.56 14.8L41.33 14.8Z', 1],
  ['M2.67 15.49L18.91 15.49L29.41 47.01Z', 3],
  ['M19.33 15.49L29.84 15.49L29.84 47.01Z', 5],
  ['M30.16 15.49L40.67 15.49L30.16 47.01Z', 2],
  ['M41.09 15.49L57.33 15.49L30.59 47.01Z', 0],
]
const SPARK = 'M57-4C57.5 1.2 57.8 1.5 63 2.5 57.8 3.5 57.5 3.8 57 9 56.5 3.8 56.2 3.5 51 2.5 56.2 1.5 56.5 1.2 57-4Z'
const EASE = [0.22, 0.8, 0.24, 1] as const

/**
 * The AURÉLLE diamond, cut from solid gold. When it mounts it draws its own outline, the gold fills in
 * facet by facet, and a spark catches the corner. Its shades (`--gem-0` to `--gem-5`) follow the theme.
 */
export function DiamondMark({ className = '', duration = 0.7 }: { className?: string; duration?: number }) {
  const calm = useReducedMotion()
  return (
    <svg viewBox="0 -6 64 56" className={className} aria-hidden="true">
      {FACETS.map(([d, light], i) => (
        <motion.path
          key={d}
          d={d}
          fill={`var(--gem-${light})`}
          initial={calm ? false : { opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: duration * 0.6, delay: duration * (0.8 + i * 0.1), ease: EASE }}
        />
      ))}
      {!calm &&
        LINES.map((d, i) => (
          <motion.path
            key={d}
            d={d}
            fill="none"
            stroke="var(--gem-4)"
            strokeWidth="1.8"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 1 }}
            animate={{ pathLength: 1, opacity: 0 }}
            transition={{ pathLength: { duration, delay: i * duration * 0.25, ease: 'easeInOut' }, opacity: { duration: duration * 0.6, delay: duration * 1.65 } }}
          />
        ))}
      <motion.path fill="var(--gem-spark)" d={SPARK} initial={calm ? false : { scale: 0, rotate: -70 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 12, delay: duration * 2 }} />
    </svg>
  )
}
