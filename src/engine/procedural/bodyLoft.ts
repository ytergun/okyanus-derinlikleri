import * as THREE from 'three';

export interface Station {
  /** Longitudinal position: tail negative -> snout/head positive (+X). */
  x: number;
  /** Center vertical offset (+Y dorsal, -Y ventral). */
  y: number;
  /** Lateral half-width (+/-Z). */
  rx: number;
  /** Dorsal (top) height above station y. */
  topH: number;
  /** Ventral (bottom) depth below station y. */
  botH: number;
  /** Superellipse / cross-section fullness exponent (2.0 = ellipse, >2 = boxy, <2 = pinched ridge). */
  dorsalPower?: number;
  ventralPower?: number;
  /** Optional subtle keel pinch at dorsal/ventral midline (0..0.4). */
  ridgeTop?: number;
  ridgeBot?: number;
  /** Optional gill bulge or cheek flare factor (0..0.2). */
  flare?: number;
}

export interface LoftOptions {
  xSegments?: number;
  radialSegments?: number;
  closeTail?: boolean;
  closeHead?: boolean;
  tailTipX?: number;
  headTipX?: number;
  /** Optional smooth belly jaw/mouth carve on forward underside. */
  mouthCarve?: {
    xStart: number;
    xEnd: number;
    depth: number;
    widthFrac: number;
  };
}

interface SampledStation {
  x: number;
  y: number;
  rx: number;
  topH: number;
  botH: number;
  dorsalPower: number;
  ventralPower: number;
  ridgeTop: number;
  ridgeBot: number;
  flare: number;
}

