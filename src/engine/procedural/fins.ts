import * as THREE from 'three';

export interface FinOptions {
  /** Outline points in the fin's 2D plane (x = chord/fore-aft, y = span/outward). */
  outline: Array<[number, number]>;
  /** Thickness at the attached root (y = 0 or minY). */
  thickness: number;
  /** Thickness multiplier at outer trailing edge (default 0.14). */
  edgeRatio?: number;
  /** Curve resolution (default 28). */
  curveSegments?: number;
  /** Optional camber/foil curvature along span (Z bulge). */
  camber?: number;
  /** Optional twist or arch along span. */
  arch?: number;
  /** Baked transform matrix putting this fin cleanly into creature-local coordinates. */
  transform?: THREE.Matrix4;
  /** Optional UV offset/scale override so fins map to matching albedo region. */
  uvMap?: (pos: THREE.Vector3) => [number, number];
}

/**
 * Generates a tapered hydrofoil / airfoil fin geometry with baked local transform
 * so it integrates seamlessly with vertex-shader swim deformation.
 */
export function createFin(opts: FinOptions): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const pts = opts.outline.map(([x, y]) => new THREE.Vector2(x, y));
  shape.moveTo(pts[0].x, pts[0].y);
  if (pts.length >= 3) {
    shape.splineThru(pts.slice(1));
  } else {
    for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i].x, pts[i].y);
  }
  shape.closePath();

  const halfThick = opts.thickness * 0.5;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: opts.thickness,
    bevelEnabled: true,
    bevelThickness: halfThick * 0.65,
    bevelSize: Math.min(halfThick * 0.7, 0.015),
    bevelSegments: 3,
    curveSegments: opts.curveSegments ?? 28,
    steps: 2,
  });

  // Center depth around Z = 0
  geo.translate(0, 0, -halfThick);

  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const minX = bb.min.x;
  const spanX = Math.max(0.001, bb.max.x - bb.min.x);
  const minY = bb.min.y;
  const spanY = Math.max(0.001, bb.max.y - bb.min.y);
  const edgeRatio = opts.edgeRatio ?? 0.14;
  const camber = opts.camber ?? 0;
  const arch = opts.arch ?? 0;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    let z = posAttr.getZ(i);

    const spanT = Math.max(0, Math.min(1, (y - minY) / spanY));
    const chordT = Math.max(0, Math.min(1, (x - minX) / spanX));

    // Hydrofoil thickness taper: thickest near root & forward 35% chord, razor thin at tip/trailing edge
    const taperSpan = THREE.MathUtils.lerp(1.0, edgeRatio, Math.pow(spanT, 0.85));
    const foilProfile = Math.sin(Math.pow(1 - chordT, 0.7) * Math.PI);
    const foilScale = THREE.MathUtils.lerp(0.45, 1.0, Math.max(0, foilProfile));
    z = z * taperSpan * foilScale;

    if (camber !== 0) {
      z += camber * Math.sin(spanT * Math.PI) * 0.5;
    }
    if (arch !== 0) {
      z += arch * spanT * spanT;
    }

    posAttr.setXYZ(i, x, y, z);
  }

  if (opts.transform) {
    geo.applyMatrix4(opts.transform);
  }

  // Assign normalized creature-friendly UVs or custom mapper
  const tmp = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    tmp.fromBufferAttribute(posAttr, i);
    if (opts.uvMap) {
      const [u, v] = opts.uvMap(tmp);
      uvAttr.setXY(i, u, v);
    } else {
      // Map fin surface to neutral mid-dorsal skin tone cleanly
      uvAttr.setXY(i, 0.45, 0.72);
    }
  }

  posAttr.needsUpdate = true;
  uvAttr.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to build a symmetric pair of pectoral/pelvic/flipper fins and return both baked geometries.
 */
export function createPairedFins(
  opts: Omit<FinOptions, 'transform'>,
  rightMatrix: THREE.Matrix4,
  leftMatrix?: THREE.Matrix4
): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const right = createFin({ ...opts, transform: rightMatrix });
  let lm = leftMatrix;
  if (!lm) {
    const mirrorZ = new THREE.Matrix4().makeScale(1, 1, -1);
    lm = mirrorZ.clone().multiply(rightMatrix);
  }
  const left = createFin({ ...opts, transform: lm });
  // If mirrorZ flipped winding, flip triangles on left so normals stay outward
  if (!leftMatrix) {
    flipGeometryWinding(left);
    left.computeVertexNormals();
  }
  return [right, left];
}

export function flipGeometryWinding(geo: THREE.BufferGeometry): void {
  const index = geo.getIndex();
  if (!index) return;
  const arr = index.array as Uint16Array | Uint32Array;
  for (let i = 0; i < arr.length; i += 3) {
    const tmp = arr[i + 1];
    arr[i + 1] = arr[i + 2];
    arr[i + 2] = tmp;
  }
  index.needsUpdate = true;
}

export function composeTransform(opts: {
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
}): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(opts.rot?.[0] ?? 0, opts.rot?.[1] ?? 0, opts.rot?.[2] ?? 0, 'XYZ')
  );
  const p = new THREE.Vector3(opts.pos?.[0] ?? 0, opts.pos?.[1] ?? 0, opts.pos?.[2] ?? 0);
  const s = new THREE.Vector3(opts.scale?.[0] ?? 1, opts.scale?.[1] ?? 1, opts.scale?.[2] ?? 1);
  m.compose(p, q, s);
  return m;
}
