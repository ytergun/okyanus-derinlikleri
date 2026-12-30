import * as THREE from 'three';
import { createLoftedBody, Station } from './bodyLoft';
import { composeTransform, createFin, createPairedFins } from './fins';
import { createEye, createTeethRow, createTentacle, mergeCreatureParts } from './parts';
import { createSpeciesMaterial, SpeciesSkinSpec } from './skins';
import { createSwimUniforms, makeSwimMaterial, SwimUniforms } from './swimMaterial';

export interface ProceduralCreature {
  group: THREE.Group;
  swim: SwimUniforms[];
  update: (time: number, dt: number) => void;
}

// Local iris coordinates follow both sides of the head through the swim deformation.
function irisTexture() {
  const side = 128;
  const pixels = new Uint8Array(side*side*4);
  for (let y=0;y<side;y++) for(let x=0;x<side;x++){
    const phi = x/side*Math.PI*2, theta=y/side*Math.PI;
    const dx = Math.cos(phi)*Math.sin(theta), dy = Math.cos(theta);
    const radius = Math.hypot(dx,dy);
    const angle = Math.atan2(dy,dx);
    const grain = .63+.14*Math.sin(angle*57+radius*4)+.14*Math.cos(angle*113-radius*7);
    const ring = THREE.MathUtils.smoothstep(radius,.33,.4)*(1-THREE.MathUtils.smoothstep(radius,.68,.81));
    const fleck = Math.exp(-420*((dx-.21)**2+(dy-.23)**2));
    const i = (y*side+x)*4;
    for (let c=0;c<3;c++) pixels[i+c] = Math.min(255,5+grain*ring*[142,111,58][c]+fleck*250);
    pixels[i+3]=255;
  }
  const texture = new THREE.DataTexture(pixels,side,side);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

let iris: THREE.DataTexture | undefined;
export function glossyEyeMat(uniforms: SwimUniforms, color = 0x070a10): THREE.MeshPhysicalMaterial {
  return makeSwimMaterial(
    {
        color: new THREE.Color(color).lerp(new THREE.Color(0xffffff),.78),
        map: iris ??= irisTexture(),
        roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    },
    uniforms
  );
}

export function ivoryTeethMat(
  uniforms: SwimUniforms,
  translucent = false
): THREE.MeshPhysicalMaterial {
  return makeSwimMaterial(
    {
      color: translucent ? 0xddeeff : 0xf4f0e4,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 0.85,
      transparent: translucent,
      opacity: translucent ? 0.82 : 1.0,
    },
    uniforms
  );
}

/* ============================================================================
 * 1. GREAT WHITE SHARK (Carcharodon carcharias)
 * ============================================================================ */
export function buildGreatWhite(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 0,
    amp: 0.17,
    freq: 3.4,
    xRange: [-1.72, 1.32],
  });

  const bodyStations: Station[] = [
    { x: -1.18, y: 0.0, rx: 0.025, topH: 0.032, botH: 0.028 },
    { x: -0.95, y: 0.0, rx: 0.075, topH: 0.065, botH: 0.062 }, // Caudal peduncle keel
    { x: -0.65, y: 0.0, rx: 0.11, topH: 0.12, botH: 0.11 },
    { x: -0.25, y: 0.01, rx: 0.19, topH: 0.22, botH: 0.2 },
    { x: 0.15, y: 0.02, rx: 0.26, topH: 0.29, botH: 0.25, dorsalPower: 2.15, ventralPower: 2.2 },
    { x: 0.52, y: 0.015, rx: 0.28, topH: 0.27, botH: 0.24, flare: 0.06 }, // Muscular shoulders/gills
    { x: 0.88, y: 0.0, rx: 0.22, topH: 0.19, botH: 0.16 },
    { x: 1.16, y: 0.0, rx: 0.125, topH: 0.11, botH: 0.085 },
    { x: 1.32, y: 0.008, rx: 0.022, topH: 0.024, botH: 0.02 }, // Conical pointed snout
  ];

  const torso = createLoftedBody(bodyStations, {
    xSegments: 108,
    radialSegments: 44,
    mouthCarve: { xStart: 0.9, xEnd: 1.24, depth: 0.085, widthFrac: 0.72 },
  });

  // Tall signature triangular dorsal fin
  const dorsal1 = createFin({
    outline: [
      [0.24, 0],
      [0.05, 0.34],
      [-0.08, 0.44],
      [-0.14, 0.43],
      [-0.11, 0.18],
      [-0.18, 0],
    ],
    thickness: 0.045,
    transform: composeTransform({ pos: [0.16, 0.25, 0] }),
    uvMap: (p) => [THREE.MathUtils.clamp((p.x + 1.3) / 2.6, 0.1, 0.9), 0.88],
  });

  // Tiny second dorsal fin
  const dorsal2 = createFin({
    outline: [
      [0.06, 0],
      [-0.02, 0.08],
      [-0.07, 0.07],
      [-0.06, 0],
    ],
    thickness: 0.018,
    transform: composeTransform({ pos: [-0.72, 0.09, 0] }),
    uvMap: () => [0.22, 0.88],
  });

  // Sweeping broad pectoral fins
  const [pecR, pecL] = createPairedFins(
    {
      outline: [
        [0.22, 0],
        [0.0, 0.35],
        [-0.28, 0.62],
        [-0.36, 0.59],
        [-0.18, 0.24],
        [-0.12, 0],
      ],
      thickness: 0.042,
      camber: -0.025,
      uvMap: (p) => [0.55, Math.abs(p.z) > 0.4 ? 0.86 : 0.72],
    },
    composeTransform({ pos: [0.44, -0.13, 0.21], rot: [Math.PI / 2 + 0.26, -0.14, 0] })
  );

  // Pelvic + anal fins
  const [pelvR, pelvL] = createPairedFins(
    {
      outline: [
        [0.1, 0],
        [-0.03, 0.15],
        [-0.11, 0.13],
        [-0.08, 0],
      ],
      thickness: 0.02,
      uvMap: () => [0.35, 0.2],
    },
    composeTransform({ pos: [-0.3, -0.16, 0.08], rot: [Math.PI / 2 + 0.5, 0, 0] })
  );

  // Crescent heterocercal caudal tail fin (upper lobe taller)
  const caudalUpper = createFin({
    outline: [
      [0.08, 0],
      [-0.16, 0.26],
      [-0.44, 0.58],
      [-0.52, 0.56],
      [-0.35, 0.22],
      [-0.12, 0],
    ],
    thickness: 0.036,
    transform: composeTransform({ pos: [-1.14, 0.0, 0] }),
    uvMap: () => [0.06, 0.88],
  });

  const caudalLower = createFin({
    outline: [
      [0.06, 0],
      [-0.14, 0.22],
      [-0.37, 0.44],
      [-0.44, 0.42],
      [-0.28, 0.16],
      [-0.1, 0],
    ],
    thickness: 0.032,
    transform: composeTransform({ pos: [-1.14, -0.01, 0], rot: [Math.PI, 0, 0] }),
    uvMap: () => [0.08, 0.2],
  });

  const mergedBody = mergeCreatureParts([
    torso,
    dorsal1,
    dorsal2,
    pecR,
    pecL,
    pelvR,
    pelvL,
    caudalUpper,
    caudalLower,
  ]);

  const eyes = mergeCreatureParts([
    createEye([1.1, 0.038, 0.135], 0.03, 0.72),
    createEye([1.1, 0.038, -0.135], 0.03, 0.72),
  ]);

  const upperTeeth = createTeethRow({
    arcPoints: [
      new THREE.Vector3(0.95, -0.055, -0.11),
      new THREE.Vector3(1.13, -0.048, -0.075),
      new THREE.Vector3(1.22, -0.044, 0),
      new THREE.Vector3(1.13, -0.048, 0.075),
      new THREE.Vector3(0.95, -0.055, 0.11),
    ],
    count: 14,
    toothLength: 0.026,
    toothRadius: 0.01,
    pointDir: new THREE.Vector3(0.15, -1, 0),
    inwardTilt: 0.18,
    taperEnds: true,
  });

  const lowerTeeth = createTeethRow({
    arcPoints: [
      new THREE.Vector3(0.95, -0.092, -0.095),
      new THREE.Vector3(1.12, -0.085, -0.065),
      new THREE.Vector3(1.19, -0.08, 0),
      new THREE.Vector3(1.12, -0.085, 0.065),
      new THREE.Vector3(0.95, -0.092, 0.095),
    ],
    count: 12,
    toothLength: 0.022,
    toothRadius: 0.0085,
    pointDir: new THREE.Vector3(0.15, 1, 0),
    inwardTilt: 0.18,
    taperEnds: true,
  });

  const skinSpec: SpeciesSkinSpec = {
    id: 'great-white',
    baseHex: '#4b5a69',
    bellyHex: '#edf2f5',
    pattern: 'shark',
    roughness: 0.34,
    clearcoat: 0.72,
    clearcoatRoughness: 0.22,
  };

  const group = new THREE.Group();
  group.add(new THREE.Mesh(mergedBody, createSpeciesMaterial(skinSpec, swim)));
  group.add(new THREE.Mesh(eyes, glossyEyeMat(swim, 0x05070c)));
  group.add(new THREE.Mesh(mergeCreatureParts([upperTeeth, lowerTeeth]), ivoryTeethMat(swim)));

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 2.55;
      group.rotation.y = Math.sin(t * 1.1) * 0.04;
    },
  };
}

