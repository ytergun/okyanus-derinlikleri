import * as THREE from 'three';

export interface WaveParams {
  dir: [number, number];
  steepness: number;
  wavelength: number;
  speed: number;
}

export const OCEAN_WAVES: WaveParams[] = [
  { dir: [0.86, 0.50], steepness: 0.17, wavelength: 34.0, speed: 0.85 },
  { dir: [-0.52, 0.85], steepness: 0.13, wavelength: 21.0, speed: 1.0 },
  { dir: [0.32, -0.94], steepness: 0.10, wavelength: 12.5, speed: 1.15 },
  { dir: [-0.91, -0.41], steepness: 0.07, wavelength: 7.2, speed: 1.3 },
  { dir: [0.68, -0.73], steepness: 0.045, wavelength: 4.1, speed: 1.45 },
  { dir: [-0.24, 0.97], steepness: 0.03, wavelength: 2.3, speed: 1.6 },
];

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
