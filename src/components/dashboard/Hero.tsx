import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import gsap from 'gsap'
import { ArrowDown, ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { paymentsApi } from '../../api/sales'
import { useAuth } from '../../auth/AuthContext'
import { moneyWhole } from '../../utils/format'
import { change, useSalesPulse } from '../../utils/insights'
import { Counter, MagneticLink } from './bits'

const SECONDS = 8

/**
 * How each photo is framed. Its width is `want` of the banner, kept between `narrow` and `wide`
 * times the banner's height, so the face and the jewellery stay in frame on any screen shape.
 * `focus` is the part the crop keeps, and `from` the edge the slow zoom grows from.
 *
 * The banner carries on each photo's own backdrop: `wall` is its colour where the photo begins
 * (measured from the file) and `shade` the same wall in shadow, dark enough for white and gold text.
 */
const SLIDES = [
  {
    name: 'Sapphire Evening',
    src: '/images/hero/sapphire.webp',
    alt: 'Woman with long dark hair wearing a gold collar necklace set with dark blue stones',
    want: '56%',
    narrow: 1.14,
    wide: 1.3,
    focus: '50% 0%',
    from: 'origin-top',
    wall: '#101213',
    shade: '#07090b',
  },
  {
    name: 'Emerald Royalty',
    src: '/images/hero/emerald.webp',
    alt: 'Woman wearing an emerald and diamond necklace with matching earrings and ring',
    want: '46%',
    narrow: 0.82,
    wide: 0.93,
    focus: '50% 100%',
    from: 'origin-bottom',
    wall: '#b2917a',
    shade: '#5c4130',
  },
  {
    name: 'Golden Heritage',
    src: '/images/hero/heritage.webp',
    alt: 'Woman in a gold silk saree wearing traditional temple jewellery',
    want: '48%',
    narrow: 0.86,
    wide: 1.02,
    focus: '50% 1%',
    from: 'origin-top',
    wall: '#4f0d0f',
    shade: '#210405',
  },
  {
    name: 'Rose Gold Romance',
    src: '/images/hero/slate.webp',
    alt: 'Woman with long black hair wearing a rose gold and diamond necklace, ring, bracelet and earrings',
    want: '44%',
    narrow: 0.86,
    wide: 0.92,
    focus: '50% 16%',
    from: 'origin-top',
    wall: '#26323c',
    shade: '#0f171e',
  },
] as const

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const rise = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.22, 0.8, 0.24, 1] as const } } }

/**
 * Cinematic banner: today's revenue on the left, rotating photography on the right.
 * One GSAP tween per slide is both the timer and the slow zoom, so pausing (button, hover,
 * keyboard focus or a hidden tab) holds both.
 */