/* ============================================================================
 * 2. GREEN SEA TURTLE (Chelonia mydas)
 * ============================================================================ */
export function buildSeaTurtle(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 2,
    amp: 0.24,
    freq: 1.5,
    xRange: [-0.95, 0.95],
    wingStart: 0.36,
  });

  // Domed teardrop carapace + tapered tail + distinct neck & rounded beak head
  const shellStations: Station[] = [
    { x: -0.78, y: -0.03, rx: 0.015, topH: 0.015, botH: 0.015 },
    { x: -0.62, y: 0.0, rx: 0.16, topH: 0.07, botH: 0.05 },
    { x: -0.32, y: 0.02, rx: 0.36, topH: 0.18, botH: 0.08, dorsalPower: 2.3, ventralPower: 3.1 },
    { x: 0.0, y: 0.03, rx: 0.42, topH: 0.23, botH: 0.1, dorsalPower: 2.25, ventralPower: 3.2 },
    { x: 0.32, y: 0.025, rx: 0.37, topH: 0.19, botH: 0.09, dorsalPower: 2.25, ventralPower: 3.0 },
    { x: 0.52, y: 0.01, rx: 0.2, topH: 0.1, botH: 0.065 },
    { x: 0.65, y: 0.02, rx: 0.095, topH: 0.078, botH: 0.065 }, // Muscular neck
    { x: 0.8, y: 0.045, rx: 0.105, topH: 0.095, botH: 0.078, dorsalPower: 2.1 }, // Cranium
    { x: 0.94, y: 0.03, rx: 0.055, topH: 0.055, botH: 0.048 }, // Beaked snout
  ];

  const body = createLoftedBody(shellStations, {
    xSegments: 96,
    radialSegments: 42,
    mouthCarve: { xStart: 0.84, xEnd: 0.94, depth: 0.018, widthFrac: 0.65 },
  });

  // Long sweeping wing-like fore-flippers (extend outside uWingStart=0.36 so they flap gracefully!)
  const [frontR, frontL] = createPairedFins(
    {
      outline: [
        [0.14, 0],
        [0.16, 0.24],
        [0.02, 0.56],
        [-0.24, 0.72],
        [-0.29, 0.66],
        [-0.14, 0.34],
        [-0.08, 0],
      ],
      thickness: 0.042,
      edgeRatio: 0.22,
      camber: -0.02,
      uvMap: () => [0.85, 0.72],
    },
    composeTransform({ pos: [0.34, -0.02, 0.34], rot: [Math.PI / 2 + 0.12, -0.18, 0] })
  );

  // Broad rear paddle flippers
  const [backR, backL] = createPairedFins(
    {
      outline: [
        [0.08, 0],
        [-0.06, 0.18],
        [-0.22, 0.3],
        [-0.28, 0.24],
        [-0.14, 0.08],
        [-0.06, 0],
      ],
      thickness: 0.028,
      edgeRatio: 0.25,
      uvMap: () => [0.82, 0.68],
    },
    composeTransform({ pos: [-0.46, -0.03, 0.18], rot: [Math.PI / 2 + 0.08, -0.35, 0] })
  );

  const merged = mergeCreatureParts([body, frontR, frontL, backR, backL]);
  const eyes = mergeCreatureParts([
    createEye([0.84, 0.068, 0.078], 0.024, 0.75),
    createEye([0.84, 0.068, -0.078], 0.024, 0.75),
  ]);

  const skinSpec: SpeciesSkinSpec = {
    id: 'sea-turtle',
    baseHex: '#46522e',
    bellyHex: '#cbb887',
    pattern: 'turtle',
    roughness: 0.44,
    clearcoat: 0.52,
    clearcoatRoughness: 0.32,
    bumpStrength: 2.2,
  };

  const group = new THREE.Group();
  group.add(new THREE.Mesh(merged, createSpeciesMaterial(skinSpec, swim)));
  group.add(new THREE.Mesh(eyes, glossyEyeMat(swim, 0x090b08)));

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 2.1;
      group.position.y += Math.sin(t * 2.1) * 0.0005;
      group.rotation.z = Math.sin(t * 1.2) * 0.03;
    },
  };
}

