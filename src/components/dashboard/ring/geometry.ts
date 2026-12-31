import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, LatheGeometry, Vector2, Vector3, Vector4 } from 'three'

/*
 * The solitaire's shapes. The stone is 1 unit in radius with its girdle on y = 0 and is scaled to
 * its carat weight in the scene; the band has an inner radius of 1.
 */

const rad = (deg: number) => (deg * Math.PI) / 180

/**
 * The facets of a round brilliant as planes: a point is inside while n·p ≤ w for all of them.
 * Proportions are those of a well-cut diamond: 57% table, 34.5° crown, 40.75° pavilion.
 */
function brilliantPlanes(): Vector4[] {
  const table = 0.57
  const crown = rad(34.5)
  const pavilion = rad(40.75)
  const girdle = 0.025 // half its thickness
  const top = girdle + (1 - table) * Math.tan(crown)
  const eighth = rad(45)
  const half = rad(22.5)

  const at = (r: number, y: number, a: number) => new Vector3(r * Math.cos(a), y, r * Math.sin(a))
  const through = (a: Vector3, b: Vector3, c: Vector3) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    if (n.dot(a) < 0) n.negate()
    return new Vector4(n.x, n.y, n.z, n.dot(a))
  }
  /** A facet sloping at `angle` that touches the girdle at azimuth `a`. */
  const main = (angle: number, a: number, side: 1 | -1) =>
    new Vector4(Math.sin(angle) * Math.cos(a), side * Math.cos(angle), Math.sin(angle) * Math.sin(a), Math.sin(angle) + Math.cos(angle) * girdle)

  // Where two neighbouring main facets meet, at radius r half way between them.
  const crownRidge = (r: number) => girdle + Math.tan(crown) * (1 - r * Math.cos(half))
  const pavilionRidge = (r: number) => -girdle - Math.tan(pavilion) * (1 - r * Math.cos(half))

  const edge = table * Math.cos(half)
  const star = edge + 0.5 * (1 - edge)
  const lower = 1 - 0.77

  const planes = [new Vector4(0, 1, 0, top)]
  for (let k = 0; k < 8; k++) {
    const a = k * eighth
    const mid = a + half
    planes.push(main(crown, a, 1), main(pavilion, a, -1))
    const tip = at(star, crownRidge(star), mid)
    const foot = at(lower, pavilionRidge(lower), mid)
    planes.push(through(at(table, top, a), at(table, top, a + eighth), tip))
    for (const side of [a, a + eighth]) {
      planes.push(through(tip, at(1, girdle, mid), at(1, girdle, side)))
      planes.push(through(foot, at(1, -girdle, mid), at(1, -girdle, side)))
    }
  }
  for (let k = 0; k < 32; k++) planes.push(new Vector4(Math.cos(k * rad(11.25)), 0, Math.sin(k * rad(11.25)), 1))
  return planes
}

