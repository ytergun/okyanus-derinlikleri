import * as THREE from 'three';

export interface WaveParams {
  dir: [number, number];
  steepness: number;
  wavelength: number;
  speed: number;
}

// Broad swells with shorter, oblique wind waves running over them.
export const OCEAN_WAVES: WaveParams[] = [
  { dir: [0.38, 0.93], steepness: 0.039, wavelength: 26, speed: 0.74 },
  { dir: [-0.63, 0.78], steepness: 0.045, wavelength: 15.8, speed: 0.78 },
  { dir: [0.16, 0.99], steepness: 0.052, wavelength: 9.6, speed: 0.76 },
  { dir: [0.90, 0.43], steepness: 0.074, wavelength: 6.7, speed: 0.83 },
  { dir: [-0.35, 0.94], steepness: 0.081, wavelength: 4.3, speed: 0.82 },
  { dir: [0.65, 0.76], steepness: 0.064, wavelength: 3.1, speed: 0.86 },
  { dir: [-0.85, -0.53], steepness: 0.042, wavelength: 2.2, speed: 0.8 },
  { dir: [0.27, -0.96], steepness: 0.036, wavelength: 1.53, speed: 0.79 },
];

export type HeightSampler = (x: number, z: number, time: number) => number;

// One looping texture from the 20 morph targets of Andrea Marziano's ocean wave.
// Its 40 frames contain quantized heights. Sampling at texel centers keeps hull,
// pointer picking and vertex displacement in phase across tile and loop boundaries.
export const SWELL = { size: 192, frames: 40, span: 25, seconds: 5.8, unit: 0.069 / 14 };

export function sampleSwell(data: Uint8Array, x: number, z: number, time: number) {
  const { size, frames, span, seconds, unit } = SWELL;
  const u = x * size / span;
  const v = z * size / span;
  const f = time * frames / seconds;
  const x0 = THREE.MathUtils.euclideanModulo(Math.floor(u), size);
  const z0 = THREE.MathUtils.euclideanModulo(Math.floor(v), size);
  const frame = THREE.MathUtils.euclideanModulo(Math.floor(f), frames);
  const x1 = (x0 + 1) % size;
  const z1 = (z0 + 1) % size;
  const sx = u - Math.floor(u);
  const sz = v - Math.floor(v);
  function layer(i: number) {
    const a = (i * size + z0) * size;
    const b = (i * size + z1) * size;
    return THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(data[a + x0], data[a + x1], sx),
      THREE.MathUtils.lerp(data[b + x0], data[b + x1], sx), sz
    );
  }
  return (THREE.MathUtils.lerp(layer(frame), layer((frame + 1) % frames), f - Math.floor(f)) - 128) * unit;
}

export async function loadSwell(signal: AbortSignal) {
  const response = await fetch(`${import.meta.env.BASE_URL}surface/ocean.bin`, { signal });
  if (!response.ok) throw new Error('Ocean data: ' + response.status);
  const data = new Uint8Array(await response.arrayBuffer());
  const { size, frames } = SWELL;
  if (data.length !== size * size * frames) throw new Error('Invalid ocean frame size');
  const texture = new THREE.Data3DTexture(data, size, size, frames);
  texture.format = THREE.RedFormat;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return { data, texture };
}

// Intersect the moving water instead of placing splashes on the mean sea level.
export function intersectSurface(ray: THREE.Ray, time: number, maxDistance: number, point: THREE.Vector3, heightAt: HeightSampler) {
  if (ray.direction.y >= 0 || ray.origin.y < -1.5) return false;
  let near = Math.max(0, (ray.origin.y - 1.5) / -ray.direction.y);
  const limit = Math.min(maxDistance, (ray.origin.y + 1.5) / -ray.direction.y);
  for (let far = near; far <= limit; far = Math.min(far + 0.45, limit)) {
    ray.at(far, point);
    if (point.y <= heightAt(point.x, point.z, time)) {
      for (let i = 0; i < 7; ++i) {
        const mid = (near + far) * 0.5;
        ray.at(mid, point);
        if (point.y > heightAt(point.x, point.z, time)) near = mid;
        else far = mid;
      }
      ray.at(far, point);
      return true;
    }
    if (far === limit) break;
    near = far;
  }
  return false;
}

export function gerstnerDisplace(
  x: number,
  z: number,
  t: number,
  out: THREE.Vector3
): THREE.Vector3 {
  out.set(0, 0, 0);
  for (let i = 0; i < OCEAN_WAVES.length; i++) {
    const w = OCEAN_WAVES[i];
    const k = (Math.PI * 2) / w.wavelength;
    const c = Math.sqrt(9.8 / k) * w.speed;
    const len = Math.hypot(w.dir[0], w.dir[1]) || 1;
    const dx = w.dir[0] / len;
    const dz = w.dir[1] / len;
    const f = k * (dx * x + dz * z - c * t);
    const a = w.steepness / k;
    const cosF = Math.cos(f);
    out.x += dx * (a * cosF);
    out.y += a * Math.sin(f);
    out.z += dz * (a * cosF);
  }
  return out;
}

const _sampleTmp = new THREE.Vector3();

/**
 * Evaluates wave surface height at world (x, z) by inverting Gerstner horizontal shift via 3 fixed-point iterations.
 */
export function sampleWaveHeight(x: number, z: number, t: number): number {
  let px = x;
  let pz = z;
  for (let iter = 0; iter < 3; iter++) {
    gerstnerDisplace(px, pz, t, _sampleTmp);
    px = x - _sampleTmp.x;
    pz = z - _sampleTmp.z;
  }
  gerstnerDisplace(px, pz, t, _sampleTmp);
  return _sampleTmp.y;
}

export function wavesToGLSL(): string {
  return OCEAN_WAVES.map(
    (w) =>
      `        disp += gerstnerWave(xz, vec2(${w.dir[0].toFixed(4)}, ${w.dir[1].toFixed(4)}), ${w.steepness.toFixed(4)}, ${w.wavelength.toFixed(4)}, ${w.speed.toFixed(4)}, uTime, tangent, binormal);`
  ).join('\n');
}
