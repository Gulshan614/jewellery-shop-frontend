import { ArrowUpRight, Maximize2, Minimize2, Minus, Plus, RotateCcw } from 'lucide-react'
import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import type { Product } from '../../types/api'
import { moneyWhole } from '../../utils/format'
import { useActiveProducts, useCurrentRates } from '../../utils/hooks'
import { PRODUCT_PHOTOS } from '../../utils/photos'
import { estimate } from '../../utils/pricing'
import { PieceModal } from '../PieceModal'
import { CARATS, METALS, STONES, type MetalId, type StoneId } from './ring/options'
import type { RingHandle } from './Ring3D'

const RingScene = lazy(() => import('./Ring3D'))

function hasWebGL() {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

/** Shows the photograph if the 3D view fails for any reason. */
class Fallback extends Component<{ children: ReactNode; photo: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.photo : this.props.children
  }
}

/**
 * A solitaire to turn, light and configure with a customer. The 3D code downloads only once this
 * card is on screen, and rests when it is not.
 */
export function RingShowcase({ className = '' }: { className?: string }) {
  const box = useRef<HTMLElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const ring = useRef<RingHandle | null>(null)
  const [webgl] = useState(hasWebGL)
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [near, setNear] = useState(false)
  const [visible, setVisible] = useState(false)
  const [ready, setReady] = useState(false)
  const [full, setFull] = useState(false)
  const [inset, setInset] = useState({ top: 76, bottom: 132 })
  const [metal, setMetal] = useState<MetalId>('gold')
  const [stone, setStone] = useState<StoneId>('diamond')
  const [carat, setCarat] = useState(2)
  const [view, setView] = useState<Product | null>(null)

  const products = useActiveProducts()
  const { byPurity } = useCurrentRates()
  const piece = useMemo(() => products.data?.find((p) => /solitaire/i.test(p.name) && /ring/i.test(`${p.name} ${p.category}`)), [products.data])

  useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      setVisible(e.isIntersecting)
      if (e.isIntersecting) setNear(true)
    })
    io.observe(el)
    // The choices wrap onto more rows in a narrow card; the ring moves up to stay clear of them.
    const ro = new ResizeObserver(() => {
      const bottom = (panel.current?.offsetHeight ?? 0) + 8
      setInset((i) => (Math.abs(i.bottom - bottom) < 2 ? i : { ...i, bottom }))
    })
    if (panel.current) ro.observe(panel.current)
    const onFull = () => setFull(document.fullscreenElement === el)
    document.addEventListener('fullscreenchange', onFull)
    return () => {
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('fullscreenchange', onFull)
    }
  }, [])

  const onReady = useCallback((handle: RingHandle) => {
    ring.current = handle
    setReady(true)
  }, [])
  const toggleFull = () => {
    const done = full ? document.exitFullscreen() : box.current?.requestFullscreen()
    done?.catch(() => toast.error('This browser did not allow full screen'))
  }
  const onKey = (e: KeyboardEvent) => {
    const act: Record<string, () => void> = {
      ArrowLeft: () => ring.current?.turn(-0.3),
      ArrowRight: () => ring.current?.turn(0.3),
      '+': () => ring.current?.zoom(1.2),
      '=': () => ring.current?.zoom(1.2),
      '-': () => ring.current?.zoom(1 / 1.2),
      Home: () => ring.current?.reset(),
    }
    if (!act[e.key]) return
    e.preventDefault()
    act[e.key]()
  }

  const photo = <img src={PRODUCT_PHOTOS.solitaire} alt="Yellow gold solitaire diamond ring" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
  const round = 'flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/10 transition-colors duration-200 hover:bg-white/20'

  return (
    <section ref={box} aria-label="The Aurélle solitaire in 3D" className={`aur-velvet flex min-h-[34rem] flex-col overflow-hidden rounded-[1.4rem] text-white shadow-card ${full ? 'rounded-none' : ''} ${className}`}>
      <div className="pointer-events-none relative z-10 flex items-start justify-between gap-3 p-5 sm:p-6">
        <div>
          <h2 className="text-[1.15rem] leading-tight text-gold-light">The Aurélle solitaire</h2>
          <p className="mt-0.5 text-xs text-white/80" aria-live="polite">
            {webgl ? `${carat} ct ${STONES[stone].text.toLowerCase()}, ${METALS[metal].text.toLowerCase()}` : 'Photograph'}
          </p>
        </div>
        {webgl && (
          <div className="pointer-events-auto flex gap-1.5">
            <button type="button" className={round} onClick={() => ring.current?.zoom(1 / 1.25)} aria-label="Zoom out" title="Zoom out">
              <Minus className="h-4 w-4" />
            </button>
            <button type="button" className={round} onClick={() => ring.current?.zoom(1.25)} aria-label="Zoom in" title="Zoom in">
              <Plus className="h-4 w-4" />
            </button>
            <button type="button" className={`${round} max-sm:hidden`} onClick={() => ring.current?.reset()} aria-label="Reset the view" title="Reset the view">
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            {document.fullscreenEnabled && (
              <button type="button" className={round} onClick={toggleFull} aria-label={full ? 'Leave full screen' : 'Full screen'} title={full ? 'Leave full screen' : 'Full screen'}>
                {full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            )}
          </div>
        )}
      </div>

      {!webgl ? (
        <div className="absolute inset-0 -z-10">{photo}</div>
      ) : (
        <div
          role="group"
          tabIndex={0}
          aria-label="Ring in 3D. Drag it, or use the left and right arrow keys, to turn it."
          onKeyDown={onKey}
          className={`absolute inset-0 cursor-grab rounded-[inherit] transition-opacity duration-700 -outline-offset-4 active:cursor-grabbing ${ready ? '' : 'opacity-0'}`}
        >
          {near && (
            <Fallback photo={photo}>
              <Suspense fallback={null}>
                <RingScene metal={metal} stone={stone} carat={carat} spin={visible && !still} still={still} inset={inset} onReady={onReady} />
              </Suspense>
            </Fallback>
          )}
        </div>
      )}

      {webgl && (
        <div ref={panel} className="relative z-10 mx-auto mt-auto w-full max-w-xl p-3 sm:p-3.5">
          <div className="rounded-2xl bg-black/45 px-4 py-3 ring-1 ring-white/12 backdrop-blur-md">
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
              <Swatches legend="Metal" options={METALS} value={metal} onPick={setMetal} />
              <Swatches legend="Stone" options={STONES} value={stone} onPick={setStone} />
              <label className="min-w-20 flex-1 text-[0.7rem] text-white/80">
                <span className="flex justify-between">
                  Size <span className="font-semibold text-white tabular-nums">{carat} ct</span>
                </span>
                <input type="range" min={CARATS.min} max={CARATS.max} step={CARATS.step} value={carat} onChange={(e) => setCarat(Number(e.target.value))} aria-valuetext={`${carat} carat`} className="mt-3 mb-2 block h-1.5 w-full cursor-pointer accent-gold-bright" />
              </label>
            </div>
            {piece && (
              <button type="button" onClick={() => setView(piece)} className="group mt-3 flex w-full items-center justify-between gap-3 border-t border-white/12 pt-2.5 text-left text-xs">
                <span className="min-w-0 truncate text-white/80">
                  In your collection: <span className="text-white">{piece.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 font-semibold text-gold-light tabular-nums">
                  {moneyWhole(estimate(piece, 1, byPurity))}
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </span>
              </button>
            )}
          </div>
        </div>
      )}
      <PieceModal product={view} onClose={() => setView(null)} />
    </section>
  )
}

function Swatches<Id extends string>({ legend, options, value, onPick }: { legend: string; options: Record<Id, { text: string; swatch: string }>; value: Id; onPick: (id: Id) => void }) {
  return (
    <div role="group" aria-label={legend}>
      <p className="text-[0.7rem] text-white/80">{legend}</p>
      <div className="mt-1.5 -ml-1 flex">
        {(Object.keys(options) as Id[]).map((id) => (
          <button key={id} type="button" aria-pressed={value === id} aria-label={options[id].text} title={options[id].text} onClick={() => onPick(id)} className="group p-1">
            <span
              className={`block h-7 w-7 rounded-full shadow-[inset_0_1px_2px_rgb(255_255_255/0.5),0_2px_5px_rgb(0_0_0/0.35)] outline-2 outline-offset-2 transition-[outline-color,transform] duration-200 group-hover:scale-105 ${value === id ? 'outline-gold-bright' : 'outline-transparent'}`}
              style={{ background: options[id].swatch }}
            />
          </button>
        ))}
      </div>
    </div>
  )
}