/* ============================================================================
 * 3. BOTTLENOSE DOLPHIN POD (Tursiops truncatus — 3 Dolphins)
 * ============================================================================ */
function createSingleDolphin(swim: SwimUniforms): THREE.Group {
  const stations: Station[] = [
    { x: -1.16, y: 0.0, rx: 0.02, topH: 0.022, botH: 0.022 },
    { x: -0.92, y: 0.0, rx: 0.045, topH: 0.058, botH: 0.055 },
    { x: -0.58, y: 0.01, rx: 0.095, topH: 0.11, botH: 0.1 },
    { x: -0.15, y: 0.025, rx: 0.175, topH: 0.195, botH: 0.18 },
    { x: 0.25, y: 0.03, rx: 0.19, topH: 0.215, botH: 0.19 },
    { x: 0.6, y: 0.035, rx: 0.16, topH: 0.185, botH: 0.15 },
    { x: 0.85, y: 0.042, rx: 0.125, topH: 0.15, botH: 0.115 }, // Rounded melon forehead
    { x: 0.96, y: -0.005, rx: 0.068, topH: 0.065, botH: 0.062 }, // Melon dip to beak
    { x: 1.18, y: -0.028, rx: 0.042, topH: 0.035, botH: 0.032 }, // Slender bottle rostrum
    { x: 1.28, y: -0.03, rx: 0.015, topH: 0.015, botH: 0.014 },
  ];

  const torso = createLoftedBody(stations, { xSegments: 96, radialSegments: 40 });

  // Falcate curved dolphin dorsal fin
  const dorsal = createFin({
    outline: [
      [0.16, 0],
      [0.02, 0.19],
      [-0.14, 0.26],
      [-0.18, 0.25],
      [-0.1, 0.1],
      [-0.15, 0],
    ],
    thickness: 0.034,
    transform: composeTransform({ pos: [0.08, 0.19, 0] }),
    uvMap: () => [0.48, 0.92],
  });

  // Curved pectoral flippers
  const [pecR, pecL] = createPairedFins(
    {
      outline: [
        [0.12, 0],
        [-0.02, 0.22],
        [-0.18, 0.34],
        [-0.23, 0.31],
        [-0.1, 0.13],
        [-0.08, 0],
      ],
      thickness: 0.028,
      camber: -0.015,
      uvMap: () => [0.65, 0.82],
    },
    composeTransform({ pos: [0.46, -0.09, 0.14], rot: [Math.PI / 2 + 0.34, -0.15, 0] })
  );

  // Horizontal tail flukes (two swept lobes along +/-Z)
  const [flukeR, flukeL] = createPairedFins(
    {
      outline: [
        [0.08, 0],
        [-0.06, 0.2],
        [-0.22, 0.32],
        [-0.26, 0.3],
        [-0.15, 0.12],
        [-0.09, 0],
      ],
      thickness: 0.024,
      uvMap: () => [0.06, 0.85],
    },
    composeTransform({ pos: [-1.1, 0.0, 0.01], rot: [Math.PI / 2, 0, 0] })
  );

  const merged = mergeCreatureParts([torso, dorsal, pecR, pecL, flukeR, flukeL]);
  const eyes = mergeCreatureParts([
    createEye([0.89, 0.025, 0.105], 0.02, 0.72),
    createEye([0.89, 0.025, -0.105], 0.02, 0.72),
  ]);

  const skinSpec: SpeciesSkinSpec = {
    id: 'dolphin-pod',
    baseHex: '#475c73',
    bellyHex: '#eef4f8',
    pattern: 'dolphin',
    roughness: 0.14,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    bumpStrength: 0.5,
  };

  const g = new THREE.Group();
  g.add(new THREE.Mesh(merged, createSpeciesMaterial(skinSpec, swim)));
  g.add(new THREE.Mesh(eyes, glossyEyeMat(swim, 0x05080d)));
  return g;
}

export function buildDolphinPod(): ProceduralCreature {
  const group = new THREE.Group();
  const swims: SwimUniforms[] = [];
  const offsets: Array<{ pos: [number, number, number]; scale: number; phase: number; rot: number }> = [
    { pos: [0.0, 0.08, 0.0], scale: 1.0, phase: 0.0, rot: 0.0 },
    { pos: [-0.65, -0.18, 0.62], scale: 0.86, phase: 2.1, rot: 0.06 },
    { pos: [-0.45, 0.24, -0.58], scale: 0.8, phase: 4.2, rot: -0.05 },
  ];

  for (const cfg of offsets) {
    const sw = createSwimUniforms({
      mode: 1,
      amp: 0.16,
      freq: 3.6,
      phase: cfg.phase,
      xRange: [-1.36, 1.28],
    });
    swims.push(sw);
    const d = createSingleDolphin(sw);
    d.position.set(...cfg.pos);
    d.scale.setScalar(cfg.scale);
    d.rotation.y = cfg.rot;
    group.add(d);
  }

  return {
    group,
    swim: swims,
    update: (t) => {
      for (const sw of swims) {
        sw.uTime.value = t * 3.4;
      }
      group.position.y += Math.sin(t * 1.4) * 0.0004;
    },
  };
}

/* ============================================================================
 * 4. ATLANTIC BLUEFIN TUNA SCHOOL (Thunnus thynnus — 11 Fish)
 * ============================================================================ */
