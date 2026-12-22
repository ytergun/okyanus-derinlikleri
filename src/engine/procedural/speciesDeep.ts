import * as THREE from 'three';
import { createLoftedBody, Station } from './bodyLoft';
import { composeTransform, createFin, createPairedFins } from './fins';
import { createEye, createTeethRow, createTentacle, mergeCreatureParts } from './parts';
import { createSpeciesMaterial, SpeciesSkinSpec } from './skins';
import { createSwimUniforms, makeSwimMaterial } from './swimMaterial';
import { glossyEyeMat, ivoryTeethMat, ProceduralCreature } from './speciesPelagic';

/* ============================================================================
 * 10. VAMPIRE SQUID (Vampyroteuthis infernalis)
 * ============================================================================ */
export function buildVampireSquid(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 0,
    amp: 0.12,
    freq: 3.1,
    xRange: [-0.95, 0.95],
  });

  // Plump rounded maroon velvet mantle
  const mantleStations: Station[] = [
    { x: -0.72, y: 0.0, rx: 0.025, topH: 0.025, botH: 0.025 },
    { x: -0.48, y: 0.0, rx: 0.16, topH: 0.155, botH: 0.155 },
    { x: -0.1, y: 0.0, rx: 0.24, topH: 0.23, botH: 0.225 },
    { x: 0.24, y: 0.0, rx: 0.21, topH: 0.2, botH: 0.195 },
    { x: 0.42, y: 0.0, rx: 0.16, topH: 0.155, botH: 0.155 },
  ];
  const mantle = createLoftedBody(mantleStations, { xSegments: 72, radialSegments: 36 });

  // Paddle-like ear fins near posterior mantle
  const [earR, earL] = createPairedFins(
    {
      outline: [
        [0.09, 0],
        [0.04, 0.22],
        [-0.08, 0.28],
        [-0.14, 0.18],
        [-0.09, 0],
      ],
      thickness: 0.022,
      uvMap: () => [0.22, 0.7],
    },
    composeTransform({ pos: [-0.42, 0.08, 0.12], rot: [Math.PI / 2 - 0.35, -0.1, 0] })
  );

  // Scalloped dark umbrella cloak web draping between the 8 arms!
  const webPts: THREE.Vector2[] = [
    new THREE.Vector2(0.14, 0.34),
    new THREE.Vector2(0.24, 0.54),
    new THREE.Vector2(0.36, 0.74),
    new THREE.Vector2(0.42, 0.88),
    new THREE.Vector2(0.39, 0.87),
    new THREE.Vector2(0.22, 0.54),
    new THREE.Vector2(0.12, 0.34),
  ];
  const cloakWeb = new THREE.LatheGeometry(webPts, 48);
  cloakWeb.rotateZ(-Math.PI / 2);
  // Scallop the trailing edge deeply between each of the 8 arms
  const cwPos = cloakWeb.attributes.position;
  for (let i = 0; i < cwPos.count; i++) {
    const x = cwPos.getX(i);
    const y = cwPos.getY(i);
    const z = cwPos.getZ(i);
    if (x > 0.45) {
      const ang = Math.atan2(y, z);
      const t = THREE.MathUtils.clamp((x - 0.45) / 0.43, 0, 1);
      // Dip inward between the 8 arm rays (0 at arm, -0.22 midway between arms)
      const betweenArms = 0.5 - 0.5 * Math.cos(ang * 8);
      cwPos.setX(i, x - t * t * betweenArms * 0.24);
      const scaleOut = 1 + t * (0.14 * (1 - betweenArms) - 0.1 * betweenArms);
      cwPos.setY(i, y * scaleOut);
      cwPos.setZ(i, z * scaleOut);
    }
  }
  cloakWeb.computeVertexNormals();

  // 8 webbed arm ribs + subtle interior fleshy cirri filaments
  const armParts: THREE.BufferGeometry[] = [mantle, earR, earL, cloakWeb];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const pts = [
      new THREE.Vector3(0.34, Math.sin(ang) * 0.14, Math.cos(ang) * 0.14),
      new THREE.Vector3(0.62, Math.sin(ang) * 0.29, Math.cos(ang) * 0.29),
      new THREE.Vector3(0.88, Math.sin(ang) * 0.43, Math.cos(ang) * 0.43),
      new THREE.Vector3(1.04, Math.sin(ang) * 0.41, Math.cos(ang) * 0.41),
    ];
    armParts.push(
      createTentacle({
        points: pts,
        baseRadius: 0.032,
        tipRadius: 0.006,
        tubularSegments: 18,
        radialSegments: 10,
        suckerNodes: 6,
      })
    );
  }

  const merged = mergeCreatureParts(armParts);
  // Large glowing steel-blue vampire eyes
  const eyes = mergeCreatureParts([
    createEye([0.24, 0.04, 0.19], 0.068, 0.68),
    createEye([0.24, 0.04, -0.19], 0.068, 0.68),
  ]);

  const skinSpec: SpeciesSkinSpec = {
    id: 'vampire-squid',
    baseHex: '#4a1724',
    bellyHex: '#2f0d16',
    pattern: 'squid-vampire',
    roughness: 0.38,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
    emissiveHex: '#46d8ff',
    emissiveIntensity: 1.4,
  };

  const group = new THREE.Group();
  group.add(new THREE.Mesh(merged, createSpeciesMaterial(skinSpec, swim, { side: THREE.DoubleSide })));
  group.add(
    new THREE.Mesh(
      eyes,
      makeSwimMaterial(
        {
          color: 0x3ba6e8,
          emissive: 0x1c79c9,
          emissiveIntensity: 0.7,
          roughness: 0.08,
          clearcoat: 1.0,
        },
        swim
      )
    )
  );

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 2.1;
    },
  };
}

