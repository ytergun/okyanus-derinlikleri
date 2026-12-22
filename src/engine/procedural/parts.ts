import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Normalizes a geometry before merging so attributes (`position`, `normal`, `uv`)
 * and non-indexed/indexed state match cleanly across all parts.
 */
export function prepareForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  }
  // Remove tangent or extra attributes that only some generators might add
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

export function mergeCreatureParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepped = parts.map(prepareForMerge);
  const merged = mergeGeometries(prepped, false);
  for (const p of prepped) p.dispose();
  if (!merged) {
    throw new Error('mergeCreatureParts failed to merge geometries');
  }
  return merged;
}

/**
 * Generates a smooth, continuously tapering tentacle, arm, whisker, or barbels along a CatmullRomCurve3.
 */
export function createTentacle(opts: {
  points: THREE.Vector3[];
  baseRadius: number;
  tipRadius?: number;
  tubularSegments?: number;
  radialSegments?: number;
  taperPower?: number;
  suckerNodes?: number;
  uvV?: number;
}): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(opts.points);
  const tSeg = opts.tubularSegments ?? 40;
  const rSeg = opts.radialSegments ?? 14;
  const tipR = opts.tipRadius ?? opts.baseRadius * 0.08;
  const power = opts.taperPower ?? 0.9;
  const frames = curve.computeFrenetFrames(tSeg, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const nVec = new THREE.Vector3();
  const bVec = new THREE.Vector3();
  const vPos = new THREE.Vector3();

  for (let i = 0; i <= tSeg; i++) {
    const u = i / tSeg;
    curve.getPointAt(u, pt);
    nVec.copy(frames.normals[i]);
    bVec.copy(frames.binormals[i]);

    let r = THREE.MathUtils.lerp(opts.baseRadius, tipR, Math.pow(u, power));
    // Optional paddle tip (like giant squid tentacular club) or organic sucker ridges
    if (opts.suckerNodes && opts.suckerNodes > 0 && u > 0.15 && u < 0.92) {
      r *= 1.0 + 0.08 * Math.sin(u * Math.PI * opts.suckerNodes);
    }
    if (i === tSeg) r = Math.min(r, 0.0005);

    for (let j = 0; j <= rSeg; j++) {
      const ang = (j / rSeg) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);

      vPos
        .copy(pt)
        .addScaledVector(nVec, cosA * r)
        .addScaledVector(bVec, sinA * r);
      positions.push(vPos.x, vPos.y, vPos.z);
      uvs.push(u, opts.uvV ?? 0.55);
    }
  }

  const cols = rSeg + 1;
  for (let i = 0; i < tSeg; i++) {
    for (let j = 0; j < rSeg; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Baked globe eye geometry (sphere flattened slightly outward, positioned directly in creature space).
 */
export function createEye(
  pos: [number, number, number],
  radius: number,
  squashLateral = 0.72
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 20, 16);
  geo.scale(1.0, 1.0, squashLateral);
  geo.translate(pos[0], pos[1], pos[2]);
  return geo;
}

/**
 * Generates an arc of curved needle/serrated teeth baked into creature-local space
 * (ideal for great white shark, anglerfish, viperfish, gulper eel jaws).
 */
export function createTeethRow(opts: {
  arcPoints: THREE.Vector3[];
  count: number;
  toothLength: number;
  toothRadius: number;
  pointDir: THREE.Vector3;
  inwardTilt?: number;
  taperEnds?: boolean;
}): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(opts.arcPoints);
  const teeth: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const dir = opts.pointDir.clone().normalize();
  const q = new THREE.Quaternion();
  const mat = new THREE.Matrix4();
  const inward = opts.inwardTilt ?? 0.25;

  for (let i = 0; i < opts.count; i++) {
    const t = opts.count === 1 ? 0.5 : i / (opts.count - 1);
    const pos = curve.getPointAt(t);
    const tang = curve.getTangentAt(t);
    const scaleFactor = opts.taperEnds
      ? 0.45 + 0.65 * Math.sin(t * Math.PI)
      : 1.0;

    // Tilt tip slightly backward toward throat (-X)
    const aim = dir.clone().add(new THREE.Vector3(-inward, 0, 0)).normalize();
    // Add slight inward curve perpendicular to tangent
    const side = new THREE.Vector3().crossVectors(tang, up).normalize();
    aim.addScaledVector(side, -inward * 0.35).normalize();

    const len = opts.toothLength * scaleFactor;
    const rad = opts.toothRadius * scaleFactor;
    const cone = new THREE.ConeGeometry(rad, len, 7, 1);
    cone.translate(0, len * 0.48, 0);
    q.setFromUnitVectors(up, aim);
    mat.compose(pos, q, new THREE.Vector3(1, 1, 1));
    cone.applyMatrix4(mat);
    teeth.push(cone);
  }

  return mergeCreatureParts(teeth);
}