function buildTunaGeometry(): { body: THREE.BufferGeometry; eyes: THREE.BufferGeometry } {
  const stations: Station[] = [
    { x: -1.04, y: 0.0, rx: 0.015, topH: 0.02, botH: 0.02 },
    { x: -0.82, y: 0.0, rx: 0.032, topH: 0.038, botH: 0.038 }, // Narrow muscular peduncle
    { x: -0.52, y: 0.0, rx: 0.075, topH: 0.11, botH: 0.105 },
    { x: -0.1, y: 0.0, rx: 0.145, topH: 0.22, botH: 0.21, dorsalPower: 2.0, ventralPower: 2.1 },
    { x: 0.34, y: 0.005, rx: 0.175, topH: 0.26, botH: 0.25 },
    { x: 0.68, y: 0.008, rx: 0.145, topH: 0.2, botH: 0.19 },
    { x: 0.94, y: 0.0, rx: 0.07, topH: 0.095, botH: 0.09 },
    { x: 1.06, y: 0.0, rx: 0.014, topH: 0.018, botH: 0.018 },
  ];

  const torso = createLoftedBody(stations, { xSegments: 72, radialSegments: 32 });

  const dorsal1 = createFin({
    outline: [
      [0.14, 0],
      [0.02, 0.2],
      [-0.08, 0.24],
      [-0.12, 0.04],
      [-0.16, 0],
    ],
    thickness: 0.022,
    transform: composeTransform({ pos: [0.16, 0.22, 0] }),
    uvMap: () => [0.5, 0.94],
  });

  const dorsal2 = createFin({
    outline: [
      [0.08, 0],
      [-0.04, 0.17],
      [-0.11, 0.16],
      [-0.08, 0],
    ],
    thickness: 0.018,
    transform: composeTransform({ pos: [-0.24, 0.16, 0] }),
    uvMap: () => [0.22, 0.04], // Yellow finlet region!
  });

  const anal = createFin({
    outline: [
      [0.08, 0],
      [-0.04, 0.16],
      [-0.11, 0.15],
      [-0.08, 0],
    ],
    thickness: 0.018,
    transform: composeTransform({ pos: [-0.26, -0.15, 0], rot: [Math.PI, 0, 0] }),
    uvMap: () => [0.22, 0.04],
  });

  // Yellow dorsal/ventral peduncle finlets
  const finlets: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const fx = -0.42 - k * 0.075;
    finlets.push(
      createFin({
        outline: [
          [0.02, 0],
          [-0.01, 0.045],
          [-0.035, 0.04],
          [-0.025, 0],
        ],
        thickness: 0.008,
        transform: composeTransform({ pos: [fx, 0.07 - k * 0.006, 0] }),
        uvMap: () => [0.18, 0.04],
      }),
      createFin({
        outline: [
          [0.02, 0],
          [-0.01, 0.045],
          [-0.035, 0.04],
          [-0.025, 0],
        ],
        thickness: 0.008,
        transform: composeTransform({ pos: [fx, -0.07 + k * 0.006, 0], rot: [Math.PI, 0, 0] }),
        uvMap: () => [0.18, 0.04],
      })
    );
  }

  const [pecR, pecL] = createPairedFins(
    {
      outline: [
        [0.1, 0],
        [-0.04, 0.22],
        [-0.16, 0.34],
        [-0.2, 0.32],
        [-0.08, 0.1],
        [-0.06, 0],
      ],
      thickness: 0.018,
      uvMap: () => [0.65, 0.72],
    },
    composeTransform({ pos: [0.46, -0.04, 0.14], rot: [Math.PI / 2 + 0.45, -0.1, 0] })
  );

  // Sharp crescent lunate caudal fin
  const tailUp = createFin({
    outline: [
      [0.05, 0],
      [-0.12, 0.22],
      [-0.28, 0.42],
      [-0.33, 0.4],
      [-0.2, 0.16],
      [-0.07, 0],
    ],
    thickness: 0.02,
    transform: composeTransform({ pos: [-1.01, 0.0, 0] }),
    uvMap: () => [0.05, 0.85],
  });
  const tailDown = createFin({
    outline: [
      [0.05, 0],
      [-0.12, 0.22],
      [-0.28, 0.42],
      [-0.33, 0.4],
      [-0.2, 0.16],
      [-0.07, 0],
    ],
    thickness: 0.02,
    transform: composeTransform({ pos: [-1.01, 0.0, 0], rot: [Math.PI, 0, 0] }),
    uvMap: () => [0.05, 0.85],
  });

  const body = mergeCreatureParts([
    torso,
    dorsal1,
    dorsal2,
    anal,
    pecR,
    pecL,
    tailUp,
    tailDown,
    ...finlets,
  ]);
  const eyes = mergeCreatureParts([
    createEye([0.84, 0.025, 0.095], 0.024, 0.7),
    createEye([0.84, 0.025, -0.095], 0.024, 0.7),
  ]);
  return { body, eyes };
}

export function buildTunaSchool(): ProceduralCreature {
  const group = new THREE.Group();
  const { body, eyes } = buildTunaGeometry();
  const swims: SwimUniforms[] = [];

  const skinSpec: SpeciesSkinSpec = {
    id: 'tuna-school',
    baseHex: '#183d62',
    bellyHex: '#e4eef6',
    pattern: 'tuna',
    roughness: 0.2,
    metalness: 0.28,
    clearcoat: 0.88,
    clearcoatRoughness: 0.12,
  };

  const count = 11;
  const members: Array<{ holder: THREE.Group; basePos: THREE.Vector3; speed: number; phase: number }> = [];

  for (let i = 0; i < count; i++) {
    const ring = i === 0 ? 0 : i < 5 ? 1 : 2;
    const ang = (i * 2.39996) % (Math.PI * 2);
    const radius = ring === 0 ? 0 : ring === 1 ? 0.55 : 1.05;
    const bx = (ring === 0 ? 0.45 : -ring * 0.35) + Math.cos(ang) * 0.3;
    const by = Math.sin(ang * 1.3) * 0.32 * (ring * 0.55);
    const bz = Math.sin(ang) * radius * 0.78;
    const sc = 0.46 + (i % 3) * 0.05;

    const sw = createSwimUniforms({
      mode: 0,
      amp: 0.12,
      freq: 4.2,
      phase: i * 1.15,
      xRange: [-1.34, 1.06],
    });
    swims.push(sw);

    const holder = new THREE.Group();
    holder.add(new THREE.Mesh(body, createSpeciesMaterial(skinSpec, sw)));
    holder.add(new THREE.Mesh(eyes, glossyEyeMat(sw, 0x060910)));
    holder.position.set(bx, by, bz);
    holder.scale.setScalar(sc);
    group.add(holder);
    members.push({ holder, basePos: new THREE.Vector3(bx, by, bz), speed: 4.8 + (i % 4) * 0.45, phase: i * 0.9 });
  }

  return {
    group,
    swim: swims,
    update: (t) => {
      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        swims[i].uTime.value = t * m.speed;
        const turn = Math.sin(t*.76 + m.basePos.x*.75);
        m.holder.rotation.y = turn*.24 + Math.cos(m.phase+t)*.06;
        m.holder.position.z = m.basePos.z + turn*0.33;
        m.holder.position.x = m.basePos.x + Math.sin(t*.83+m.phase)*.14;
        m.holder.position.y = m.basePos.y + Math.sin(t * 1.6 + m.phase) * 0.05;
      }
    },
  };
}