/* ============================================================================
 * 11. DEEP-SEA ANGLERFISH (Melanocetus johnsonii — Black Seadevil)
 * ============================================================================ */
export function buildAnglerfish(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 0,
    amp: 0.11,
    freq: 3.4,
    xRange: [-1.05, 0.85],
  });

  // Bulbous abyssal pot-bellied oval torso + wide gaping upper cranium
  const stations: Station[] = [
    { x: -0.78, y: 0.0, rx: 0.015, topH: 0.032, botH: 0.028 },
    { x: -0.52, y: 0.0, rx: 0.07, topH: 0.12, botH: 0.1 },
    { x: -0.12, y: 0.0, rx: 0.26, topH: 0.31, botH: 0.32, dorsalPower: 2.1, ventralPower: 2.3 },
    { x: 0.32, y: 0.02, rx: 0.34, topH: 0.34, botH: 0.28, dorsalPower: 2.2, ventralPower: 2.2 },
    { x: 0.62, y: 0.1, rx: 0.27, topH: 0.22, botH: 0.14 },
    { x: 0.8, y: 0.14, rx: 0.16, topH: 0.12, botH: 0.07 },
  ];

  // Carve deep dark gullet cavity underneath upper jaw
  const torso = createLoftedBody(stations, {
    xSegments: 80,
    radialSegments: 36,
    mouthCarve: { xStart: 0.42, xEnd: 0.8, depth: 0.15, widthFrac: 0.85 },
  });

  // Dramatic wide-open hinged lower jaw jutting downward & forward
  const jawStations: Station[] = [
    { x: 0.25, y: -0.22, rx: 0.24, topH: 0.055, botH: 0.085 },
    { x: 0.56, y: -0.24, rx: 0.23, topH: 0.05, botH: 0.075 },
    { x: 0.78, y: -0.17, rx: 0.18, topH: 0.045, botH: 0.055 },
    { x: 0.9, y: -0.09, rx: 0.11, topH: 0.032, botH: 0.035 },
  ];
  const lowerJaw = createLoftedBody(jawStations, { xSegments: 36, radialSegments: 24 });

  // Scalloped soft fins
  const dorsal = createFin({
    outline: [
      [0.08, 0],
      [-0.04, 0.17],
      [-0.16, 0.14],
      [-0.12, 0],
    ],
    thickness: 0.015,
    transform: composeTransform({ pos: [-0.36, 0.15, 0] }),
  });

  const [pecR, pecL] = createPairedFins(
    {
      outline: [
        [0.06, 0],
        [-0.02, 0.2],
        [-0.15, 0.22],
        [-0.14, 0.08],
        [-0.06, 0],
      ],
      thickness: 0.012,
    },
    composeTransform({ pos: [0.05, -0.06, 0.29], rot: [Math.PI / 2 + 0.15, -0.25, 0] })
  );

  // Fan-shaped rounded caudal fin
  const tailFan = createFin({
    outline: [
      [0.05, 0.16],
      [-0.24, 0.34],
      [-0.3, 0.16],
      [-0.24, -0.02],
      [0.05, 0.12],
    ],
    thickness: 0.014,
    transform: composeTransform({ pos: [-0.74, -0.14, 0] }),
  });

  // Arching segmented fishing-rod illicium sprouting from forehead
  const illicium = createTentacle({
    points: [
      new THREE.Vector3(0.42, 0.26, 0),
      new THREE.Vector3(0.68, 0.44, 0),
      new THREE.Vector3(0.95, 0.41, 0),
      new THREE.Vector3(1.06, 0.24, 0),
    ],
    baseRadius: 0.02,
    tipRadius: 0.008,
    tubularSegments: 22,
    radialSegments: 8,
  });

  const bodyMeshGeo = mergeCreatureParts([torso, lowerJaw, illicium]);
  const finMeshGeo = mergeCreatureParts([dorsal, pecR, pecL, tailFan]);

  // Dense long curved glassy needle fangs lining both gaping jaws
  const upperFangs = createTeethRow({
    arcPoints: [
      new THREE.Vector3(0.54, 0.05, -0.22),
      new THREE.Vector3(0.7, 0.07, -0.14),
      new THREE.Vector3(0.79, 0.08, 0),
      new THREE.Vector3(0.7, 0.07, 0.14),
      new THREE.Vector3(0.54, 0.05, 0.22),
    ],
    count: 14,
    toothLength: 0.095,
    toothRadius: 0.0085,
    pointDir: new THREE.Vector3(0.12, -1, 0),
    inwardTilt: 0.35,
    taperEnds: true,
  });
  const lowerFangs = createTeethRow({
    arcPoints: [
      new THREE.Vector3(0.54, -0.2, -0.2),
      new THREE.Vector3(0.74, -0.14, -0.14),
      new THREE.Vector3(0.86, -0.06, 0),
      new THREE.Vector3(0.74, -0.14, 0.14),
      new THREE.Vector3(0.54, -0.2, 0.2),
    ],
    count: 16,
    toothLength: 0.12,
    toothRadius: 0.0095,
    pointDir: new THREE.Vector3(0.05, 1, 0),
    inwardTilt: 0.38,
    taperEnds: true,
  });

  // Cloudy milk-blue small eyes
  const eyes = mergeCreatureParts([
    createEye([0.58, 0.18, 0.2], 0.028, 0.72),
    createEye([0.58, 0.18, -0.2], 0.028, 0.72),
  ]);

  // Glowing esca bulb
  const escaGeo = new THREE.SphereGeometry(0.055, 20, 16);
  escaGeo.translate(1.06, 0.22, 0);

  const skinSpec: SpeciesSkinSpec = {
    id: 'anglerfish',
    baseHex: '#151218',
    bellyHex: '#0c0a0f',
    pattern: 'angler',
    roughness: 0.74,
    clearcoat: 0.14,
    clearcoatRoughness: 0.65,
    bumpStrength: 2.6,
  };

  const group = new THREE.Group();
  group.add(new THREE.Mesh(bodyMeshGeo, createSpeciesMaterial(skinSpec, swim)));
  group.add(
    new THREE.Mesh(
      finMeshGeo,
      makeSwimMaterial(
        {
          color: 0x3b3544,
          transparent: true,
          opacity: 0.62,
          roughness: 0.3,
        },
        swim
      )
    )
  );
  group.add(new THREE.Mesh(mergeCreatureParts([upperFangs, lowerFangs]), ivoryTeethMat(swim, true)));
  group.add(
    new THREE.Mesh(
      eyes,
      makeSwimMaterial({ color: 0xa7c5d9, roughness: 0.15, clearcoat: 1.0 }, swim)
    )
  );
  const escaMat = makeSwimMaterial(
    {
      color: 0xa8f8ff,
      emissive: 0x35e6ff,
      emissiveIntensity: 3.0,
      roughness: 0.1,
    },
    swim
  );
  group.add(new THREE.Mesh(escaGeo, escaMat));

  const lureLight = new THREE.PointLight(0x3cecff, 1.4, 3.2);
  lureLight.position.set(1.06, 0.22, 0);
  group.add(lureLight);

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 2.2;
      const pulse = 2.6 + Math.sin(t * 3.8) * 0.7;
      escaMat.emissiveIntensity = pulse;
      lureLight.intensity = 1.0 + Math.sin(t * 3.8) * 0.4;
    },
  };
}

