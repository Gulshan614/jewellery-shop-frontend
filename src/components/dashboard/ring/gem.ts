import { AdditiveBlending, Color, Matrix3, ShaderMaterial, Vector3, type CubeTexture, type Vector4 } from 'three'
import { SPARKS } from './studio'

export interface Stone {
  /** Refractive index: how sharply it bends light. */
  index: number
  /** How far apart it spreads red and blue: a diamond's fire. */
  fire: number
  /** How much red, green and blue it soaks up along the way: its body colour. */
  absorb: [number, number, number]
}

/**
 * A cut stone, traced rather than faked. A brilliant is convex, so the wall a ray meets next is
 * simply the nearest facet plane ahead of it. Each pixel follows light in through its facet and
 * round the inside for a few bounces, collecting the studio wherever some of it escapes.
 */
export function gemMaterial(planes: Vector4[], studio: CubeTexture, stone: Stone): ShaderMaterial {
  return new ShaderMaterial({
    defines: { WALLS: planes.length, BOUNCES: 6 },
    uniforms: {
      walls: { value: planes },
      studio: { value: studio },
      toWorld: { value: new Matrix3() },
      eye: { value: new Vector3() },
      absorb: { value: new Vector3(...stone.absorb) },
      metal: { value: new Color() },
      ior: { value: stone.index },
      fire: { value: stone.fire },
    },
    vertexShader: /* glsl */ `
      varying vec3 at;
      varying vec3 facing;
      void main() {
        at = position;
        facing = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec4 walls[WALLS];
      uniform samplerCube studio;
      uniform mat3 toWorld;
      uniform vec3 eye;
      uniform vec3 absorb;
      uniform vec3 metal;
      uniform float ior;
      uniform float fire;
      varying vec3 at;
      varying vec3 facing;

      // What a ray leaving the stone sees: the studio, with the setting's metal below.
      vec3 look(vec3 dir) {
        vec3 w = normalize(toWorld * dir);
        vec3 light = textureLod(studio, w, 0.0).rgb;
        return mix(light, metal, 0.3 * smoothstep(-0.1, -0.8, w.y));
      }

      float mirror(float c, float n) {
        float r = (n - 1.0) / (n + 1.0);
        r *= r;
        return r + (1.0 - r) * pow(1.0 - c, 5.0);
      }

      float nextWall(vec3 from, vec3 dir, out vec3 wall) {
        float best = 1e5;
        wall = -dir;
        for (int i = 0; i < WALLS; i++) {
          float towards = dot(walls[i].xyz, dir);
          if (towards > 1e-4) {
            float d = (walls[i].w - dot(walls[i].xyz, from)) / towards;
            if (d < best) {
              best = d;
              wall = walls[i].xyz;
            }
          }
        }
        return max(best, 0.0);
      }

      vec3 through(vec3 from, vec3 dir, float n) {
        vec3 seen = vec3(0.0);
        vec3 left = exp(-absorb * 0.8); // even its thinnest part shows some colour
        for (int b = 0; b < BOUNCES; b++) {
          vec3 wall;
          float d = nextWall(from, dir, wall);
          from += dir * d;
          left *= exp(-absorb * d);
          vec3 escape = refract(dir, -wall, n);
          float kept = 1.0;
          if (dot(escape, escape) > 0.5) {
            kept = mirror(dot(escape, wall), n);
            seen += left * (1.0 - kept) * look(escape);
          }
          left *= kept;
          dir = reflect(dir, wall);
          from -= wall * 1e-4;
        }
        return seen + left * look(dir) * 0.55;
      }

      void main() {
        vec3 n = normalize(facing);
        vec3 v = normalize(at - eye);
        float shine = mirror(clamp(-dot(v, n), 0.0, 1.0), ior);
        vec3 body = vec3(
          through(at, refract(v, n, 1.0 / (ior - fire)), ior - fire).r,
          through(at, refract(v, n, 1.0 / ior), ior).g,
          through(at, refract(v, n, 1.0 / (ior + fire)), ior + fire).b
        );
        gl_FragColor = vec4(mix(body, look(reflect(v, n)), shine), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

/**
 * Four-pointed glints. Each point is a tiny mirror that lights up only while it throws one of the
 * studio's small lamps straight at the camera, so they come and go as the stone turns.
 */
export function glintMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    premultipliedAlpha: true,
    defines: { LAMPS: SPARKS.length },
    uniforms: {
      lamps: { value: SPARKS.map((s) => new Vector3(...s)) },
      size: { value: 1 },
      strength: { value: 1 },
    },
    vertexShader: /* glsl */ `
      uniform vec3 lamps[LAMPS];
      uniform float size;
      varying float flash;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vec3 n = normalize(mat3(modelMatrix) * normal);
        vec3 v = normalize(w.xyz - cameraPosition);
        vec3 r = reflect(v, n);
        flash = 0.0;
        for (int i = 0; i < LAMPS; i++) flash = max(flash, pow(max(dot(r, lamps[i]), 0.0), 120.0));
        vec4 view = viewMatrix * w;
        view.xyz -= normalize(view.xyz) * 0.12;
        gl_Position = projectionMatrix * view;
        gl_PointSize = size * flash * projectionMatrix[1][1] / -view.z;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float strength;
      varying float flash;
      void main() {
        vec2 p = abs(gl_PointCoord * 2.0 - 1.0);
        float reach = max(0.0, 1.0 - length(p));
        float star = 0.009 / (p.x * p.y + 0.009) * reach * reach * 1.25;
        float core = pow(reach, 8.0) * 1.8;
        float light = min(1.0, (star + core) * flash * strength);
        gl_FragColor = vec4(vec3(1.0, 0.985, 0.95) * light, light);
      }
    `,
  })
}
