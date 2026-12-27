import { useEffect, useRef } from 'react'
import * as THREE from 'three'

// ---- tweakables -------------------------------------------------------------
const GOLD_COLOR = '#e8b84a' // 22K warm gold
const GOLD_ROUGHNESS = 0.24
const RUBY_COLOR = '#9b111e'
const RUBY_GLOW = '#2a0207' // faint emissive so the ruby never goes black
const LINK_COUNT = 84 // even, so the 90 degree alternation closes cleanly
const LINK_RADIUS = 0.062 // torus radius of one link (before elongation)
const LINK_TUBE = 0.017
const LINK_STRETCH = 1.4 // oval links
const BEAD_EVERY = [6, 12, 18] // temple beads at these link offsets either side of the pendant
const SWAY_SPEED = 0.32 // breathing sway speed (lower = slower)
const SWAY_AMOUNT = 0.16 // radians of idle yaw
const TILT_YAW = 0.42 // pointer tilt, radians at the canvas edge
const TILT_PITCH = 0.2
const TILT_DAMPING = 3 // exponential damping lambda (1 syrup .. 10 snappy)
const GLINT_DURATION = 1.1 // seconds
const GLINT_BOOST = 2.4 // extra environment intensity at the glint peak
const EXPOSURE = 1.1
const ARIA_LABEL = 'Rotating 3D gold necklace with a ruby pendant'
// -----------------------------------------------------------------------------

// Teardrop outline: sharp tip at the top, round belly at the bottom.
function teardrop(r: number, t: number): [number, number] {
  return [r * Math.sin(t) * Math.abs(Math.sin(t / 2)), r * Math.cos(t) * 1.15]
}

function teardropPoints(r: number, steps: number): THREE.Vector2[] {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2
    const [x, y] = teardrop(r, t)
    pts.push(new THREE.Vector2(x, y))
  }
  return pts
}

// Showroom lighting baked into a PMREM environment: warm key softbox overhead,
// warm rims behind, a soft front panel, a faint cool fill and a few hot spots
// so the chain links sparkle.
function makeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const env = new THREE.Scene()
  const disposables: { dispose: () => void }[] = []
  const domeGeo = new THREE.SphereGeometry(20, 32, 16)
  const domeMat = new THREE.MeshBasicMaterial({ color: '#2a0d0c', side: THREE.BackSide })
  env.add(new THREE.Mesh(domeGeo, domeMat))
  disposables.push(domeGeo, domeMat)

  const plane = new THREE.PlaneGeometry(1, 1)
  disposables.push(plane)
  const panel = (color: string, intensity: number, pos: [number, number, number], scale: [number, number]) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
    disposables.push(mat)
    const m = new THREE.Mesh(plane, mat)
    m.position.set(...pos)
    m.scale.set(scale[0], scale[1], 1)
    m.lookAt(0, 0, 0)
    env.add(m)
  }
  panel('#fff0d8', 7, [0, 9, 1], [10, 5]) // key softbox above
  panel('#ffdcae', 1.7, [0, 0.5, 10], [16, 9]) // broad soft front panel (lights flat faces)
  panel('#ffb066', 5, [7, 3, -5], [2.5, 7]) // warm rim right
  panel('#ffb066', 3.5, [-7, 2, -5], [2.5, 7]) // warm rim left
  panel('#a9bcff', 1.2, [-9, 0, 3], [3, 6]) // faint cool fill
  panel('#fff6e8', 14, [4, 6, 6], [0.8, 0.8]) // hot spots for sparkle
  panel('#fff6e8', 12, [-5, 5, 5], [0.7, 0.7])
  panel('#fff6e8', 10, [2, -2, 8], [0.6, 0.6])
  panel('#6b1c1c', 1.0, [0, -9, 0], [14, 14]) // maroon bounce from below

  const pmrem = new THREE.PMREMGenerator(renderer)
  const tex = pmrem.fromScene(env, 0.03).texture
  pmrem.dispose()
  disposables.forEach((d) => d.dispose())
  return tex
}