/* ============================================================================
 * 12. ATOLLA CROWN JELLYFISH (Atolla wyvillei)
 * ============================================================================ */
export function buildAtollaJelly(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 3,
    amp: 0.11,
    freq: 2.6,
    xRange: [-1.45, 0.36],
    wingStart: 0.0,
  });

  // Sculpted radial crown dome with sunken coronal furrow!
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.32),
    new THREE.Vector2(0.18, 0.31),
    new THREE.Vector2(0.32, 0.25),
    new THREE.Vector2(0.37, 0.17), // Coronal groove
    new THREE.Vector2(0.49, 0.16), // Fluted marginal pedalia shelf
    new THREE.Vector2(0.54, 0.03),
    new THREE.Vector2(0.46, 0.0),
    new THREE.Vector2(0.34, 0.11),
    new THREE.Vector2(0.0, 0.14),
  ];
  const bellGeo = new THREE.LatheGeometry(pts, 44);
  const bPos = bellGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const z = bPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.32) {
      const ang = Math.atan2(z, x);
      const ridge = Math.cos(ang * 22) * 0.018 * ((r - 0.32) / 0.22);
      bPos.setX(i, x + (x / r) * ridge);
      bPos.setZ(i, z + (z / r) * ridge);
    }
  }
  bellGeo.computeVertexNormals();

  // 20 short crimson marginal tentacles + 1 iconic signature extra-long trailing feeding tentacle!
  const tentParts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 20; k++) {
    const ang = (k / 20) * Math.PI * 2;
    const r = 0.5;
    const isHypertrophied = k === 0;
    const len = isHypertrophied ? 1.48 : 0.44 + (k % 3) * 0.08;
    const ptsT = [
      new THREE.Vector3(Math.cos(ang) * r, 0.02, Math.sin(ang) * r),
      new THREE.Vector3(Math.cos(ang) * (r + 0.04), -len * 0.35, Math.sin(ang) * (r + 0.04)),
      new THREE.Vector3(Math.cos(ang) * (r - 0.02), -len * 0.72, Math.sin(ang) * (r - 0.02)),
      new THREE.Vector3(Math.cos(ang) * (r + 0.03), -len, Math.sin(ang) * (r + 0.03)),
    ];
    tentParts.push(
      createTentacle({
        points: ptsT,
        baseRadius: isHypertrophied ? 0.016 : 0.008,
        tipRadius: 0.002,
        tubularSegments: isHypertrophied ? 26 : 14,
        radialSegments: 7,
      })
    );
  }

  // Luminous cyan coronal pinwheel ring inside the groove
  const ringGeo = new THREE.TorusGeometry(0.39, 0.016, 10, 40);
  ringGeo.rotateX(Math.PI / 2);
  ringGeo.translate(0, 0.17, 0);

  const skinSpec: SpeciesSkinSpec = {
    id: 'atolla-jelly',
    baseHex: '#7e1828',
    bellyHex: '#560f1a',
    pattern: 'jelly-atolla',
    roughness: 0.16,
    clearcoat: 0.94,
    clearcoatRoughness: 0.08,
    opacity: 0.86,
    emissiveHex: '#25d5ff',
    emissiveIntensity: 1.5,
  };

  const ringMat = makeSwimMaterial(
    {
      color: 0x70f4ff,
      emissive: 0x1acdff,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    },
    swim
  );

  const group = new THREE.Group();
  group.add(new THREE.Mesh(bellGeo, createSpeciesMaterial(skinSpec, swim, { side: THREE.DoubleSide })));
  group.add(new THREE.Mesh(ringGeo, ringMat));
  group.add(
    new THREE.Mesh(
      mergeCreatureParts(tentParts),
      makeSwimMaterial({ color: 0x991c2f, roughness: 0.25, clearcoat: 0.7 }, swim)
    )
  );
  group.rotation.z = -0.22;

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 2.1;
      ringMat.emissiveIntensity = 1.6 + Math.sin(t * 4.5) * 0.8;
    },
  };
}