/* ============================================================================
 * 5. GIANT MANTA RAY (Mobula birostris)
 * ============================================================================ */
export function buildMantaRay(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 2,
    amp: 0.32,
    freq: 1.85,
    xRange: [-1.1, 1.65],
    wingStart: 0.18,
  });

  // Central diamond flattened disc + cephalic mouth cavity + whip tail
  const discStations: Station[] = [
    { x: -1.45, y: -0.02, rx: 0.008, topH: 0.008, botH: 0.008 }, // Whip tail tip
    { x: -0.9, y: -0.01, rx: 0.022, topH: 0.02, botH: 0.02 },
    { x: -0.48, y: 0.0, rx: 0.14, topH: 0.06, botH: 0.05 },
    { x: -0.22, y: 0.01, rx: 0.45, topH: 0.11, botH: 0.09, dorsalPower: 2.3, ventralPower: 2.4 },
    { x: 0.05, y: 0.02, rx: 0.72, topH: 0.14, botH: 0.12 },
    { x: 0.32, y: 0.025, rx: 0.66, topH: 0.145, botH: 0.125 },
    { x: 0.56, y: 0.02, rx: 0.42, topH: 0.115, botH: 0.1 },
    { x: 0.74, y: 0.01, rx: 0.25, topH: 0.075, botH: 0.065, dorsalPower: 2.8, ventralPower: 2.8 }, // Wide flat front filter head
    { x: 0.8, y: 0.008, rx: 0.16, topH: 0.032, botH: 0.028 },
  ];

  const centralDisc = createLoftedBody(discStations, {
    xSegments: 84,
    radialSegments: 40,
    mouthCarve: { xStart: 0.62, xEnd: 0.8, depth: 0.048, widthFrac: 0.85 },
  });

  // Vast sweeping pectoral wing airfoils
  const [wingR, wingL] = createPairedFins(
    {
      outline: [
        [0.44, 0],
        [0.14, 0.58],
        [-0.24, 1.04],
        [-0.4, 1.12],
        [-0.44, 0.84],
        [-0.3, 0.38],
        [-0.38, 0],
      ],
      thickness: 0.08,
      edgeRatio: 0.1,
      curveSegments: 36,
      uvMap: (p) => {
        const u = THREE.MathUtils.clamp((p.x + 0.6) / 1.4, 0.08, 0.92);
        // Top wing surface charcoal-black, underside bright white
        const v = p.y >= 0.0 ? 0.84 : 0.16;
        return [u, v];
      },
    },
    composeTransform({ pos: [0.14, 0.02, 0.52], rot: [Math.PI / 2, 0, 0] })
  );

  // Two forward curled cephalic lobes framing the wide mouth
  const [lobeR, lobeL] = createPairedFins(
    {
      outline: [
        [0.06, 0],
        [0.18, 0.16],
        [0.16, 0.28],
        [0.04, 0.24],
        [-0.04, 0.08],
      ],
      thickness: 0.036,
      edgeRatio: 0.22,
      uvMap: () => [0.9, 0.82],
    },
    composeTransform({ pos: [0.74, 0.0, 0.22], rot: [0.25, -Math.PI / 2 + 0.15, -Math.PI / 2] })
  );

  const merged = mergeCreatureParts([centralDisc, wingR, wingL, lobeR, lobeL]);
  const eyes = mergeCreatureParts([
    createEye([0.74, 0.03, 0.25], 0.026, 0.72),
    createEye([0.74, 0.03, -0.25], 0.026, 0.72),
  ]);

  const skinSpec: SpeciesSkinSpec = {
    id: 'manta-ray',
    baseHex: '#181e28',
    bellyHex: '#e8eff4',
    pattern: 'manta',
    roughness: 0.28,
    clearcoat: 0.78,
    clearcoatRoughness: 0.18,
  };

  const group = new THREE.Group();
  group.add(new THREE.Mesh(merged, createSpeciesMaterial(skinSpec, swim)));
  group.add(new THREE.Mesh(eyes, glossyEyeMat(swim, 0x06080d)));

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 1.95;
      group.position.y += Math.sin(t * 1.95 + 0.8) * 0.0006;
    },
  };
}

/* ============================================================================
 * 6. MOON JELLYFISH (Aurelia aurita)
 * ============================================================================ */