/** The part of plane `i` that is on the solid, as a polygon wound anticlockwise from outside. */
function facet(planes: Vector4[], i: number): Vector3[] {
  const n = new Vector3(planes[i].x, planes[i].y, planes[i].z)
  const u = new Vector3(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize()
  const v = n.clone().cross(u)
  let shape = [
    [-3, -3],
    [3, -3],
    [3, 3],
    [-3, 3],
  ].map(([a, b]) => n.clone().multiplyScalar(planes[i].w).addScaledVector(u, a).addScaledVector(v, b))
  for (let j = 0; j < planes.length && shape.length; j++) {
    if (j === i) continue
    const q = planes[j]
    const over = (p: Vector3) => p.x * q.x + p.y * q.y + p.z * q.z - q.w
    const next: Vector3[] = []
    shape.forEach((p, k) => {
      const r = shape[(k + 1) % shape.length]
      const [dp, dr] = [over(p), over(r)]
      if (dp <= 1e-7) next.push(p)
      if (dp <= 1e-7 !== dr <= 1e-7) next.push(p.clone().lerp(r, dp / (dp - dr)))
    })
    shape = next
  }
  return shape
}

export interface Brilliant {
  planes: Vector4[]
  geometry: BufferGeometry
  /** Middle and direction of each crown facet, for the glints. */
  crown: { centre: Vector3; normal: Vector3 }[]
}

export function brilliant(): Brilliant {
  const planes = brilliantPlanes()
  const position: number[] = []
  const normal: number[] = []
  const crown: Brilliant['crown'] = []
  planes.forEach((plane, i) => {
    const shape = facet(planes, i)
    if (shape.length < 3) return
    for (let k = 1; k < shape.length - 1; k++) for (const p of [shape[0], shape[k], shape[k + 1]]) {
      position.push(p.x, p.y, p.z)
      normal.push(plane.x, plane.y, plane.z)
    }
    if (plane.y > 0.05) {
      const centre = shape.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(shape.length)
      crown.push({ centre, normal: new Vector3(plane.x, plane.y, plane.z) })
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  return { planes, geometry, crown }
}

/** Joins rings of points into a smooth closed skin. `loop` also joins the last ring to the first. */
function skin(rings: Vector3[][], loop: boolean): BufferGeometry {
  const around = rings[0].length
  const index: number[] = []
  for (let i = 0; i < rings.length - (loop ? 0 : 1); i++) {
    const next = (i + 1) % rings.length
    for (let j = 0; j < around; j++) {
      const k = (j + 1) % around
      index.push(i * around + j, next * around + j, i * around + k, i * around + k, next * around + j, next * around + k)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(rings.flat().flatMap((p) => [p.x, p.y, p.z]), 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

export const BAND = { inner: 1, thickness: 0.165 }

/** A softly squared band: domed outside, flat inside for comfort, slimmer where it meets the stone. */
export function band(): BufferGeometry {
  const steps = 200
  const around = 48
  const bend = (v: number, power: number) => Math.sign(v) * Math.abs(v) ** power
  const rings = Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2
    const low = (1 - Math.cos(a)) / 2 // 0 at the stone, 1 opposite
    const width = 0.24 + 0.08 * low
    const middle = BAND.inner + BAND.thickness / 2
    return Array.from({ length: around }, (_, j) => {
      const b = (j / around) * Math.PI * 2
      const out = Math.cos(b)
      const r = middle + (BAND.thickness / 2) * bend(out, out > 0 ? 0.85 : 0.5)
      return new Vector3(Math.sin(a) * r, Math.cos(a) * r, (width / 2) * bend(Math.sin(b), 0.8))
    })
  })
  return skin(rings, true)
}

/** The cup the claws grow out of, in the stone's units. */
export function collar(): BufferGeometry {
  const profile = [
    [0.02, -0.8],
    [0.1, -0.815],
    [0.15, -0.85],
    [0.165, -0.9],
    [0.16, -0.97],
    [0.17, -1.05],
    [0.21, -1.14],
  ].map(([x, y]) => new Vector2(x, y))
  return new LatheGeometry(profile, 48)
}

/** How far below the girdle the claws meet the band, in stone radii. */
export const SEAT = 1.02

/** One claw, in the stone's units: rises along the pavilion and closes over the girdle. */
export function claw(): BufferGeometry {
  const path = new CatmullRomCurve3(
    [
      [0.03, -SEAT - 0.08],
      [0.13, -0.96],
      [0.4, -0.71],
      [0.74, -0.4],
      [0.99, -0.155],
      [1.072, -0.03],
      [1.075, 0.05],
      [1.035, 0.115],
    ].map(([x, y]) => new Vector3(x, y, 0)),
    false,
    'centripetal',
  )
  const steps = 46
  const around = 18
  const rings: Vector3[][] = []
  const push = (centre: Vector3, along: Vector3, wide: number, deep: number) => {
    const out = new Vector3(along.y, -along.x, 0) // across the claw, in its own plane
    rings.push(
      Array.from({ length: around }, (_, j) => {
        const b = (j / around) * Math.PI * 2
        return centre
          .clone()
          .addScaledVector(out, Math.cos(b) * deep)
          .add(new Vector3(0, 0, Math.sin(b) * wide))
      }),
    )
  }
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const swell = 0.074 + 0.02 * t
    push(path.getPointAt(t), path.getTangentAt(t), swell, swell * 0.9)
  }
  // A rounded tip.
  const end = path.getPointAt(1)
  const along = path.getTangentAt(1)
  for (let i = 1; i <= 7; i++) {
    const a = (i / 7) * (Math.PI / 2)
    const size = Math.max(0.002, 0.094 * Math.cos(a))
    push(end.clone().addScaledVector(along, 0.07 * Math.sin(a)), along, size, size * 0.9)
  }
  return skin(rings, false)
}