/* ============================================================================
 * 13. SLOANE'S VIPERFISH (Chauliodus sloani)
 * ============================================================================ */
export function buildViperfish(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 0,
    amp: 0.15,
    freq: 5.2,
    xRange: [-1.45, 1.05],
  });

  // Slender compressed gunmetal serpent tapering from fierce boxy jaw to forked tail
  const stations: Station[] = [
    { x: -1.25, y: 0.0, rx: 0.01, topH: 0.02, botH: 0.02 },
    { x: -0.9, y: 0.0, rx: 0.025, topH: 0.048, botH: 0.044 },
    { x: -0.45, y: 0.0, rx: 0.048, topH: 0.088, botH: 0.084 },
    { x: 0.05, y: 0.0, rx: 0.068, topH: 0.115, botH: 0.115 },
    { x: 0.52, y: 0.01, rx: 0.095, topH: 0.145, botH: 0.13 },
    { x: 0.82, y: 0.04, rx: 0.11, topH: 0.14, botH: 0.09 },
    { x: 1.0, y: 0.06, rx: 0.075, topH: 0.09, botH: 0.055 },
  ];

  const torso = createLoftedBody(stations, {
    xSegments: 92,
    radialSegments: 32,
    mouthCarve: { xStart: 0.7, xEnd: 1.0, depth: 0.07, widthFrac: 0.8 },
  });

  // Open hinged lower jaw so signature giant curving fangs silhouette vividly
  const vJaw = createLoftedBody(
    [
      { x: 0.68, y: -0.09, rx: 0.095, topH: 0.035, botH: 0.045 },
      { x: 0.9, y: -0.13, rx: 0.075, topH: 0.03, botH: 0.035 },
      { x: 1.04, y: -0.1, rx: 0.042, topH: 0.022, botH: 0.025 },
    ],
    { xSegments: 24, radialSegments: 16 }
  );

  // Long sweeping dorsal ray spine + forked caudal fin
  const dorsal = createFin({
    outline: [
      [0.06, 0],
      [-0.02, 0.22],
      [-0.14, 0.16],
      [-0.12, 0],
    ],
    thickness: 0.014,
    transform: composeTransform({ pos: [0.46, 0.12, 0] }),
  });

  const dorsalWhip = createTentacle({
    points: [
      new THREE.Vector3(0.48, 0.28, 0),
      new THREE.Vector3(0.1, 0.45, 0),
      new THREE.Vector3(-0.42, 0.36, 0),
      new THREE.Vector3(-0.88, 0.22, 0),
    ],
    baseRadius: 0.01,
    tipRadius: 0.003,
    tubularSegments: 22,
    radialSegments: 6,
  });

  const [pecR, pecL] = createPairedFins(
    {
      outline: [
        [0.06, 0],
        [-0.05, 0.18],
        [-0.14, 0.16],
        [-0.08, 0],
      ],
      thickness: 0.01,
    },
    composeTransform({ pos: [0.58, -0.07, 0.09], rot: [Math.PI / 2 + 0.35, -0.2, 0] })
  );

  const tailUp = createFin({
    outline: [
      [0.04, 0],
      [-0.12, 0.16],
      [-0.22, 0.18],
      [-0.14, 0.06],
      [-0.05, 0],
    ],
    thickness: 0.012,
    transform: composeTransform({ pos: [-1.22, 0, 0] }),
  });
  const tailDown = createFin({
    outline: [
      [0.04, 0],
      [-0.12, 0.16],
      [-0.22, 0.18],
      [-0.14, 0.06],
      [-0.05, 0],
    ],
    thickness: 0.012,
    transform: composeTransform({ pos: [-1.22, 0, 0], rot: [Math.PI, 0, 0] }),
  });

  // Prominent protruding curved needle fangs extending outside upper snout!
  const lowerFangs = createTeethRow({
    arcPoints: [
      new THREE.Vector3(0.75, -0.1, -0.07),
      new THREE.Vector3(0.92, -0.1, -0.05),
      new THREE.Vector3(1.03, -0.08, 0),
      new THREE.Vector3(0.92, -0.1, 0.05),
      new THREE.Vector3(0.75, -0.1, 0.07),
    ],
    count: 10,
    toothLength: 0.21,
    toothRadius: 0.008,
    pointDir: new THREE.Vector3(0.08, 1, 0),
    inwardTilt: 0.28,
    taperEnds: true,
  });

  const upperFangs = createTeethRow({
    arcPoints: [
      new THREE.Vector3(0.74, 0.015, -0.075),
      new THREE.Vector3(0.9, 0.025, -0.055),
      new THREE.Vector3(0.99, 0.03, 0),
      new THREE.Vector3(0.9, 0.025, 0.055),
      new THREE.Vector3(0.74, 0.015, 0.075),
    ],
    count: 10,
    toothLength: 0.14,
    toothRadius: 0.007,
    pointDir: new THREE.Vector3(0.12, -1, 0),
    inwardTilt: 0.28,
    taperEnds: true,
  });

  const eyes = mergeCreatureParts([
    createEye([0.85, 0.075, 0.085], 0.032, 0.65),
    createEye([0.85, 0.075, -0.085], 0.032, 0.65),
  ]);

  const skinSpec: SpeciesSkinSpec = {
    id: 'viperfish',
    baseHex: '#1d2738',
    bellyHex: '#101520',
    pattern: 'viperfish',
    roughness: 0.22,
    metalness: 0.52,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    emissiveHex: '#46dcff',
    emissiveIntensity: 1.65,
  };

  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(
      mergeCreatureParts([torso, vJaw, dorsal, dorsalWhip, pecR, pecL, tailUp, tailDown]),
      createSpeciesMaterial(skinSpec, swim)
    )
  );
  group.add(new THREE.Mesh(mergeCreatureParts([lowerFangs, upperFangs]), ivoryTeethMat(swim, true)));
  group.add(
    new THREE.Mesh(
      eyes,
      makeSwimMaterial({ color: 0x3b6c94, metalness: 0.3, roughness: 0.1, clearcoat: 1.0 }, swim)
    )
  );

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 2.8;
    },
  };
}