export function buildMoonJellyfish(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 3,
    amp: 0.1,
    freq: 2.8,
    xRange: [-0.95, 0.36],
    wingStart: 0.0,
  });

  // Shallow scalloped gelatinous bell built via LatheGeometry (double-walled outer + inner subumbrella)
  const bellPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const r = Math.sin(t * Math.PI * 0.52) * 0.62;
    const y = Math.cos(t * Math.PI * 0.5) * 0.36;
    bellPts.push(new THREE.Vector2(r, y));
  }
  // Curve neatly under rim into subumbrella cavity
  for (let i = 18; i >= 0; i--) {
    const t = i / 18;
    const r = Math.sin(t * Math.PI * 0.5) * 0.56;
    const y = Math.cos(t * Math.PI * 0.5) * 0.27 - 0.02;
    bellPts.push(new THREE.Vector2(r, y));
  }
  const bellGeo = new THREE.LatheGeometry(bellPts, 48);

  // Scallop bell margin lightly (8 marginal rhopalia notches)
  const bPos = bellGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const y = bPos.getY(i);
    const z = bPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.35 && y < 0.1) {
      const ang = Math.atan2(z, x);
      const scallop = Math.cos(ang * 8) * 0.018 * ((r - 0.35) / 0.28);
      bPos.setY(i, y + scallop);
    }
  }
  bellGeo.computeVertexNormals();

  // 4 frilled central oral arms
  const armParts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 7; s++) {
      const frac = s / 7;
      const rad = 0.06 + frac * 0.09 + Math.sin(frac * 9 + k) * 0.025;
      pts.push(
        new THREE.Vector3(
          Math.cos(ang + frac * 0.6) * rad,
          0.1 - frac * 0.72,
          Math.sin(ang + frac * 0.6) * rad
        )
      );
    }
    armParts.push(
      createTentacle({
        points: pts,
        baseRadius: 0.038,
        tipRadius: 0.008,
        tubularSegments: 26,
        radialSegments: 10,
      })
    );
  }

  // Ring of 28 delicate hair-like marginal tentacles hanging from bell rim
  for (let k = 0; k < 28; k++) {
    const ang = (k / 28) * Math.PI * 2;
    const rimR = 0.59;
    const len = 0.42 + (k % 3) * 0.12;
    const pts = [
      new THREE.Vector3(Math.cos(ang) * rimR, 0.01, Math.sin(ang) * rimR),
      new THREE.Vector3(Math.cos(ang) * (rimR + 0.04), -len * 0.35, Math.sin(ang) * (rimR + 0.04)),
      new THREE.Vector3(Math.cos(ang) * (rimR - 0.02), -len * 0.7, Math.sin(ang) * (rimR - 0.02)),
      new THREE.Vector3(Math.cos(ang) * (rimR + 0.02), -len, Math.sin(ang) * (rimR + 0.02)),
    ];
    armParts.push(
      createTentacle({
        points: pts,
        baseRadius: 0.0045,
        tipRadius: 0.001,
        tubularSegments: 14,
        radialSegments: 6,
      })
    );
  }

  const bellSkin: SpeciesSkinSpec = {
    id: 'moon-jellyfish',
    baseHex: '#9ac6f5',
    bellyHex: '#cfe6ff',
    pattern: 'jelly-moon',
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transmission: 0.62,
    opacity: 0.68,
    emissiveHex: '#9c78f5',
    emissiveIntensity: 0.65,
  };

  const bellMat = createSpeciesMaterial(bellSkin, swim, {
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const tentMat = makeSwimMaterial(
    {
      color: 0xc2dfff,
      roughness: 0.16,
      transparent: true,
      opacity: 0.52,
      emissive: 0x769ce8,
      emissiveIntensity: 0.35,
      depthWrite: false,
    },
    swim
  );

  // 4 glowing horseshoe gonads tucked clearly inside the dome
  const gonads: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2;
    const ring = new THREE.TorusGeometry(0.068, 0.016, 10, 20, Math.PI * 1.45);
    ring.rotateX(Math.PI / 2);
    ring.rotateY(ang + Math.PI);
    ring.translate(Math.cos(ang) * 0.14, 0.21, Math.sin(ang) * 0.14);
    gonads.push(ring);
  }

  const gonadMat = makeSwimMaterial(
    {
      color: 0xe39be8,
      emissive: 0xc86ce0,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    },
    swim
  );

  const group = new THREE.Group();
  group.add(new THREE.Mesh(bellGeo, bellMat));
  group.add(new THREE.Mesh(mergeCreatureParts(gonads), gonadMat));
  group.add(new THREE.Mesh(mergeCreatureParts(armParts), tentMat));
  group.rotation.z = -0.18;

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 2.2;
    },
  };
}

/* ============================================================================
 * 7. LANTERNFISH SCHOOL (Myctophidae — 14 Fish)
 * ============================================================================ */
function buildLanternfishGeometries() {
  const stations: Station[] = [
    { x: -0.92, y: 0.0, rx: 0.012, topH: 0.025, botH: 0.025 },
    { x: -0.68, y: 0.0, rx: 0.032, topH: 0.06, botH: 0.055 },
    { x: -0.3, y: 0.0, rx: 0.068, topH: 0.115, botH: 0.11 },
    { x: 0.15, y: 0.005, rx: 0.105, topH: 0.16, botH: 0.155 },
    { x: 0.56, y: 0.008, rx: 0.115, topH: 0.165, botH: 0.155 },
    { x: 0.82, y: 0.0, rx: 0.095, topH: 0.13, botH: 0.125 },
    { x: 0.96, y: -0.005, rx: 0.038, topH: 0.055, botH: 0.05 }, // Blunt stubby snout
  ];

  const torso = createLoftedBody(stations, { xSegments: 56, radialSegments: 28 });

  const dorsal = createFin({
    outline: [
      [0.14, 0],
      [-0.02, 0.24],
      [-0.14, 0.18],
      [-0.15, 0],
    ],
    thickness: 0.012,
    transform: composeTransform({ pos: [0.18, 0.14, 0] }),
  });

  const anal = createFin({
    outline: [
      [0.1, 0],
      [-0.04, 0.19],
      [-0.14, 0.12],
      [-0.12, 0],
    ],
    thickness: 0.012,
    transform: composeTransform({ pos: [-0.24, -0.1, 0], rot: [Math.PI, 0, 0] }),
  });

  const [pecR, pecL] = createPairedFins(
    {
      outline: [
        [0.06, 0],
        [-0.06, 0.18],
        [-0.16, 0.2],
        [-0.1, 0.06],
        [-0.05, 0],
      ],
      thickness: 0.01,
    },
    composeTransform({ pos: [0.46, -0.04, 0.1], rot: [Math.PI / 2 + 0.4, -0.15, 0] })
  );

  // Forked tail
  const tailUp = createFin({
    outline: [
      [0.04, 0],
      [-0.14, 0.22],
      [-0.24, 0.24],
      [-0.16, 0.08],
      [-0.06, 0],
    ],
    thickness: 0.01,
    transform: composeTransform({ pos: [-0.89, 0, 0] }),
  });
  const tailDown = createFin({
    outline: [
      [0.04, 0],
      [-0.14, 0.22],
      [-0.24, 0.24],
      [-0.16, 0.08],
      [-0.06, 0],
    ],
    thickness: 0.01,
    transform: composeTransform({ pos: [-0.89, 0, 0], rot: [Math.PI, 0, 0] }),
  });

  // Oversized glowing silver/iridescent mesopelagic eyes!
  const eyes = mergeCreatureParts([
    createEye([0.78, 0.015, 0.085], 0.056, 0.58),
    createEye([0.78, 0.015, -0.085], 0.056, 0.58),
  ]);
  const pupils = mergeCreatureParts([
    createEye([0.785, 0.015, 0.108], 0.032, 0.55),
    createEye([0.785, 0.015, -0.108], 0.032, 0.55),
  ]);

  const fins = mergeCreatureParts([dorsal, anal, pecR, pecL, tailUp, tailDown]);
  return { torso, fins, eyes, pupils };
}

