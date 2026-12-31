import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useRef, useState } from 'react'
import { MathUtils, NeutralToneMapping, PerspectiveCamera, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Solitaire, type Choice } from './ring/solitaire'

export interface RingHandle {
  /** Above 1 moves closer. */
  zoom: (by: number) => void
  /** Radians, clockwise from above. */
  turn: (by: number) => void
  reset: () => void
}

interface Props extends Choice {
  /** Turn by itself. */
  spin: boolean
  /** No animation at all: show each choice at once. */
  still: boolean
  /** Pixels at the top and bottom covered by text and buttons, so the ring sits between them. */
  inset: { top: number; bottom: number }
  onReady: (handle: RingHandle) => void
}

const FOV = 26
const HEIGHT = 3.2 // of the ring with a large stone
/** The middle of the whole ring, and of its stone: moving closer drifts from one to the other. */
const MIDDLE = 0.36
const JEWEL = 1.66
const UP = new Vector3(0, 1, 0)
/** A three-quarter view, a little from above, where the stone and the band both read. */
const START = new Vector3(-0.56, 0.44, 0.9).normalize()

function Ring({ metal, stone, carat, still }: Choice & { still: boolean }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const invalidate = useThree((s) => s.invalidate)
  const ring = useRef<Solitaire>(null)

  useEffect(() => {
    const made = new Solitaire(gl, { metal: 'gold', stone: 'diamond', carat: 2 })
    scene.add(made)
    ring.current = made
    return () => {
      scene.remove(made)
      made.dispose()
      ring.current = null
    }
  }, [gl, scene])

  useEffect(() => {
    ring.current?.choose({ metal, stone, carat })
    invalidate()
  }, [metal, stone, carat, invalidate])

  useFrame((_, dt) => {
    if (ring.current?.step(still ? Infinity : Math.min(dt, 0.1))) invalidate()
  })
  return null
}

/** Dragging, turning, zooming and framing. */
function Rig({ spin, inset, onReady }: Pick<Props, 'spin' | 'inset' | 'onReady'>) {
  const get = useThree((s) => s.get)
  const size = useThree((s) => s.size)
  const controls = useRef<OrbitControls>(null)
  const held = useRef(false)
  const closeness = useRef(1)
  const { top, bottom } = inset

  useEffect(() => {
    const { camera, gl, invalidate } = get()
    const orbit = new OrbitControls(camera, gl.domElement)
    orbit.target.set(0, MIDDLE, 0)
    orbit.enablePan = false
    orbit.enableZoom = false
    orbit.enableDamping = true
    orbit.dampingFactor = 0.07
    orbit.minPolarAngle = 0.7
    orbit.maxPolarAngle = 1.72
    orbit.autoRotate = true
    orbit.autoRotateSpeed = 0
    // Sideways drags turn the ring; upward swipes still scroll the page on a phone.
    gl.domElement.style.touchAction = 'pan-y'
    let rest = 0
    const grab = () => {
      window.clearTimeout(rest)
      held.current = true
    }
    const release = () => {
      rest = window.setTimeout(() => (held.current = false), 1600)
    }
    const moved = () => invalidate()
    orbit.addEventListener('start', grab)
    orbit.addEventListener('end', release)
    orbit.addEventListener('change', moved)
    controls.current = orbit
    onReady({
      zoom: (by) => {
        closeness.current = MathUtils.clamp(closeness.current * by, 0.8, 3.2)
        invalidate()
      },
      turn: (by) => {
        grab()
        camera.position.sub(orbit.target).applyAxisAngle(UP, by).add(orbit.target)
        release()
        invalidate()
      },
      reset: () => {
        closeness.current = 1
        const away = camera.position.distanceTo(orbit.target)
        camera.position.copy(orbit.target).addScaledVector(START, away)
        invalidate()
      },
    })
    return () => {
      window.clearTimeout(rest)
      orbit.dispose()
    }
  }, [get, onReady])

  // Centre the ring in the clear space between the title and the choices.
  useEffect(() => {
    const { camera, invalidate } = get()
    if (!(camera instanceof PerspectiveCamera)) return
    camera.setViewOffset(size.width, size.height, 0, (bottom - top) / 2, size.width, size.height)
    invalidate()
  }, [get, size.width, size.height, top, bottom])

  useFrame(({ camera, size: view, invalidate }, dt) => {
    const orbit = controls.current
    if (!orbit) return
    const step = Math.min(dt, 0.1)
    const clear = Math.max(0.35, (view.height - top - bottom) / view.height)
    const wanted = HEIGHT / clear / (2 * Math.tan(MathUtils.degToRad(FOV / 2))) / closeness.current
    const { target } = orbit
    const away = camera.position.distanceTo(target)
    const next = MathUtils.damp(away, wanted, 7, step)
    const height = MathUtils.damp(target.y, MathUtils.lerp(MIDDLE, JEWEL, MathUtils.smoothstep(closeness.current, 1, 2.2)), 7, step)
    if (Math.abs(next - away) > 1e-3 || Math.abs(height - target.y) > 1e-3) {
      camera.position.sub(target).setLength(next)
      target.setY(height)
      camera.position.add(target)
      invalidate()
    }
    orbit.autoRotateSpeed = MathUtils.damp(orbit.autoRotateSpeed, spin && !held.current ? 1.15 : 0, 3, step)
    orbit.update(step)
  })
  return null
}

/** Notices when a slow graphics chip cannot keep up. */
function Pace({ onSlow }: { onSlow: () => void }) {
  const seen = useRef({ frames: 0, time: 0 })
  useFrame((_, dt) => {
    const s = seen.current
    if (dt > 0.5) return // the tab was in the background
    s.frames++
    s.time += dt
    if (s.frames < 45) return
    if (s.time / s.frames > 0.034) onSlow()
    s.frames = 0
    s.time = 0
  })
  return null
}

export default function RingScene({ metal, stone, carat, spin, still, inset, onReady }: Props) {
  // Facets are finer than pixels, so even an ordinary screen starts with extra samples.
  const [detail, setDetail] = useState(2)
  const ease = useCallback(() => setDetail((d) => Math.max(0.75, d * 0.72)), [])
  return (
    <Canvas
      dpr={detail}
      camera={{ fov: FOV, near: 0.5, far: 60, position: START.clone().multiplyScalar(11).setY(START.y * 11 + MIDDLE).toArray() }}
      frameloop={spin ? 'always' : 'demand'}
      gl={{ antialias: true, alpha: true, toneMapping: NeutralToneMapping, toneMappingExposure: 1.05 }}
    >
      <Ring metal={metal} stone={stone} carat={carat} still={still} />
      <Rig spin={spin} inset={inset} onReady={onReady} />
      {spin && <Pace onSlow={ease} />}
    </Canvas>
  )
}