/* ============================================================================
 * 14. DUMBO OCTOPUS (Grimpoteuthis)
 * ============================================================================ */
export function buildDumboOctopus(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 2,
    amp: 0.15,
    freq: 2.1,
    xRange: [-0.8, 0.8],
    wingStart: 0.2,
  });

  // Single seamless softly draped dome + scalloped 8-lobe gelatinous skirt via LatheGeometry
  const domePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const ang = t * Math.PI * 0.72;
    const r = Math.sin(ang) * 0.34;
    const y = Math.cos(ang) * 0.36 + 0.16;
    domePts.push(new THREE.Vector2(r, y));
  }
  // Smooth organic bell flare at bottom skirt
  domePts.push(new THREE.Vector2(0.35, -0.14));
  domePts.push(new THREE.Vector2(0.47, -0.26));
  domePts.push(new THREE.Vector2(0.45, -0.3));
  domePts.push(new THREE.Vector2(0.32, -0.18));
  domePts.push(new THREE.Vector2(0.22, -0.04));

  const mantleGeo = new THREE.LatheGeometry(domePts, 48);
  const mPos = mantleGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    const x = mPos.getX(i);
    const y = mPos.getY(i);
    const z = mPos.getZ(i);
    if (y < -0.06) {
      const ang = Math.atan2(z, x);
      const t = THREE.MathUtils.clamp((-0.06 - y) / 0.24, 0, 1);
      const lobe = 0.5 + 0.5 * Math.cos(ang * 8);
      // Soft rounded scalloped arms & webbed valleys
      mPos.setY(i, y - t * lobe * 0.1);
      const rScale = 1 + t * (lobe * 0.14 - 0.06);
      mPos.setX(i, x * rScale);
      mPos.setZ(i, z * rScale);
    }
  }
  mantleGeo.computeVertexNormals();

  // Cute signature ear-like side fins flapping gently!
  const [earR, earL] = createPairedFins(
    {
      outline: [
        [0.08, 0],
        [0.12, 0.2],
        [0.02, 0.36],
        [-0.12, 0.32],
        [-0.1, 0.12],
        [-0.06, 0],
      ],
      thickness: 0.036,
      uvMap: () => [0.5, 0.7],
    },
    composeTransform({ pos: [0.02, 0.32, 0.23], rot: [Math.PI / 2 - 0.15, 0, 0] })
  );

  const armParts: THREE.BufferGeometry[] = [mantleGeo, earR, earL];

  const eyes = mergeCreatureParts([
    createEye([0.23, 0.06, 0.16], 0.042, 0.72),
    createEye([0.23, 0.06, -0.16], 0.042, 0.72),
  ]);

  const skinSpec: SpeciesSkinSpec = {
    id: 'dumbo-octopus',
    baseHex: '#f1a086',
    bellyHex: '#fad3c6',
    pattern: 'dumbo',
    roughness: 0.24,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    transmission: 0.18,
  };

  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(
      mergeCreatureParts(armParts),
      createSpeciesMaterial(skinSpec, swim, { side: THREE.DoubleSide })
    )
  );
  group.add(new THREE.Mesh(eyes, glossyEyeMat(swim, 0x0a090c)));

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 2.5;
      group.position.y += Math.sin(t * 2.5) * 0.0005;
    },
  };
}

/* ============================================================================
 * 15. GULPER / PELICAN EEL (Eurypharynx pelecanoides)
 * ============================================================================ */