export function buildLanternfishSchool(): ProceduralCreature {
  const group = new THREE.Group();
  const { torso, fins, eyes, pupils } = buildLanternfishGeometries();
  const swims: SwimUniforms[] = [];

  const skinSpec: SpeciesSkinSpec = {
    id: 'lanternfish',
    baseHex: '#253152',
    bellyHex: '#9ea8bf',
    pattern: 'lanternfish',
    roughness: 0.22,
    metalness: 0.42,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    emissiveHex: '#5ce6ff',
    emissiveIntensity: 1.5,
  };

  const count = 14;
  const members: Array<{ holder: THREE.Group; base: THREE.Vector3; phase: number; speed: number }> = [];

  for (let i = 0; i < count; i++) {
    const sw = createSwimUniforms({
      mode: 0,
      amp: 0.11,
      freq: 4.4,
      phase: i * 1.4,
      xRange: [-1.14, 0.96],
    });
    swims.push(sw);

    const holder = new THREE.Group();
    holder.add(new THREE.Mesh(torso, createSpeciesMaterial(skinSpec, sw)));
    holder.add(
      new THREE.Mesh(
        fins,
        makeSwimMaterial(
          {
            color: 0xaac4e2,
            transparent: true,
            opacity: 0.45,
            roughness: 0.18,
            depthWrite: false,
          },
          sw
        )
      )
    );
    holder.add(
      new THREE.Mesh(
        eyes,
        makeSwimMaterial(
          { color: 0xd0e2f8, metalness: 0.72, roughness: 0.08, clearcoat: 1.0 },
          sw
        )
      )
    );
    holder.add(new THREE.Mesh(pupils, glossyEyeMat(sw, 0x04060c)));

    const ang = (i * 2.39996) % (Math.PI * 2);
    const ring = i < 2 ? 0.2 : i < 7 ? 0.52 : 0.92;
    const bx = ((i % 5) - 2) * 0.28 + Math.cos(ang) * 0.18;
    const by = Math.sin(ang * 1.7) * 0.34;
    const bz = Math.sin(ang) * ring;

    holder.position.set(bx, by, bz);
    holder.scale.setScalar(0.32 + (i % 3) * 0.035);
    group.add(holder);
    members.push({ holder, base: new THREE.Vector3(bx, by, bz), phase: i * 0.85, speed: 5.2 + (i % 4) * 0.4 });
  }

  return {
    group,
    swim: swims,
    update: (t) => {
      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        swims[i].uTime.value = t * m.speed;
        const turn = Math.sin(t*.76 + m.base.x*.75);
        m.holder.rotation.y = turn*.24 + Math.cos(m.phase+t)*.06;
        m.holder.position.z = m.base.z + turn*0.21;
        m.holder.position.x = m.base.x + Math.sin(t*.83+m.phase)*.14;
        m.holder.position.y = m.base.y + Math.sin(t * 1.8 + m.phase) * 0.04;
      }
    },
  };
}

/* ============================================================================
 * 8. SPERM WHALE (Physeter macrocephalus)
 * ============================================================================ */
export function buildSpermWhale(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 1,
    amp: 0.14,
    freq: 3.1,
    xRange: [-1.52, 1.38],
  });

  // Iconic boxy barrel-headed profile + slender underslung jaw!
  const stations: Station[] = [
    { x: -1.28, y: 0.0, rx: 0.025, topH: 0.032, botH: 0.03 },
    { x: -1.0, y: 0.0, rx: 0.06, topH: 0.085, botH: 0.078 },
    { x: -0.62, y: 0.01, rx: 0.125, topH: 0.155, botH: 0.135, ridgeTop: 0.18 }, // Dorsal knuckle hump
    { x: -0.2, y: 0.015, rx: 0.22, topH: 0.23, botH: 0.21, ridgeTop: 0.16 }, // Humped dorsal ridge
    { x: 0.25, y: 0.02, rx: 0.27, topH: 0.28, botH: 0.26, dorsalPower: 2.3, ventralPower: 2.1 },
    { x: 0.65, y: 0.04, rx: 0.255, topH: 0.285, botH: 0.23, dorsalPower: 2.55, ventralPower: 2.0 },
    { x: 1.05, y: 0.06, rx: 0.22, topH: 0.26, botH: 0.175, dorsalPower: 2.75, ventralPower: 1.9 },
    { x: 1.3, y: 0.07, rx: 0.185, topH: 0.225, botH: 0.145, dorsalPower: 2.9, ventralPower: 1.8 },
    { x: 1.37, y: 0.075, rx: 0.1, topH: 0.13, botH: 0.09, dorsalPower: 2.9 }, // Blunt squared spermaceti brow
  ];

  const body = createLoftedBody(stations, { xSegments: 108, radialSegments: 44 });

  // Slender recessed lower jaw tapering forward beneath the head
  const jawStations: Station[] = [
    { x: 0.68, y: -0.16, rx: 0.11, topH: 0.045, botH: 0.055 },
    { x: 0.96, y: -0.155, rx: 0.065, topH: 0.036, botH: 0.042 },
    { x: 1.24, y: -0.14, rx: 0.032, topH: 0.024, botH: 0.026 },
    { x: 1.32, y: -0.135, rx: 0.015, topH: 0.012, botH: 0.012 },
  ];
  const jaw = createLoftedBody(jawStations, { xSegments: 32, radialSegments: 20 });

  // Small stubby paddle pectoral flippers
  const [pecR, pecL] = createPairedFins(
    {
      outline: [
        [0.09, 0],
        [0.05, 0.14],
        [-0.08, 0.23],
        [-0.15, 0.19],
        [-0.1, 0.07],
        [-0.06, 0],
      ],
      thickness: 0.034,
      uvMap: () => [0.55, 0.3],
    },
    composeTransform({ pos: [0.56, -0.16, 0.22], rot: [Math.PI / 2 + 0.3, -0.15, 0] })
  );

  // Broad horizontal triangular tail flukes
  const [flukeR, flukeL] = createPairedFins(
    {
      outline: [
        [0.09, 0],
        [-0.05, 0.26],
        [-0.2, 0.42],
        [-0.24, 0.39],
        [-0.15, 0.14],
        [-0.1, 0],
      ],
      thickness: 0.028,
      uvMap: () => [0.05, 0.5],
    },
    composeTransform({ pos: [-1.22, 0.0, 0.01], rot: [Math.PI / 2, 0, 0] })
  );

  // Lower jaw conical ivory teeth
  const teeth = createTeethRow({
    arcPoints: [
      new THREE.Vector3(0.84, -0.12, -0.045),
      new THREE.Vector3(1.18, -0.115, -0.02),
      new THREE.Vector3(1.27, -0.112, 0),
      new THREE.Vector3(1.18, -0.115, 0.02),
      new THREE.Vector3(0.84, -0.12, 0.045),
    ],
    count: 14,
    toothLength: 0.022,
    toothRadius: 0.008,
    pointDir: new THREE.Vector3(0, 1, 0),
    inwardTilt: 0.05,
  });

  const merged = mergeCreatureParts([body, jaw, pecR, pecL, flukeR, flukeL]);
  const eyes = mergeCreatureParts([
    createEye([0.82, -0.04, 0.235], 0.025, 0.72),
    createEye([0.82, -0.04, -0.235], 0.025, 0.72),
  ]);

  const skinSpec: SpeciesSkinSpec = {
    id: 'sperm-whale',
    baseHex: '#39434f',
    bellyHex: '#48525f',
    pattern: 'whale',
    roughness: 0.56,
    clearcoat: 0.42,
    clearcoatRoughness: 0.38,
    bumpStrength: 2.1,
  };

  const group = new THREE.Group();
  group.add(new THREE.Mesh(merged, createSpeciesMaterial(skinSpec, swim)));
  group.add(new THREE.Mesh(eyes, glossyEyeMat(swim, 0x05070a)));
  group.add(new THREE.Mesh(teeth, ivoryTeethMat(swim)));

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 1.9;
    },
  };
}