export default function NecklaceScene({ className }: { className?: string }) {
  const mount = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = mount.current
    if (!el) return

    const coarse = window.matchMedia('(pointer: coarse)').matches
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      return // no WebGL: render nothing, the page still works
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2))
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = EXPOSURE
    const canvas = renderer.domElement
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', ARIA_LABEL)
    el.appendChild(canvas)

    const scene = new THREE.Scene()
    const envTex = makeEnvironment(renderer)
    scene.environment = envTex

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)

    // ---- materials ----
    const gold = new THREE.MeshPhysicalMaterial({
      color: GOLD_COLOR,
      metalness: 1,
      roughness: GOLD_ROUGHNESS,
      clearcoat: 0.35,
      clearcoatRoughness: 0.12,
    })
    const ruby = new THREE.MeshPhysicalMaterial({
      color: RUBY_COLOR,
      emissive: RUBY_GLOW,
      metalness: 0,
      roughness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      ior: 1.77,
      specularIntensity: 0.75,
      specularColor: new THREE.Color('#ff9c9c'), // red-tinted reflections read as light inside the stone
      flatShading: true,
    })

    // ---- chain path: a closed loop resting on an invisible neck form ----
    // The front drops into a U (catenary-like); the back stays high, behind the neck.
    const W = 1.45
    const D = 0.85
    const TOP = 1.05
    const DROP = 1.85
    const pathPts: THREE.Vector3[] = []
    const PATH_STEPS = 48
    for (let i = 0; i < PATH_STEPS; i++) {
      const phi = (i / PATH_STEPS) * Math.PI * 2
      const c = Math.cos(phi)
      const front = Math.pow((1 + c) / 2, 2.4) // smooth everywhere: deep U in front, high at the back
      pathPts.push(new THREE.Vector3(W * Math.sin(phi), TOP - DROP * front, D * c))
    }
    const curve = new THREE.CatmullRomCurve3(pathPts, true, 'centripetal')
    const frames = curve.computeFrenetFrames(LINK_COUNT, true)

    const root = new THREE.Group()
    scene.add(root)

    // ---- chain links ----
    const linkGeo = new THREE.TorusGeometry(LINK_RADIUS, LINK_TUBE, 10, 24)
    linkGeo.scale(LINK_STRETCH, 1, 1)
    const links = new THREE.InstancedMesh(linkGeo, gold, LINK_COUNT)
    const beadIdx = new Set<number>()
    BEAD_EVERY.forEach((k) => {
      beadIdx.add(k % LINK_COUNT)
      beadIdx.add((LINK_COUNT - k) % LINK_COUNT)
    })
    const m4 = new THREE.Matrix4()
    const tmpA = new THREE.Vector3()
    const tmpC = new THREE.Vector3()
    const p = new THREE.Vector3()
    for (let i = 0; i < LINK_COUNT; i++) {
      const T = frames.tangents[i]
      const A = i % 2 === 0 ? frames.normals[i] : frames.binormals[i]
      tmpA.copy(A)
      tmpC.crossVectors(T, tmpA).normalize()
      m4.makeBasis(T, tmpA, tmpC)
      curve.getPointAt(i / LINK_COUNT, p)
      if (beadIdx.has(i)) m4.scale(tmpA.set(0.001, 0.001, 0.001)) // bead replaces this link
      m4.setPosition(p)
      links.setMatrixAt(i, m4)
    }
    links.instanceMatrix.needsUpdate = true
    root.add(links)

    // ---- temple beads with flanking discs ----
    const beadGeo = new THREE.SphereGeometry(0.068, 24, 16)
    const discGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.016, 24)
    const beadList = [...beadIdx]
    const beads = new THREE.InstancedMesh(beadGeo, gold, beadList.length)
    const discs = new THREE.InstancedMesh(discGeo, gold, beadList.length * 2)
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const s = new THREE.Vector3()
    beadList.forEach((i, n) => {
      const T = frames.tangents[i]
      curve.getPointAt(i / LINK_COUNT, p)
      q.setFromUnitVectors(up, T)
      beads.setMatrixAt(n, m4.compose(p, q, s.set(1, 0.82, 1)))
      for (let k = 0; k < 2; k++) {
        tmpC.copy(p).addScaledVector(T, k === 0 ? 0.066 : -0.066)
        discs.setMatrixAt(n * 2 + k, m4.compose(tmpC, q, s.set(1, 1, 1)))
      }
    })
    beads.instanceMatrix.needsUpdate = true
    discs.instanceMatrix.needsUpdate = true
    root.add(beads, discs)

    // ---- pendant (swings on its own pivot at the lowest link) ----
    const pivot = new THREE.Group()
    curve.getPointAt(0, pivot.position)
    root.add(pivot)
    const pendant = new THREE.Group()
    pivot.add(pendant)
    pendant.rotation.x = -0.18 // face tipped up toward the key light, like resting on a chest

    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 12, 32), gold)
    bail.rotation.y = Math.PI / 2
    bail.position.y = -0.075
    pendant.add(bail)

    // Bezel: a thick rounded gold wire following the teardrop, plus a fine inner rim
    // and a flat back plate. Rounded profiles catch the softboxes as moving highlights.
    const R_OUT = 0.4
    const R_IN = 0.3
    const pendantCenterY = -0.15 - R_OUT * 1.15 - 0.01
    const loopPath = (r: number) =>
      new THREE.CatmullRomCurve3(
        teardropPoints(r, 96).map((v) => new THREE.Vector3(v.x, v.y, 0)),
        true,
      )
    const bezel = new THREE.Mesh(new THREE.TubeGeometry(loopPath(0.352), 160, 0.05, 16, true), gold)
    const rim = new THREE.Mesh(new THREE.TubeGeometry(loopPath(0.305), 160, 0.016, 10, true), gold)
    rim.position.z = 0.045
    const backPlate = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(teardropPoints(0.36, 96))), gold)
    backPlate.position.z = -0.03
    for (const m of [bezel, rim, backPlate]) {
      m.position.y = pendantCenterY
      pendant.add(m)
    }

    // Cap where the teardrop tip meets the bail.
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 12), gold)
    cap.position.y = -0.15
    pendant.add(cap)

    // Faceted pear-cut ruby: low-segment lathe + flat shading, flattened front to back.
    const gemProfile: THREE.Vector2[] = []
    const GEM_STEPS = 11
    for (let i = 0; i <= GEM_STEPS; i++) {
      const t = (i / GEM_STEPS) * Math.PI
      const [x, y] = teardrop(R_IN * 1.02, t)
      gemProfile.push(new THREE.Vector2(Math.max(x, 0.0001), y))
    }
    gemProfile.reverse() // lathe wants bottom-to-top for outward-facing normals
    const gemGeo = new THREE.LatheGeometry(gemProfile, 12)
    const gem = new THREE.Mesh(gemGeo, ruby)
    gem.scale.set(1, 1, 0.55)
    gem.position.y = pendantCenterY
    pendant.add(gem)

    // Granulation: tiny gold balls around the bezel (temple-jewellery detail).
    const GRAN = 26
    const granGeo = new THREE.SphereGeometry(0.026, 12, 8)
    const gran = new THREE.InstancedMesh(granGeo, gold, GRAN)
    for (let i = 0; i < GRAN; i++) {
      const t = 0.18 + (i / (GRAN - 1)) * (Math.PI * 2 - 0.36)
      const [x, y] = teardrop(R_OUT + 0.035, t)
      gran.setMatrixAt(i, m4.makeTranslation(x, pendantCenterY + y, 0))
    }
    gran.instanceMatrix.needsUpdate = true
    pendant.add(gran)

    // A small drop bead hanging under the pendant.
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 12), gold)
    drop.position.y = pendantCenterY - R_OUT * 1.15 - 0.09
    pendant.add(drop)

    // ---- framing: fit the whole necklace into the container ----
    const box = new THREE.Box3().setFromObject(root)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    root.position.sub(center) // centre the piece on the origin
    const CAM_ELEV = 0.36 // camera slightly above, looking down a touch

    const fitCamera = (aspect: number) => {
      camera.aspect = aspect
      const vfov = THREE.MathUtils.degToRad(camera.fov)
      const halfH = (size.y * 0.5) * 1.12
      const halfW = (size.x * 0.5) * 1.18 // allow room for the tilt
      const dist = Math.max(halfH / Math.tan(vfov / 2), halfW / (Math.tan(vfov / 2) * aspect)) + size.z * 0.5
      camera.position.set(0, Math.sin(CAM_ELEV) * dist, Math.cos(CAM_ELEV) * dist)
      camera.lookAt(0, 0, 0)
      camera.updateProjectionMatrix()
    }

    const resize = (w: number, h: number) => {
      if (w < 1 || h < 1) return
      renderer.setSize(w, h, false)
      fitCamera(w / h)
    }
    resize(el.clientWidth, el.clientHeight)
    const ro = new ResizeObserver(([entry]) => resize(entry.contentRect.width, entry.contentRect.height))
    ro.observe(el)

    // ---- interaction ----
    const pointer = { x: 0, y: 0 }
    let glintT = Infinity
    let spinVel = 0
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1
      pointer.y = -(((e.clientY - r.top) / r.height) * 2 - 1)
    }
    const onLeave = () => {
      pointer.x = 0
      pointer.y = 0
    }
    const onDown = (e: PointerEvent) => {
      onMove(e)
      glintT = 0
      if (!reduced) spinVel += 1.6
    }
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('pointerdown', onDown)

    // ---- loop ----
    const swayAmp = reduced ? SWAY_AMOUNT * 0.15 : SWAY_AMOUNT
    const swaySpeed = reduced ? SWAY_SPEED * 0.3 : SWAY_SPEED
    const tiltLambda = reduced ? 12 : TILT_DAMPING
    const tiltScale = reduced ? 0.35 : 1
    let tiltY = 0
    let tiltX = 0
    let spinAngle = 0
    let prevYaw = 0
    let yawVel = 0
    let swing = 0 // pendant lateral swing angle
    let swingVel = 0
    let swingX = 0
    let swingXVel = 0
    let last = performance.now()
    let elapsed = 0
    const baseEnvRot = 0.35

    const loop = () => {
      const now = performance.now()
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      elapsed += dt
      const t = elapsed * swaySpeed

      // damped pointer tilt (frame-rate independent)
      const k = 1 - Math.exp(-tiltLambda * dt)
      tiltY += (pointer.x * TILT_YAW * tiltScale - tiltY) * k
      tiltX += (-pointer.y * TILT_PITCH * tiltScale - tiltX) * k

      // click spin impulse, decaying
      spinAngle += spinVel * dt
      spinVel *= Math.exp(-2.2 * dt)
      spinAngle *= Math.exp(-0.9 * dt) // ease back home

      // layered-sine breathing sway
      const sway = Math.sin(t) * 0.7 + Math.sin(t * 0.61 + 1.3) * 0.3
      const yaw = sway * swayAmp + tiltY + spinAngle
      root.rotation.y = yaw
      root.rotation.x = tiltX + Math.sin(t * 0.73 + 0.4) * swayAmp * 0.12
      root.rotation.z = Math.sin(t * 0.5 + 2.1) * swayAmp * 0.1
      root.position.y = -center.y + Math.sin(t * 0.9) * (reduced ? 0.003 : 0.02)

      // pendant secondary motion: an underdamped spring driven by the necklace's yaw speed
      if (dt > 0) {
        const v = (yaw - prevYaw) / dt
        yawVel += (v - yawVel) * (1 - Math.exp(-8 * dt))
      }
      prevYaw = yaw
      if (reduced) {
        swing += (0 - swing) * (1 - Math.exp(-6 * dt))
        swingX += (tiltX * -0.5 - swingX) * (1 - Math.exp(-6 * dt))
      } else {
        const sub = 4
        const h = dt / sub
        const swingTarget = -yawVel * 0.35 + Math.sin(elapsed * 0.9 + 0.6) * 0.03
        const swingXTarget = -tiltX * 0.6
        for (let i = 0; i < sub; i++) {
          swingVel += (-(swing - swingTarget) * 18 - swingVel * 2.2) * h
          swing += swingVel * h
          swingXVel += (-(swingX - swingXTarget) * 14 - swingXVel * 2.4) * h
          swingX += swingXVel * h
        }
      }
      pivot.rotation.z = swing
      pivot.rotation.x = swingX

      // click glint: environment brightens and its highlights sweep across the gold
      glintT += dt
      const g = glintT < GLINT_DURATION ? Math.sin((glintT / GLINT_DURATION) * Math.PI) : 0
      scene.environmentIntensity = 1 + GLINT_BOOST * g
      scene.environmentRotation.y = baseEnvRot + (glintT < GLINT_DURATION ? (glintT / GLINT_DURATION) * 1.4 * g : 0)
      ruby.emissiveIntensity = 1 + g * 6

      renderer.render(scene, camera)
    }

    renderer.compile(scene, camera)

    let visible = true
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      last = performance.now()
      renderer.setAnimationLoop(visible ? loop : null)
    })
    io.observe(el)

    const onLost = (e: Event) => {
      e.preventDefault()
      renderer.setAnimationLoop(null)
    }
    const onRestored = () => {
      last = performance.now()
      if (visible) renderer.setAnimationLoop(loop)
    }
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)

    renderer.setAnimationLoop(loop)

    return () => {
      renderer.setAnimationLoop(null)
      io.disconnect()
      ro.disconnect()
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      scene.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose()
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose()
          const m = o.material as THREE.Material | THREE.Material[]
          ;(Array.isArray(m) ? m : [m]).forEach((x) => x.dispose())
        }
      })
      envTex.dispose()
      scene.environment = null
      renderer.dispose()
      renderer.forceContextLoss()
      if (canvas.parentNode === el) el.removeChild(canvas)
    }
  }, [])

  return <div ref={mount} className={className} style={{ width: '100%', height: '100%' }} />
}