export function buildGulperEel(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 0,
    amp: 0.2,
    freq: 8.2,
    xRange: [-1.7, 1.1],
  });

  // Slender flat upper cranium + ultra-long sinuous whip tail
  const stations: Station[] = [
    { x: -1.68, y: 0.0, rx: 0.006, topH: 0.008, botH: 0.008 },
    { x: -1.25, y: 0.0, rx: 0.014, topH: 0.025, botH: 0.022 },
    { x: -0.7, y: 0.0, rx: 0.028, topH: 0.048, botH: 0.045 },
    { x: -0.15, y: 0.0, rx: 0.045, topH: 0.072, botH: 0.07 },
    { x: 0.28, y: 0.02, rx: 0.095, topH: 0.11, botH: 0.1 },
    { x: 0.62, y: 0.09, rx: 0.175, topH: 0.09, botH: 0.075 },
    { x: 0.96, y: 0.11, rx: 0.165, topH: 0.075, botH: 0.055 },
    { x: 1.14, y: 0.11, rx: 0.085, topH: 0.045, botH: 0.035 },
  ];

  const torso = createLoftedBody(stations, { xSegments: 112, radialSegments: 32 });

  // Huge gaping hinged pelican-pouch lower jaw suspended beneath the slender upper cranium!
  const pouchStations: Station[] = [
    { x: 0.22, y: -0.08, rx: 0.11, topH: 0.04, botH: 0.09 },
    { x: 0.56, y: -0.22, rx: 0.22, topH: 0.05, botH: 0.13, dorsalPower: 2.3, ventralPower: 2.4 },
    { x: 0.88, y: -0.24, rx: 0.21, topH: 0.045, botH: 0.11 },
    { x: 1.08, y: -0.15, rx: 0.13, topH: 0.035, botH: 0.06 },
    { x: 1.16, y: -0.1, rx: 0.05, topH: 0.02, botH: 0.025 },
  ];
  const pouchJaw = createLoftedBody(pouchStations, { xSegments: 48, radialSegments: 24 });

  // Glowing pink-crimson photophore organ at the extreme tip of the whip tail
  const tipLure = new THREE.SphereGeometry(0.024, 14, 12);
  tipLure.translate(-1.68, 0.0, 0.0);

  // Tiny pinhead eyes right near upper snout tip
  const eyes = mergeCreatureParts([
    createEye([1.02, 0.12, 0.085], 0.018, 0.72),
    createEye([1.02, 0.12, -0.085], 0.018, 0.72),
  ]);

  const skinSpec: SpeciesSkinSpec = {
    id: 'gulper-eel',
    baseHex: '#100d18',
    bellyHex: '#161122',
    pattern: 'gulper',
    roughness: 0.52,
    clearcoat: 0.4,
    clearcoatRoughness: 0.35,
  };

  const lureMat = makeSwimMaterial(
    {
      color: 0xff70aa,
      emissive: 0xff3b8a,
      emissiveIntensity: 2.4,
      roughness: 0.15,
    },
    swim
  );

  const group = new THREE.Group();
  group.add(new THREE.Mesh(mergeCreatureParts([torso, pouchJaw]), createSpeciesMaterial(skinSpec, swim)));
  group.add(new THREE.Mesh(eyes, glossyEyeMat(swim, 0x050509)));
  group.add(new THREE.Mesh(tipLure, lureMat));

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 3.1;
      lureMat.emissiveIntensity = 1.9 + Math.sin(t * 4.0) * 0.7;
    },
  };
}

/* ============================================================================
 * 16. MARIANA SNAILFISH (Pseudoliparis swirei)
 * ============================================================================ */
export function buildMarianaSnailfish(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 0,
    amp: 0.16,
    freq: 4.5,
    xRange: [-1.15, 0.85],
  });

  // Tadpole-like bulbous rounded head tapering cleanly into translucent ribbon body
  const stations: Station[] = [
    { x: -1.1, y: 0.0, rx: 0.008, topH: 0.025, botH: 0.025 },
    { x: -0.7, y: 0.0, rx: 0.032, topH: 0.095, botH: 0.09, dorsalPower: 1.5, ventralPower: 1.5 },
    { x: -0.25, y: 0.0, rx: 0.075, topH: 0.16, botH: 0.15, dorsalPower: 1.7, ventralPower: 1.7 },
    { x: 0.22, y: 0.0, rx: 0.165, topH: 0.21, botH: 0.2, dorsalPower: 2.1, ventralPower: 2.2 },
    { x: 0.56, y: 0.0, rx: 0.2, topH: 0.22, botH: 0.2, dorsalPower: 2.2, ventralPower: 2.3 },
    { x: 0.78, y: -0.01, rx: 0.135, topH: 0.145, botH: 0.125 },
    { x: 0.86, y: -0.015, rx: 0.05, topH: 0.055, botH: 0.05 },
  ];

  const torso = createLoftedBody(stations, { xSegments: 80, radialSegments: 36 });

  // Continuous delicate translucent ribbon dorsal-caudal-anal fin fold!
  const ribbonDorsal = createFin({
    outline: [
      [0.36, 0],
      [0.12, 0.11],
      [-0.25, 0.12],
      [-0.7, 0.09],
      [-1.08, 0.05],
      [-1.12, 0],
    ],
    thickness: 0.012,
    transform: composeTransform({ pos: [0, 0.05, 0] }),
  });
  const ribbonAnal = createFin({
    outline: [
      [0.24, 0],
      [-0.08, 0.1],
      [-0.55, 0.085],
      [-1.06, 0.045],
      [-1.12, 0],
    ],
    thickness: 0.012,
    transform: composeTransform({ pos: [0, -0.05, 0], rot: [Math.PI, 0, 0] }),
  });

  // Delicate broad fan-like pectoral fins
  const [pecR, pecL] = createPairedFins(
    {
      outline: [
        [0.09, 0],
        [0.06, 0.22],
        [-0.08, 0.3],
        [-0.16, 0.2],
        [-0.1, 0],
      ],
      thickness: 0.012,
    },
    composeTransform({ pos: [0.36, -0.04, 0.17], rot: [Math.PI / 2 + 0.25, -0.15, 0] })
  );

  // Tiny dark pinhead eyes
  const eyes = mergeCreatureParts([
    createEye([0.66, 0.055, 0.135], 0.022, 0.7),
    createEye([0.66, 0.055, -0.135], 0.022, 0.7),
  ]);

  const skinSpec: SpeciesSkinSpec = {
    id: 'mariana-snailfish',
    baseHex: '#f1c6ce',
    bellyHex: '#fcedf0',
    pattern: 'snailfish',
    roughness: 0.16,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    transmission: 0.35,
    opacity: 0.88,
  };

  const group = new THREE.Group();
  group.add(new THREE.Mesh(torso, createSpeciesMaterial(skinSpec, swim)));
  group.add(
    new THREE.Mesh(
      mergeCreatureParts([pecR, pecL, ribbonDorsal, ribbonAnal]),
      makeSwimMaterial(
        {
          color: 0xffd9e1,
          transparent: true,
          opacity: 0.62,
          roughness: 0.15,
          depthWrite: false,
        },
        swim
      )
    )
  );
  group.add(new THREE.Mesh(eyes, glossyEyeMat(swim, 0x0c090b)));

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 2.4;
    },
  };
}

