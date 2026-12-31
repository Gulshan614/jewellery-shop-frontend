import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector3,
  type WebGLRenderer,
} from 'three'
import { gemMaterial, glintMaterial } from './gem'
import { band, BAND, brilliant, claw, collar, SEAT, type Brilliant } from './geometry'
import { METALS, STONES, type MetalId, type StoneId } from './options'
import { studio } from './studio'

export interface Choice {
  metal: MetalId
  stone: StoneId
  carat: number
}

/** A 1 ct brilliant is 6.5 mm across and the band is 16.5 mm inside; weight grows with the cube. */
const stoneRadius = (carat: number) => (6.5 / 16.5) * Math.cbrt(carat)

function goalOf({ metal, stone, carat }: Choice) {
  const { index, fire, absorb } = STONES[stone].optics
  return { index, fire, absorb: new Vector3(...absorb), colour: new Color(METALS[metal].colour), radius: stoneRadius(carat) }
}

/** The ring as one object. A new choice glides in over a few frames instead of jumping. */
export class Solitaire extends Group {
  private goal: ReturnType<typeof goalOf>
  private now: ReturnType<typeof goalOf>
  private head = new Group()
  private metal: MeshStandardMaterial
  private gem: ShaderMaterial
  private glint: ShaderMaterial
  private lights: ReturnType<typeof studio>

  constructor(gl: WebGLRenderer, choice: Choice) {
    super()
    this.goal = goalOf(choice)
    this.now = goalOf(choice)
    this.lights = studio(gl)
    const cut = brilliant()
    this.gem = gemMaterial(cut.planes, this.lights.gem, STONES[choice.stone].optics)
    this.glint = glintMaterial()
    this.metal = new MeshStandardMaterial({ metalness: 1, roughness: 0.13, envMap: this.lights.metal })

    this.add(new Mesh(band(), this.metal), this.head, floor())
    const prong = claw()
    for (let i = 0; i < 6; i++) {
      const one = new Mesh(prong, this.metal)
      one.rotation.y = ((i + 0.5) / 6) * Math.PI * 2
      this.head.add(one)
    }

    const stone = new Mesh(cut.geometry, this.gem)
    const toStone = new Matrix4()
    // The stone is traced in its own space, so it needs to know where the camera is from there.
    stone.onBeforeRender = (_gl, _scene, camera) => {
      this.gem.uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(toStone.copy(stone.matrixWorld).invert())
      this.gem.uniforms.toWorld.value.setFromMatrix4(stone.matrixWorld)
    }

    const glints = new Points(mirrors(cut.crown), this.glint)
    glints.onBeforeRender = (renderer) => {
      this.glint.uniforms.size.value = 0.18 * renderer.domElement.height
    }
    this.head.add(stone, glints, new Mesh(collar(), this.metal))
    this.step(Infinity)
  }

  choose(choice: Choice) {
    this.goal = goalOf(choice)
  }

  /** Moves towards the choice by `seconds`. Returns whether there is further to go. */
  step(seconds: number): boolean {
    const k = 1 - Math.exp(-seconds * 6)
    const { now, goal, gem } = this
    now.colour.lerp(goal.colour, k)
    now.absorb.lerp(goal.absorb, k)
    now.index += (goal.index - now.index) * k
    now.fire += (goal.fire - now.fire) * k
    now.radius += (goal.radius - now.radius) * k
    this.metal.color.copy(now.colour)
    gem.uniforms.metal.value.copy(now.colour).multiplyScalar(0.85)
    gem.uniforms.absorb.value.copy(now.absorb)
    gem.uniforms.ior.value = now.index
    gem.uniforms.fire.value = now.fire
    // Only a diamond has the fire for strong glints.
    this.glint.uniforms.strength.value = 0.35 + 0.65 * MathUtils.smoothstep(now.index, 1.8, 2.4)
    this.head.scale.setScalar(now.radius)
    this.head.position.y = BAND.inner + BAND.thickness * 0.8 + SEAT * now.radius
    const c = now.colour
    const off = Math.abs(goal.radius - now.radius) + Math.abs(goal.index - now.index) + now.absorb.distanceTo(goal.absorb)
    return off + Math.abs(c.r - goal.colour.r) + Math.abs(c.g - goal.colour.g) + Math.abs(c.b - goal.colour.b) > 2e-3
  }

  dispose() {
    this.traverse((o) => {
      if (!(o instanceof Mesh || o instanceof Points)) return
      o.geometry.dispose()
      o.material.dispose()
    })
    this.lights.dispose()
  }
}

/**
 * Where the glints sit. A stone sparkles from many reflections inside it, not only from its surface,
 * so each crown facet gets a few tiny mirrors tilted their own way, and they flash at different times.
 */
function mirrors(crown: Brilliant['crown']): BufferGeometry {
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5
  const position: number[] = []
  const normal: number[] = []
  for (const { centre, normal: n } of crown) {
    for (let i = 0; i < 3; i++) {
      const tilt = new Vector3(random(), random(), random())
      position.push(...centre.clone().addScaledVector(tilt.clone().projectOnPlane(n), i * 0.09).toArray())
      normal.push(...n.clone().addScaledVector(tilt, i * 0.45).normalize().toArray())
    }
  }
  const points = new BufferGeometry()
  points.setAttribute('position', new Float32BufferAttribute(position, 3))
  points.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  return points
}

/** The soft shadow the ring stands in. */
function floor() {
  const shade = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 at; void main() { float d = max(0.0, 1.0 - length(at)); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.5 * d * d + 0.4 * pow(d, 9.0)); }',
    }),
  )
  shade.rotation.x = -Math.PI / 2
  shade.position.y = -BAND.inner - BAND.thickness - 0.01
  shade.scale.set(1.35, 0.55, 1)
  return shade
}