export function Hero() {
  const { isAdmin } = useAuth()
  const { pulse, error } = useSalesPulse()
  const pending = useQuery({ queryKey: ['payments', 'pending'], queryFn: paymentsApi.pending, enabled: !isAdmin })
  const root = useRef<HTMLElement>(null)
  const layers = useRef<(HTMLDivElement | null)[]>([])
  const sweep = useRef<HTMLDivElement>(null)
  const clock = useRef<gsap.core.Tween | null>(null)
  const [at, setAt] = useState(0)
  const [paused, setPaused] = useState(still)
  const held = useRef(false)
  const pausedRef = useRef(paused)

  const go = useCallback((step: number) => setAt((i) => (i + step + SLIDES.length) % SLIDES.length), [])

  useEffect(() => {
    const layer = layers.current[at]
    if (!layer) return
    const others = layers.current.filter((l) => l && l !== layer)
    const height = (l: HTMLDivElement | null) => Number(gsap.getProperty(l, 'zIndex')) || 0
    const hidden = Number(gsap.getProperty(layer, 'opacity')) === 0
    if (hidden) gsap.set(layer, { zIndex: Math.max(...others.map(height)) + 1 })
    if (still()) {
      gsap.set(others, { autoAlpha: 0 })
      gsap.set(layer, { autoAlpha: 1 })
      return
    }
    const img = layer.querySelector('img')
    const ctx = gsap.context(() => {
      // The new slide fades in over the last one, which stays solid underneath so nothing dims between.
      const fade = { duration: 1, ease: 'power2.inOut' }
      gsap.to(layer, { autoAlpha: 1, ...fade, onComplete: () => gsap.set(others, { autoAlpha: 0 }) })
      const above = others.filter((l) => height(l) > height(layer))
      if (above.length) gsap.to(above, { autoAlpha: 0, ...fade })
      gsap.fromTo(sweep.current, { xPercent: -130, autoAlpha: 1 }, { xPercent: 330, duration: 1.9, delay: 0.5, ease: 'power1.inOut' })
      clock.current = gsap.fromTo(img, { scale: 1 }, { scale: 1.045, duration: SECONDS, ease: 'none', onComplete: () => go(1) })
      if (held.current || pausedRef.current) clock.current.pause()
    }, root)
    // Leave the current layer visible for the next crossfade: stop the tweens, keep their values.
    return () => {
      clock.current?.kill()
      ctx.kill()
    }
  }, [at, go])

  const sync = useCallback(() => {
    if (held.current || pausedRef.current || document.hidden) clock.current?.pause()
    else clock.current?.play()
  }, [])
  useEffect(() => {
    pausedRef.current = paused
    sync()
  }, [paused, sync])
  useEffect(() => {
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [sync])

  const hold = (on: boolean) => {
    held.current = on
    sync()
  }
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || still()) return
    const r = e.currentTarget.getBoundingClientRect()
    gsap.to(layers.current[at], { x: ((e.clientX - r.left) / r.width - 0.5) * -10, duration: 0.8, ease: 'power2.out' })
  }

  const diff = pulse ? change(pulse.today, pulse.yesterday) : null
  const waiting = pending.data ?? []
  const arrow =
    'pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white ring-1 ring-white/25 backdrop-blur-sm transition-colors duration-200 hover:bg-black/60'

  return (
    <section
      ref={root}
      aria-roledescription="carousel"
      aria-label={isAdmin ? "Today's revenue" : 'Payments to confirm'}
      onPointerEnter={() => hold(true)}
      onPointerLeave={() => hold(false)}
      onFocus={() => hold(true)}
      onBlur={() => hold(false)}
      onPointerMove={onMove}
      className="group/hero relative isolate overflow-hidden rounded-[20px] bg-[#07090b] text-white shadow-lift sm:h-(--hero-h)"
      style={{ '--hero-h': 'clamp(20.5rem, min(69dvh, calc(100dvh - var(--head-room, 15.25rem)), 64vw), 50rem)' } as CSSProperties}
    >
      <div className="absolute inset-0 isolate -z-10">
        {SLIDES.map((s, i) => (
          <div
            key={s.name}
            ref={(el) => {
              layers.current[i] = el
            }}
            aria-hidden={i !== at}
            className={`absolute -inset-x-1.5 inset-y-0 aur-wall ${i === 0 ? '' : 'invisible opacity-0'}`}
            style={{ '--wall': s.wall, '--shade': s.shade, '--photo-w': `min(64%, clamp(calc(var(--hero-h) * ${s.narrow}), ${s.want}, calc(var(--hero-h) * ${s.wide})))` } as CSSProperties}
          >
            <div
              className="absolute inset-x-0 top-0 h-80 overflow-hidden mask-[linear-gradient(to_top,transparent_9%,black_42%)] sm:inset-y-0 sm:right-0 sm:left-auto sm:h-auto sm:w-(--photo-w) sm:mask-[linear-gradient(to_right,transparent,black_24%)]"
            >
              <img
                src={s.src}
                alt={s.alt}
                className={`h-full w-full object-cover ${s.from}`}
                style={{ objectPosition: s.focus }}
                loading={i === 0 ? 'eager' : 'lazy'}
                fetchPriority={i === 0 ? 'high' : 'low'}
                decoding="async"
              />
            </div>
            <div className="aur-wall-shade absolute inset-0" />
          </div>
        ))}
      </div>
      <div ref={sweep} aria-hidden="true" className="pointer-events-none invisible absolute inset-y-0 left-0 -z-10 w-1/4 -skew-x-12 bg-linear-to-r from-transparent via-[#f8e6b5]/12 to-transparent" />

      <motion.div
        initial="hidden"
        animate="show"
        variants={{ show: { transition: { staggerChildren: 0.11, delayChildren: 0.15 } } }}
        className="flex h-full flex-col justify-center px-6 pt-72 pb-7 sm:px-10 sm:py-5 lg:px-[4.8%]"
      >
        <motion.h1 variants={rise} className="font-sans text-[clamp(0.9rem,1.42vw,1.5rem)] font-normal tracking-[0.245em] text-[#f2c65c] uppercase">
          {isAdmin ? 'Today’s revenue' : 'Payments to confirm'}
        </motion.h1>
        <motion.p variants={rise} className="mt-[0.1em] font-display text-[clamp(3rem,min(7.5vw,16.5dvh),8.4rem)] leading-[1.14] font-semibold tracking-[-0.015em]">
          {!isAdmin ? <Counter value={waiting.reduce((s, p) => s + p.amount, 0)} format={moneyWhole} /> : pulse ? <Counter value={pulse.today} format={moneyWhole} /> : '—'}
        </motion.p>
        <motion.p variants={rise} className="mt-0.5 flex items-center gap-2 text-[clamp(1rem,1.85vw,1.9rem)] font-light text-white/90">
          {!isAdmin ? (
            `${waiting.length} waiting`
          ) : error ? (
            'Sales could not be loaded'
          ) : !pulse ? (
            'Loading sales…'
          ) : diff === null ? (
            'No sales yesterday to compare'
          ) : (
            <>
              {diff < 0 ? <ArrowDown className="h-[1em] w-[1em]" strokeWidth={1.6} aria-label="Down" /> : <ArrowUp className="h-[1em] w-[1em]" strokeWidth={1.6} aria-label="Up" />}
              {Math.abs(diff).toFixed(1)}% vs yesterday
            </>
          )}
        </motion.p>
        <motion.div variants={rise} className="mt-[clamp(0.9rem,2.7dvh,1.9rem)]">
          <MagneticLink to={isAdmin ? '/reports' : '/payments'} className="btn-gold gap-3 px-[1.55em] py-[0.62em] text-[clamp(1.05rem,1.68vw,1.75rem)] font-medium">
            {isAdmin ? 'View analytics' : 'Review payments'} <ArrowUpRight className="h-[1.15em] w-[1.15em]" strokeWidth={1.7} aria-hidden="true" />
          </MagneticLink>
        </motion.div>
        <motion.div variants={rise} className="mt-[clamp(0.5rem,1.6dvh,1rem)] -ml-1.5 flex items-center">
          {SLIDES.map((s, i) => (
            <button key={s.name} type="button" onClick={() => setAt(i)} aria-label={`Show ${s.name}`} aria-current={i === at} className="p-[0.45rem]">
              <span className={`block h-3 w-3 rounded-full ring-[1.5px] ring-[#f2c65c] transition-colors duration-200 ring-inset ${i === at ? 'bg-[#f8dc92]' : 'hover:bg-[#f8dc92]/40'}`} />
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play slides' : 'Pause slides'}
            title={paused ? 'Play slides' : 'Pause slides'}
            className="ml-1 rounded-full p-2 text-[#f2c65c] transition-colors duration-200 hover:bg-white/10"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
          <span className="sr-only" aria-live="polite">
            {paused ? SLIDES[at].name : ''}
          </span>
        </motion.div>
      </motion.div>

      <div className="pointer-events-none absolute right-5 bottom-5 hidden gap-2 opacity-0 transition-opacity duration-200 group-focus-within/hero:opacity-100 group-hover/hero:opacity-100 sm:flex">
        <button type="button" className={arrow} onClick={() => go(-1)} aria-label="Previous slide">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button type="button" className={arrow} onClick={() => go(1)} aria-label="Next slide">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  )
}
