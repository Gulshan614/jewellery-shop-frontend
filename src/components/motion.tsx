import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

// Small motion layer: CSS does the animating, these components only flip CSS variables and
// data attributes, so a pointer move never re-renders React. Styles live in index.css
// (.tilt, .tilt-sheen, .tilt-pop, .reveal).

const REDUCED = '(prefers-reduced-motion: reduce)'
const FINE_POINTER = '(hover: hover) and (pointer: fine)'

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.(REDUCED).matches === true
}

type Tag = 'div' | 'li' | 'section' | 'article'

/**
 * A card that leans towards the pointer in 3D, lifts a little and catches a soft gold light
 * where the pointer is. Off for touch and for reduced motion. Children marked `tilt-pop`
 * (and every element between them and the Tilt marked `tilt-3d`) float above the surface.
 *
 * Note: `overflow: hidden`, `opacity < 1` or `filter` on the Tilt element itself flatten 3D,
 * so keep those on inner elements.
 */
export function Tilt({
  children,
  className = '',
  style,
  as: Component = 'div',
  max = 8,
  scale = 1.02,
  sheen = true,
  disabled = false,
}: {
  children: ReactNode
  className?: string
  style?: CSSProperties
  as?: Tag
  /** Largest lean in degrees. */
  max?: number
  /** Scale while the pointer is over it. */
  scale?: number
  /** Show the gold light that follows the pointer. */
  sheen?: boolean
  disabled?: boolean
}) {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || disabled) return
    if (prefersReducedMotion() || !window.matchMedia?.(FINE_POINTER).matches) return

    let frame = 0
    let x = 0.5
    let y = 0.5

    const paint = () => {
      frame = 0
      el.style.setProperty('--rx', `${((0.5 - y) * 2 * max).toFixed(2)}deg`)
      el.style.setProperty('--ry', `${((x - 0.5) * 2 * max).toFixed(2)}deg`)
      el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
      el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return
      x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
      y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
      if (!frame) frame = requestAnimationFrame(paint)
    }
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      el.style.setProperty('--ts', String(scale))
      el.dataset.tilting = ''
    }
    const onLeave = () => {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
      delete el.dataset.tilting
      el.style.setProperty('--rx', '0deg')
      el.style.setProperty('--ry', '0deg')
      el.style.setProperty('--ts', '1')
    }

    el.addEventListener('pointerenter', onEnter)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      el.removeEventListener('pointerenter', onEnter)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      onLeave()
    }
  }, [disabled, max, scale])

  return (
    <Component
      ref={ref as never}
      className={`tilt ${className}`}
      style={style}
    >
      {children}
      {sheen && !disabled && <span className="tilt-sheen" aria-hidden="true" />}
    </Component>
  )
}

/**
 * Fades and rises its content once, the first time it scrolls into view.
 * Stagger a list by passing `delay={index * 60}`. Instant with reduced motion.
 */
export function Reveal({
  children,
  delay = 0,
  className = '',
  style,
  as: Component = 'div',
}: {
  children: ReactNode
  /** Milliseconds to wait after it enters the viewport (keep it under ~400). */
  delay?: number
  className?: string
  style?: CSSProperties
  as?: Tag
}) {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      el.dataset.revealed = ''
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.dataset.revealed = ''
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.05 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <Component
      ref={ref as never}
      className={`reveal ${className}`}
      style={delay ? { ...style, '--reveal-delay': `${delay}ms` } as CSSProperties : style}
    >
      {children}
    </Component>
  )
}