/* ============================================================================
 * 9. GIANT SQUID (Architeuthis dux)
 * ============================================================================ */
export function buildGiantSquid(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 0,
    amp: 0.14,
    freq: 3.5,
    xRange: [-1.45, 1.3],
  });

  // Streamlined mantle (-X pointed tip to collar at +0.25) + Muscular Head (+0.25..+0.55)
  const mantleStations: Station[] = [
    { x: -1.12, y: 0.0, rx: 0.012, topH: 0.012, botH: 0.012 },
    { x: -0.82, y: 0.0, rx: 0.075, topH: 0.072, botH: 0.072 },
    { x: -0.35, y: 0.0, rx: 0.17, topH: 0.165, botH: 0.165 },
    { x: 0.08, y: 0.0, rx: 0.185, topH: 0.18, botH: 0.18 },
    { x: 0.24, y: 0.0, rx: 0.155, topH: 0.15, botH: 0.15 }, // Mantle collar lip
    { x: 0.3, y: 0.0, rx: 0.125, topH: 0.12, botH: 0.12 }, // Neck constriction
    { x: 0.44, y: 0.0, rx: 0.155, topH: 0.135, botH: 0.135 }, // Broad head / eye socket
    { x: 0.56, y: 0.0, rx: 0.125, topH: 0.115, botH: 0.115 }, // Crown of arms
    { x: 0.62, y: 0.0, rx: 0.06, topH: 0.06, botH: 0.06 },
  ];

  const mantle = createLoftedBody(mantleStations, { xSegments: 84, radialSegments: 36 });

  // Diamond-heart caudal mantle fins near posterior apex
  const [finR, finL] = createPairedFins(
    {
      outline: [
        [0.14, 0],
        [-0.02, 0.2],
        [-0.22, 0.24],
        [-0.28, 0.1],
        [-0.2, 0],
      ],
      thickness: 0.024,
      uvMap: () => [0.15, 0.8],
    },
    composeTransform({ pos: [-0.88, 0.0, 0.05], rot: [Math.PI / 2, 0, 0] })
  );

  // 8 thick muscular feeding arms flowing forward (+X) with natural graceful S-curves
  const parts: THREE.BufferGeometry[] = [mantle, finR, finL];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const baseR = 0.085;
    const len = 0.72 + (i % 2) * 0.1;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 6; s++) {
      const f = s / 6;
      const rad = baseR * (1 - f * 0.55) + Math.sin(f * 3.5 + i) * 0.035;
      pts.push(
        new THREE.Vector3(
          0.56 + f * len,
          Math.sin(ang) * rad + Math.sin(f * 4 + i) * 0.03,
          Math.cos(ang) * rad + Math.cos(f * 3 + i) * 0.025
        )
      );
    }
    parts.push(
      createTentacle({
        points: pts,
        baseRadius: 0.034,
        tipRadius: 0.005,
        tubularSegments: 22,
        radialSegments: 10,
        suckerNodes: 10,
      })
    );
  }

  // 2 Iconic ultra-long feeding tentacles ending in slightly flared clubs!
  for (const side of [-1, 1]) {
    const pts = [
      new THREE.Vector3(0.56, -0.02, side * 0.055),
      new THREE.Vector3(0.86, -0.035, side * 0.11),
      new THREE.Vector3(1.18, 0.02, side * 0.09),
      new THREE.Vector3(1.48, 0.04, side * 0.15),
      new THREE.Vector3(1.72, 0.01, side * 0.08),
    ];
    parts.push(
      createTentacle({
        points: pts,
        baseRadius: 0.018,
        tipRadius: 0.024,
        tubularSegments: 32,
        radialSegments: 10,
        taperPower: 0.4,
      })
    );
  }

  const merged = mergeCreatureParts(parts);
  // Dinner-plate huge glowing amber-rimmed squid eyes
  const eyeRing = mergeCreatureParts([
    createEye([0.45, 0.01, 0.14], 0.068, 0.62),
    createEye([0.45, 0.01, -0.14], 0.068, 0.62),
  ]);
  const pupils = mergeCreatureParts([
    createEye([0.455, 0.01, 0.165], 0.038, 0.6),
    createEye([0.455, 0.01, -0.165], 0.038, 0.6),
  ]);

  const skinSpec: SpeciesSkinSpec = {
    id: 'giant-squid',
    baseHex: '#9c2d23',
    bellyHex: '#d87f6e',
    pattern: 'squid-giant',
    roughness: 0.26,
    clearcoat: 0.82,
    clearcoatRoughness: 0.15,
  };

  const group = new THREE.Group();
  group.add(new THREE.Mesh(merged, createSpeciesMaterial(skinSpec, swim)));
  group.add(
    new THREE.Mesh(
      eyeRing,
      makeSwimMaterial({ color: 0xe6e0d4, roughness: 0.12, clearcoat: 1.0 }, swim)
    )
  );
  group.add(new THREE.Mesh(pupils, glossyEyeMat(swim, 0x05070c)));

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 2.3;
    },
  };
}
