import {
  BackSide,
  Color,
  CubeCamera,
  DoubleSide,
  HalfFloatType,
  LinearFilter,
  Mesh,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  WebGLCubeRenderTarget,
  type CubeTexture,
  type Texture,
  type WebGLRenderer,
} from 'three'

/** A lamp: where it hangs, how big it is, how bright, and its colour. It always faces the ring. */
type Lamp = [x: number, y: number, z: number, width: number, height: number, power: number, colour?: string]

interface Room {
  /** Colours of the walls overhead, at eye level and below. */
  walls: [top: string, middle: string, bottom: string]
  lamps: Lamp[]
}

/** Metal wants large soft lights in a mid-grey room: they become the long highlights on the band. */
const METAL_ROOM: Room = {
  walls: ['#c4beb2', '#8d887e', '#4f483e'],
  lamps: [
    [-6, 3, 4, 5, 10, 4.2, '#fffaf2'],
    [7, 2, 2, 3.4, 10, 3.4],
    [0, 8, 0, 9, 8, 3.4, '#fffaf2'],
    [2, 3, -8, 9, 7, 2.2, '#f3f6ff'],
    // Black cards between the lights: they draw the dark lines that give polished gold its shape.
    [-1, 0.5, 8, 1.6, 10, 0],
    [4.9, 0, 6.2, 1.4, 10, 0],
    [-7.5, 0, -2.5, 2.2, 10, 0],
  ],
}

/** A stone wants contrast: bright lights against dark, so its facets flash on and off as it turns. */
const GEM_ROOM: Room = {
  walls: ['#394145', '#596267', '#8f979b'],
  lamps: [
    [0, 9, 0, 8, 8, 3],
    [-7, 5, 4, 4.4, 7, 3.4, '#fffaf2'],
    [7.5, 4, 3, 3.4, 7, 3.2],
    [3, 6, -7, 5.4, 4, 3, '#eef4ff'],
    [-4, 5, -7.5, 3.4, 5, 3.2],
    [0, 3, 10, 3.2, 4.4, 2.1],
    [-8, 0, -6, 3, 6, 2, '#eaf1f8'],
    [8, -1, -5, 3, 6, 2],
    [5, 8, 6, 1, 1, 14],
    [-4.5, 9, 3.5, 0.9, 0.9, 16],
    [8, 8, -3, 0.9, 0.9, 15, '#fff1dc'],
    [-9, 7, -3, 1, 1, 14, '#e6f0ff'],
    [1.5, 10, -4.5, 0.9, 0.9, 16],
    [-1.5, 7, 8.5, 0.8, 0.8, 14],
  ],
}

const vertexShader = 'varying vec3 at; varying vec2 on; void main() { at = position; on = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'

function build({ walls, lamps }: Room): Scene {
  const scene = new Scene()
  const [top, middle, bottom] = walls.map((c) => ({ value: new Color(c) }))
  scene.add(
    new Mesh(
      new SphereGeometry(30, 32, 24),
      new ShaderMaterial({
        side: BackSide,
        uniforms: { top, middle, bottom },
        vertexShader,
        fragmentShader: `uniform vec3 top; uniform vec3 middle; uniform vec3 bottom; varying vec3 at; varying vec2 on;
          void main() { float h = normalize(at).y; gl_FragColor = vec4(mix(middle, h > 0.0 ? top : bottom, smoothstep(0.0, 0.8, abs(h))), 1.0); }`,
      }),
    ),
  )
  for (const [x, y, z, width, height, power, colour = '#ffffff'] of lamps) {
    const lamp = new Mesh(
      new PlaneGeometry(width, height),
      new ShaderMaterial({
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
        uniforms: { light: { value: new Color(colour).multiplyScalar(power) } },
        vertexShader,
        // Brightest in the middle and soft at the edges, like cloth over a lamp.
        fragmentShader: `uniform vec3 light; varying vec3 at; varying vec2 on;
          void main() { vec2 e = smoothstep(0.0, 0.22, 0.5 - abs(on - 0.5)); float d = length(on - 0.5); gl_FragColor = vec4(light * (1.12 - 0.5 * d), e.x * e.y); }`,
      }),
    )
    lamp.position.set(x, y, z)
    lamp.lookAt(0, 0, 0)
    scene.add(lamp)
  }
  return scene
}

function empty(scene: Scene) {
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return
    o.geometry.dispose()
    o.material.dispose()
  })
}

export interface Studio {
  metal: Texture
  gem: CubeTexture
  dispose: () => void
}

/** Renders both rooms once into reflection maps. Built in code, so nothing is downloaded. */
export function studio(gl: WebGLRenderer): Studio {
  const metalRoom = build(METAL_ROOM)
  const pmrem = new PMREMGenerator(gl)
  const metal = pmrem.fromScene(metalRoom, 0.01)
  pmrem.dispose()
  empty(metalRoom)

  const gemRoom = build(GEM_ROOM)
  const gem = new WebGLCubeRenderTarget(512, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter })
  new CubeCamera(0.1, 60, gem).update(gl, gemRoom)
  empty(gemRoom)

  return {
    metal: metal.texture,
    gem: gem.texture as CubeTexture,
    dispose: () => {
      metal.dispose()
      gem.dispose()
    },
  }
}

/** Directions of the small bright lamps, for the star glints on the facets. */
export const SPARKS = GEM_ROOM.lamps.filter((l) => l[5] > 10).map(([x, y, z]) => {
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length] as const
})