/* ============================================================================
 * 17. SUPERGIANT AMPHIPOD (Alicella gigantea)
 * ============================================================================ */
export function buildGiantAmphipod(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 0,
    amp: 0.09,
    freq: 3.6,
    xRange: [-1.0, 1.15],
  });

  // Curved laterally compressed shrimp-like segmented dorsal carapace
  const stations: Station[] = [
    { x: -0.92, y: -0.16, rx: 0.025, topH: 0.03, botH: 0.025 },
    { x: -0.68, y: -0.08, rx: 0.07, topH: 0.09, botH: 0.07 },
    { x: -0.35, y: 0.04, rx: 0.135, topH: 0.18, botH: 0.13, dorsalPower: 1.85 },
    { x: 0.05, y: 0.09, rx: 0.165, topH: 0.23, botH: 0.16, dorsalPower: 1.9 },
    { x: 0.42, y: 0.06, rx: 0.15, topH: 0.21, botH: 0.145, dorsalPower: 1.9 },
    { x: 0.68, y: -0.02, rx: 0.11, topH: 0.15, botH: 0.11 },
    { x: 0.84, y: -0.08, rx: 0.055, topH: 0.075, botH: 0.06 },
  ];

  const shell = createLoftedBody(stations, { xSegments: 88, radialSegments: 32 });
  // Sculpt overlapping dorsal chitin armor plate ridges into vertices!
  const sPos = shell.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const y = sPos.getY(i);
    if (y > -0.05 && x > -0.78 && x < 0.72) {
      const seg = ((x + 0.78) / 1.5) * 11;
      const ridge = (seg - Math.floor(seg)) * 0.022;
      sPos.setY(i, y + ridge);
    }
  }
  shell.computeVertexNormals();

  // Flared crustacean uropod tail fan blades
  const [uropodR, uropodL] = createPairedFins(
    {
      outline: [
        [0.06, 0],
        [-0.08, 0.12],
        [-0.22, 0.1],
        [-0.14, 0],
      ],
      thickness: 0.014,
      uvMap: () => [0.08, 0.6],
    },
    composeTransform({ pos: [-0.88, -0.15, 0.02], rot: [Math.PI / 2 - 0.15, -0.25, -0.15] })
  );

  const parts: THREE.BufferGeometry[] = [shell, uropodR, uropodL];

  // 7 pairs of articulated thoracic pereiopod legs curling underneath
  for (let i = 0; i < 6; i++) {
    const x = 0.52 - i * 0.19;
    const yStart = 0.04 - Math.abs(i - 2) * 0.02;
    for (const side of [-1, 1]) {
      const pts = [
        new THREE.Vector3(x, yStart - 0.08, side * 0.1),
        new THREE.Vector3(x + 0.05, yStart - 0.22, side * 0.18),
        new THREE.Vector3(x - 0.04, yStart - 0.34, side * 0.14),
      ];
      parts.push(
        createTentacle({
          points: pts,
          baseRadius: 0.018,
          tipRadius: 0.005,
          tubularSegments: 10,
          radialSegments: 7,
        })
      );
    }
  }

  // Forward sweeping twin antennae pairs
  for (const side of [-1, 1]) {
    parts.push(
      createTentacle({
        points: [
          new THREE.Vector3(0.8, -0.04, side * 0.03),
          new THREE.Vector3(0.98, 0.02, side * 0.1),
          new THREE.Vector3(1.18, 0.08, side * 0.16),
        ],
        baseRadius: 0.014,
        tipRadius: 0.002,
        tubularSegments: 14,
        radialSegments: 6,
      }),
      createTentacle({
        points: [
          new THREE.Vector3(0.78, -0.07, side * 0.028),
          new THREE.Vector3(0.96, -0.1, side * 0.09),
          new THREE.Vector3(1.12, -0.08, side * 0.13),
        ],
        baseRadius: 0.01,
        tipRadius: 0.002,
        tubularSegments: 12,
        radialSegments: 6,
      })
    );
  }

  const eyes = mergeCreatureParts([
    createEye([0.74, -0.02, 0.085], 0.026, 0.65),
    createEye([0.74, -0.02, -0.085], 0.026, 0.65),
  ]);

  const skinSpec: SpeciesSkinSpec = {
    id: 'giant-amphipod',
    baseHex: '#e7dcc8',
    bellyHex: '#f5efe2',
    pattern: 'amphipod',
    roughness: 0.3,
    clearcoat: 0.72,
    clearcoatRoughness: 0.2,
    bumpStrength: 2.0,
  };

  const group = new THREE.Group();
  group.add(new THREE.Mesh(mergeCreatureParts(parts), createSpeciesMaterial(skinSpec, swim)));
  group.add(
    new THREE.Mesh(
      eyes,
      makeSwimMaterial({ color: 0xdc7838, roughness: 0.2, clearcoat: 0.9 }, swim)
    )
  );

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 2.7;
    },
  };
}