function catmullRomValue(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function sampleStationField(
  stations: Station[],
  tNorm: number,
  field: (s: Station) => number
): number {
  const n = stations.length;
  const scaled = Math.max(0, Math.min(n - 1, tNorm * (n - 1)));
  const i1 = Math.min(n - 2, Math.floor(scaled));
  const f = scaled - i1;
  const i0 = Math.max(0, i1 - 1);
  const i2 = Math.min(n - 1, i1 + 1);
  const i3 = Math.min(n - 1, i1 + 2);
  return catmullRomValue(
    field(stations[i0]),
    field(stations[i1]),
    field(stations[i2]),
    field(stations[i3]),
    f
  );
}

/**
 * Sample stations along chord-length parameterization so dense head/tail stations
 * keep smooth spacing in spline output.
 */
function sampleStations(stations: Station[], xSegments: number): SampledStation[] {
  const sorted = [...stations].sort((a, b) => a.x - b.x);
  // Build cumulative arc parameter in X so linear u maps fairly to longitudinal station spacing
  const out: SampledStation[] = [];
  for (let i = 0; i <= xSegments; i++) {
    const t = i / xSegments;
    const x = sampleStationField(sorted, t, (s) => s.x);
    const y = sampleStationField(sorted, t, (s) => s.y);
    const rx = Math.max(0.0005, sampleStationField(sorted, t, (s) => s.rx));
    const topH = Math.max(0.0005, sampleStationField(sorted, t, (s) => s.topH));
    const botH = Math.max(0.0005, sampleStationField(sorted, t, (s) => s.botH));
    const dorsalPower = Math.max(1.2, sampleStationField(sorted, t, (s) => s.dorsalPower ?? 2.05));
    const ventralPower = Math.max(1.2, sampleStationField(sorted, t, (s) => s.ventralPower ?? 2.15));
    const ridgeTop = Math.max(0, sampleStationField(sorted, t, (s) => s.ridgeTop ?? 0));
    const ridgeBot = Math.max(0, sampleStationField(sorted, t, (s) => s.ridgeBot ?? 0));
    const flare = sampleStationField(sorted, t, (s) => s.flare ?? 0);
    out.push({ x, y, rx, topH, botH, dorsalPower, ventralPower, ridgeTop, ridgeBot, flare });
  }
  return out;
}

/**
 * Creates a smooth closed organic body geometry lofted along +X (tail -> head).
 * UV convention:
 *   u: 0 at tail -> 1 at snout
 *   v: 0 at ventral belly -> 1 at dorsal spine (symmetric across left/right flanks so bilateral patterns mirror cleanly!)
 */
export function createLoftedBody(
  stations: Station[],
  options: LoftOptions = {}
): THREE.BufferGeometry {
  const xSeg = options.xSegments ?? 96;
  const rSeg = options.radialSegments ?? 44;
  const closeTail = options.closeTail ?? true;
  const closeHead = options.closeHead ?? true;

  const sampled = sampleStations(stations, xSeg);
  const minX = sampled[0].x;
  const maxX = sampled[sampled.length - 1].x;
  const xLen = Math.max(0.0001, maxX - minX);

  const rings = sampled.length;
  const cols = rSeg + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < rings; i++) {
    const st = sampled[i];
    // Taper poles smoothly if closing caps directly inside ring ends
    let poleScale = 1.0;
    if (closeTail && i === 0) poleScale = 0.0;
    if (closeHead && i === rings - 1) poleScale = 0.0;

    const u = Math.max(0, Math.min(1, (st.x - minX) / xLen));

    for (let j = 0; j <= rSeg; j++) {
      // theta goes 0 (dorsal) -> PI/2 (starboard) -> PI (ventral) -> 3PI/2 (port) -> 2PI (dorsal)
      const frac = j / rSeg;
      const theta = frac * Math.PI * 2;
      const cosT = Math.cos(theta); // +1 dorsal, -1 ventral
      const sinT = Math.sin(theta); // +1 right (+Z), -1 left (-Z)

      const isDorsal = cosT >= 0;
      const pExp = isDorsal ? st.dorsalPower : st.ventralPower;
      const ry = isDorsal ? st.topH : st.botH;

      // Superellipse shaping for crisp organic cross-sections
      const absC = Math.abs(cosT);
      const absS = Math.abs(sinT);
      const normPow = Math.pow(absC, pExp) + Math.pow(absS, pExp);
      const rScale = normPow > 0.00001 ? Math.pow(normPow, -1 / pExp) : 1.0;

      let localY = cosT * ry * rScale;
      let localZ = sinT * st.rx * rScale;

      // Subtle dorsal/ventral keel ridge pinch
      if (isDorsal && st.ridgeTop > 0) {
        localY += st.ridgeTop * st.topH * Math.pow(absC, 5.0);
      } else if (!isDorsal && st.ridgeBot > 0) {
        localY -= st.ridgeBot * st.botH * Math.pow(absC, 5.0);
      }

      // Subtle lateral cheek/gill flare around mid-height
      if (st.flare !== 0) {
        localZ += Math.sign(sinT) * st.flare * st.rx * Math.pow(absS, 2.2);
      }

      // Ventral mouth depression (useful for sharks, whales, manta mouth gape)
      let localX = st.x;
      if (options.mouthCarve && !isDorsal) {
        const mc = options.mouthCarve;
        if (st.x >= mc.xStart && st.x <= mc.xEnd) {
          const mt = Math.sin(((st.x - mc.xStart) / Math.max(0.001, mc.xEnd - mc.xStart)) * Math.PI);
          const lat = Math.max(0, 1 - absS / Math.max(0.05, mc.widthFrac));
          const groove = mt * lat * lat;
          localY += groove * mc.depth;
          localX -= groove * mc.depth * 0.25;
        }
      }

      if (poleScale === 0) {
        localY = 0;
        localZ = 0;
        if (i === 0 && options.tailTipX !== undefined) localX = options.tailTipX;
        if (i === rings - 1 && options.headTipX !== undefined) localX = options.headTipX;
      }

      positions.push(localX, st.y + localY, localZ);
      // v = 1 at dorsal spine (cosT=1), v = 0 at belly (cosT=-1) -> symmetrical countershading!
      const v = 0.5 + 0.5 * cosT;
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < rSeg; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      // Winding outward: check at dorsal (cosT=1 -> j=0):
      // i+1 is +X, j+1 increases sinT toward +Z.
      // (b - a) ~ +X, (d - a) ~ +Z => X cross Z = -Y (inward!).
      // So outward normal (+Y at dorsal) is (a, d, b) and (d, c, b)!
      if (!(closeTail && i === 0)) {
        indices.push(a, d, b);
      }
      if (!(closeHead && i === rings - 2)) {
        indices.push(d, c, b);
      }
      // Special non-degenerate pole triangles:
      if (closeTail && i === 0) {
        indices.push(a, c, b);
      }
      if (closeHead && i === rings - 2) {
        indices.push(a, d, b);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