/* ============================================================================
 * 18. GIANT TUBE WORMS CLUSTER (Riftia pachyptila)
 * ============================================================================ */
export function buildTubeWorms(): ProceduralCreature {
  const swim = createSwimUniforms({
    mode: 4,
    amp: 0.12,
    freq: 2.4,
    xRange: [-0.45, 1.15],
  });

  const stalks: THREE.BufferGeometry[] = [];
  const plumes: THREE.BufferGeometry[] = [];

  // Dark basaltic vent rock base mound
  const baseGeo = new THREE.CylinderGeometry(0.68, 0.85, 0.26, 20, 3);
  baseGeo.translate(0, -0.34, 0);
  const bPos = baseGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const y = bPos.getY(i);
    const z = bPos.getZ(i);
    bPos.setY(i, y + Math.sin(x * 7 + z * 5) * 0.035);
  }
  baseGeo.computeVertexNormals();

  // 15 dense arched parchment-white stalks with crimson branchial gills at crown
  for (let i = 0; i < 15; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    const r = i === 0 ? 0.0 : 0.14 + Math.sqrt(i / 15) * 0.36;
    const h = 0.75 + (1 - r / 0.65) * 0.45 + (i % 3) * 0.08;
    const bx = Math.cos(ang) * r;
    const bz = Math.sin(ang) * r;
    const leanX = Math.cos(ang) * (0.14 + r * 0.22);
    const leanZ = Math.sin(ang) * (0.14 + r * 0.22);

    const pts = [
      new THREE.Vector3(bx, -0.26, bz),
      new THREE.Vector3(bx + leanX * 0.35, -0.26 + h * 0.35, bz + leanZ * 0.35),
      new THREE.Vector3(bx + leanX * 0.75, -0.26 + h * 0.72, bz + leanZ * 0.75),
      new THREE.Vector3(bx + leanX, -0.26 + h, bz + leanZ),
    ];
    stalks.push(
      createTentacle({
        points: pts,
        baseRadius: 0.042,
        tipRadius: 0.046,
        tubularSegments: 16,
        radialSegments: 10,
      })
    );

    const tipBase = pts[3];
    const dir = new THREE.Vector3(leanX * 0.35, 0.22, leanZ * 0.35).normalize();
    // Dark chitin collar cuff around stalk opening
    const collar = new THREE.TorusGeometry(0.048, 0.012, 8, 14);
    collar.rotateX(Math.PI / 2);
    collar.translate(tipBase.x, tipBase.y, tipBase.z);
    stalks.push(collar);

    // Feathered scarlet gill plume: layered radial gill fronds instead of smooth single cone
    for (let f = 0; f < 5; f++) {
      const fang = (f / 5) * Math.PI * 2 + i;
      const offset = new THREE.Vector3(Math.cos(fang) * 0.032, 0, Math.sin(fang) * 0.032);
      const frondStart = tipBase.clone().addScaledVector(offset, 0.45);
      const frondMid = frondStart.clone().addScaledVector(dir, 0.09).addScaledVector(offset, 0.9);
      const frondTip = frondMid.clone().addScaledVector(dir, 0.09).addScaledVector(offset, -0.2);
      plumes.push(
        createTentacle({
          points: [frondStart, frondMid, frondTip],
          baseRadius: 0.024,
          tipRadius: 0.01,
          tubularSegments: 8,
          radialSegments: 7,
          suckerNodes: 6,
        })
      );
    }
  }

  const skinSpec: SpeciesSkinSpec = {
    id: 'tube-worms',
    baseHex: '#dad4c8',
    bellyHex: '#c6bfb2',
    pattern: 'tubeworm',
    roughness: 0.62,
    clearcoat: 0.25,
    clearcoatRoughness: 0.45,
    bumpStrength: 1.8,
  };

  const plumeMat = makeSwimMaterial(
    {
      color: 0xcf1c2e,
      emissive: 0x45050b,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      clearcoat: 0.5,
    },
    swim
  );

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x22262d,
    roughness: 0.92,
    metalness: 0.08,
  });

  const group = new THREE.Group();
  group.add(new THREE.Mesh(baseGeo, rockMat));
  group.add(new THREE.Mesh(mergeCreatureParts(stalks), createSpeciesMaterial(skinSpec, swim)));
  group.add(new THREE.Mesh(mergeCreatureParts(plumes), plumeMat));

  return {
    group,
    swim: [swim],
    update: (t) => {
      swim.uTime.value = t * 1.65;
    },
  };
}
