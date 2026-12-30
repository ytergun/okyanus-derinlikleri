import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  createFishingBoatHullTexture,
  createFishingNetTexture,
  createSoftGlowSprite,
  createWoodenDeckTexture,
} from './textures';
import { createShipWakeMaterial } from './shaders';
import { sampleWaveHeight } from './waves';

export interface RealisticVessel {
  group: THREE.Group;
  spray: THREE.Points;
  hitbox: THREE.Mesh;
  update: (time: number, dt: number) => void;
  applyImpulse: (strength: number) => void;
  burstSpray: (worldPos: THREE.Vector3, count: number) => void;
}

export interface RealisticSeabirds {
  group: THREE.Group;
  update: (time: number, dt: number) => void;
}

/**
 * Smooth lofted trawler / fishing boat hull from rounded stern (-5.4) to high flared bow (+6.2)
 */
function createFishingBoatHull(): THREE.BufferGeometry {
  const stations = [
    { x: -5.4, halfBeam: 1.25, deckY: 1.15, keelY: -0.68, flare: 0.04, bowPinch: 0.88 },
    { x: -4.2, halfBeam: 1.56, deckY: 1.12, keelY: -0.92, flare: 0.06, bowPinch: 0.9 },
    { x: -2.2, halfBeam: 1.72, deckY: 1.1, keelY: -1.04, flare: 0.08, bowPinch: 0.94 },
    { x: 0.2, halfBeam: 1.74, deckY: 1.14, keelY: -1.06, flare: 0.1, bowPinch: 0.92 },
    { x: 2.2, halfBeam: 1.58, deckY: 1.28, keelY: -1.02, flare: 0.15, bowPinch: 0.78 },
    { x: 3.8, halfBeam: 1.22, deckY: 1.54, keelY: -0.96, flare: 0.24, bowPinch: 0.56 },
    { x: 5.0, halfBeam: 0.74, deckY: 1.82, keelY: -0.88, flare: 0.28, bowPinch: 0.34 },
    { x: 5.85, halfBeam: 0.26, deckY: 2.04, keelY: -0.74, flare: 0.22, bowPinch: 0.14 },
    { x: 6.25, halfBeam: 0.02, deckY: 2.15, keelY: -0.45, flare: 0.05, bowPinch: 0.02 },
  ];

  const segsV = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const u = i / (stations.length - 1);
    for (let j = 0; j <= segsV; j++) {
      const v = j / segsV;
      const t = v * 2 - 1;
      const absT = Math.abs(t);
      const signT = t < 0 ? -1 : 1;

      const widthShape = Math.pow(absT, 0.45) * st.bowPinch + absT * (1 - st.bowPinch);
      const flareOut = absT > 0.55 ? (absT - 0.55) * st.flare * 2.0 : 0;
      const z = signT * (st.halfBeam * widthShape + flareOut);

      const heightNorm = Math.pow(absT, 1.5);
      const y = THREE.MathUtils.lerp(st.keelY, st.deckY, heightNorm);

      positions.push(st.x, y, z);
      // vTex = 1 at gunwale top, 0 at keel (CanvasTexture flipY=true maps top of canvas to v=1)
      const vTex = THREE.MathUtils.clamp((y + 1.08) / 3.25, 0.02, 0.98);
      uvs.push(u, vTex);
    }
  }

  const stride = segsV + 1;
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < segsV; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Stern transom cap
  const sternIdx = positions.length / 3;
  positions.push(-5.4, 0.35, 0);
  uvs.push(0, 0.55);
  for (let j = 0; j < segsV; j++) {
    indices.push(sternIdx, j + 1, j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createFishingBoat(opts: {
  x: number;
  z: number;
  yaw: number;
}): RealisticVessel {
  const { x: boatX, z: boatZ, yaw } = opts;
  const group = new THREE.Group();

  const { map: hullMap, bumpMap: hullBump } = createFishingBoatHullTexture('KARADENİZ-34');
  const hullMat = new THREE.MeshPhysicalMaterial({
    map: hullMap,
    bumpMap: hullBump,
    bumpScale: 0.035,
    roughness: 0.45,
    metalness: 0.16,
    clearcoat: 0.25,
    clearcoatRoughness: 0.4,
    side: THREE.DoubleSide,
  });

  const woodDeckMat = new THREE.MeshStandardMaterial({
    map: createWoodenDeckTexture(),
    roughness: 0.82,
    metalness: 0.05,
  });

  const netMat = new THREE.MeshStandardMaterial({
    map: createFishingNetTexture(),
    roughness: 0.88,
    metalness: 0.02,
  });

  const whiteCabinMat = new THREE.MeshStandardMaterial({
    color: '#eef3f8',
    roughness: 0.34,
    metalness: 0.14,
  });

  const navyTrimMat = new THREE.MeshStandardMaterial({
    color: '#133252',
    roughness: 0.42,
    metalness: 0.22,
  });

  const teakRailMat = new THREE.MeshStandardMaterial({
    color: '#6e4526',
    roughness: 0.55,
    metalness: 0.08,
  });

  const gantryYellowMat = new THREE.MeshStandardMaterial({
    color: '#e8a229',
    roughness: 0.36,
    metalness: 0.42,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: '#314154',
    roughness: 0.48,
    metalness: 0.65,
  });

  const buoyOrangeMat = new THREE.MeshStandardMaterial({
    color: '#ff5c28',
    roughness: 0.34,
    metalness: 0.08,
  });

  const crateBlueMat = new THREE.MeshStandardMaterial({
    color: '#1f6fd6',
    roughness: 0.45,
    metalness: 0.06,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d49d44',
    roughness: 0.24,
    metalness: 0.84,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#12263a',
    emissive: '#ffbd68',
    emissiveIntensity: 0.18,
    roughness: 0.08,
    metalness: 0.18,
    clearcoat: 1.0,
  });

  // 1. Lofted Trawler Hull + Wooden Working Deck
  group.add(new THREE.Mesh(createFishingBoatHull(), hullMat));

  const deckShape = new THREE.Shape();
  deckShape.moveTo(-5.3, -1.24);
  deckShape.lineTo(-2.2, -1.68);
  deckShape.lineTo(0.4, -1.7);
  deckShape.quadraticCurveTo(3.8, -1.35, 5.95, 0);
  deckShape.quadraticCurveTo(3.8, 1.35, 0.4, 1.7);
  deckShape.lineTo(-2.2, 1.68);
  deckShape.lineTo(-5.3, 1.24);
  deckShape.closePath();

  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.1, bevelEnabled: false });
  deckGeo.rotateX(Math.PI / 2);
  const deckMesh = new THREE.Mesh(deckGeo, woodDeckMat);
  deckMesh.position.y = 1.08;
  group.add(deckMesh);

  // Raised forecastle bow deck & varnished cap gunwales
  const bowDeck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.36, 2.1), whiteCabinMat);
  bowDeck.position.set(3.9, 1.28, 0);
  group.add(bowDeck);

  // Bulwark railings along stern & sides
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.1, 0.14), teakRailMat);
    rail.position.set(-1.7, 1.22, side * 1.64);
    group.add(rail);

    const postCount = 6;
    for (let p = 0; p < postCount; p++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 6), whiteCabinMat);
      post.position.set(-4.8 + p * 1.15, 1.12, side * 1.56);
      group.add(post);
    }

    // Hanging orange rubber mooring fenders (usturmaça) along hull side
    for (let f = 0; f < 3; f++) {
      const fender = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 6, 10), buoyOrangeMat);
      fender.position.set(-2.5 + f * 2.1, 0.62, side * 1.82);
      group.add(fender);
    }
  }

  // Stern curved rail
  const sternRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 2.55), teakRailMat);
  sternRail.position.set(-5.34, 1.22, 0);
  group.add(sternRail);

  // Bow anchor windlass + bow pulpit railing + hanging anchor
  const anchorWinch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.68, 12), steelMat);
  anchorWinch.rotation.x = Math.PI / 2;
  anchorWinch.position.set(4.5, 1.58, 0);
  group.add(anchorWinch);

  const anchorPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), whiteCabinMat);
  anchorPole.position.set(5.75, 2.18, 0);
  group.add(anchorPole);

  const bowAnchor = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 8, 12, Math.PI), steelMat);
  bowAnchor.position.set(5.35, 1.12, 0.68);
  bowAnchor.rotation.y = Math.PI / 2;
  group.add(bowAnchor);

  // 2. Classic Trawler Wheelhouse (Kaptan Köşkü)
  const cabinGroup = new THREE.Group();
  cabinGroup.position.set(1.55, 1.1, 0);

  // Lower deckhouse
  const lowerCabin = new THREE.Mesh(new RoundedBoxGeometry(2.7, 1.18, 2.32, 3, .09), whiteCabinMat);
  lowerCabin.position.set(0, 0.59, 0);
  cabinGroup.add(lowerCabin);

  const cabinStripe = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.16, 2.36), navyTrimMat);
  cabinStripe.position.set(0, 0.18, 0);
  cabinGroup.add(cabinStripe);

  // Side portholes & cabin door
  for (const side of [-1, 1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.06), teakRailMat);
    door.position.set(-0.55, 0.5, side * 1.15);
    cabinGroup.add(door);

    for (let w = 0; w < 2; w++) {
      const port = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 14), brassMat);
      port.rotation.x = Math.PI / 2;
      port.position.set(0.35 + w * 0.55, 0.68, side * 1.16);
      const pane = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12), glassMat);
      pane.rotation.x = Math.PI / 2;
      pane.position.copy(port.position);
      cabinGroup.add(port, pane);
    }

    // Orange & white rescue lifebuoy hung on wheelhouse side
    const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.065, 10, 18), buoyOrangeMat);
    buoy.position.set(-1.1, 0.72, side * 1.2);
    cabinGroup.add(buoy);
  }

  // Upper Pilot Bridge (slightly narrower, glowing warm amber windows!)
  const bridge = new THREE.Mesh(new RoundedBoxGeometry(2.05, .96, 1.98, 3, .1), whiteCabinMat);
  bridge.position.set(0.25, 1.66, 0);
  cabinGroup.add(bridge);

  const frontWindow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 1.72), glassMat);
  frontWindow.position.set(1.26, 1.74, 0);
  cabinGroup.add(frontWindow);

  for (const side of [-1, 1]) {
    const sideWindow = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.42, 0.08), glassMat);
    sideWindow.position.set(0.22, 1.74, side * 0.98);
    cabinGroup.add(sideWindow);
    for (let i=-2;i<=2;i++) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(.045,.5,.05),navyTrimMat);
      mullion.position.set(.22+i*.36,1.74,side*1.031);
      cabinGroup.add(mullion);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(.04,.5,.045),navyTrimMat);
      frame.position.set(1.33,1.74,i*.426);
      if(side===1) cabinGroup.add(frame);
    }
    const grabRail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.12,.95,side*1.15),new THREE.Vector3(-1,.98,side*1.28),
      new THREE.Vector3(1.12,.98,side*1.28),new THREE.Vector3(1.2,.95,side*1.15)
    ]),20,.022,6,false),steelMat);
    cabinGroup.add(grabRail);

    // Port (Red) & Starboard (Green) navigation lights
    const navColor = side === 1 ? '#29f06e' : '#ff3344';
    const navMat = new THREE.MeshStandardMaterial({
      color: navColor,
      emissive: navColor,
      emissiveIntensity: 2.2,
    });
    const navLamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), navMat);
    navLamp.position.set(0.95, 2.04, side * 1.04);
    cabinGroup.add(navLamp);
  }

  // Visor overhang & wooden roof trim
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 2.2), navyTrimMat);
  roof.position.set(0.28, 2.16, 0);
  cabinGroup.add(roof);

  // Exhaust smokestack (baca) behind bridge
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.35, 12), buoyOrangeMat);
  stack.position.set(-1.12, 1.75, 0.42);
  stack.rotation.z = 0.08;
  const stackCap = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.22, 12), steelMat);
  stackCap.position.set(-1.17, 2.38, 0.42);
  cabinGroup.add(stack, stackCap);

  // Radar mast + spinning scanner bar + masthead floodlights
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.1, 8), whiteCabinMat);
  mast.position.set(0.15, 3.15, 0);
  cabinGroup.add(mast);

  const radarPivot = new THREE.Group();
  radarPivot.position.set(0.15, 3.35, 0);
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 1.05), whiteCabinMat);
  radarPivot.add(radarBar);
  cabinGroup.add(radarPivot);

  const mastBeaconMat = new THREE.MeshStandardMaterial({
    color: '#ffe082',
    emissive: '#ffaa2b',
    emissiveIntensity: 2.5,
  });
  const mastBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), mastBeaconMat);
  mastBeacon.position.set(0.15, 4.24, 0);
  cabinGroup.add(mastBeacon);

  // Cross-yard arm with 3 hanging fishing work lamps
  const yardArm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 8), whiteCabinMat);
  yardArm.rotation.x = Math.PI / 2;
  yardArm.position.set(0.15, 3.75, 0);
  cabinGroup.add(yardArm);

  for (const lz of [-0.95, 0, 0.95]) {
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.14, 10), navyTrimMat);
    shade.position.set(0.08, 3.64, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), mastBeaconMat);
    bulb.position.set(0.08, 3.55, lz);
    cabinGroup.add(shade, bulb);
  }

  group.add(cabinGroup);

  // 3. Aft Trawler Derrick Boom, A-Frame Gantry & Net Winch Drum (Balıkçılık Ekipmanları)
  const winchBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 1.95), steelMat);
  winchBase.position.set(-1.35, 1.44, 0);
  group.add(winchBase);

  // Large emerald trawling net wound tightly onto the hydraulic winch reel
  const netDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.42, 18), netMat);
  netDrum.rotation.x = Math.PI / 2;
  netDrum.position.set(-1.35, 1.72, 0);
  group.add(netDrum);

  for (const side of [-0.74, 0.74]) {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 18), gantryYellowMat);
    flange.rotation.x = Math.PI / 2;
    flange.position.set(-1.35, 1.72, side);
    group.add(flange);
  }

  // Folded mound of green fishing net heaped on aft working deck
  const netPile = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), netMat);
  netPile.scale.set(1.55, 0.58, 1.25);
  netPile.position.set(-3.1, 1.28, -0.45);
  group.add(netPile);

  // Stacked bright orange & blue plastic fish crates on stern starboard side
  const cratePositions: Array<[number, number, number, boolean]> = [
    [-2.55, 1.25, 0.85, false],
    [-2.55, 1.54, 0.85, true],
    [-3.25, 1.25, 0.82, true],
    [-3.25, 1.54, 0.82, false],
    [-3.25, 1.83, 0.82, true],
    [-3.95, 1.25, 0.65, false],
  ];
  for (const [cx, cy, cz, isOrange] of cratePositions) {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.28, 0.44),
      isOrange ? buoyOrangeMat : crateBlueMat
    );
    crate.position.set(cx, cy, cz);
    crate.rotation.y = (cx * 0.3) % 0.25;
    group.add(crate);
  }

  // Yellow Steel Stern A-Frame Gantry & Extended Hydraulic Fishing Boom
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.1, 8), gantryYellowMat);
    leg.position.set(-4.65, 2.5, side * 1.22);
    leg.rotation.z = -0.22;
    leg.rotation.x = side * 0.12;
    group.add(leg);
  }
  const gantryCross = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8), gantryYellowMat);
  gantryCross.rotation.x = Math.PI / 2;
  gantryCross.position.set(-4.95, 3.9, 0);
  group.add(gantryCross);

  // Main angled trawling boom arm extending aft from mast base
  const boomArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 4.6, 8), gantryYellowMat);
  boomArm.position.set(-2.35, 3.25, 0);
  boomArm.rotation.z = 1.02;
  group.add(boomArm);

  // Hanging steel pulley & net hook from boom tip
  const pulleyCable = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.25, 6), steelMat);
  pulleyCable.position.set(-4.25, 3.4, 0);
  const pulleyBlock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.12), gantryYellowMat);
  pulleyBlock.position.set(-4.25, 2.75, 0);
  group.add(pulleyCable, pulleyBlock);

  // Warm deck floodlight gently lighting the fishing gear & aft deck
  const deckLight = new THREE.PointLight('#ffca7a', 2.4, 14, 1.5);
  deckLight.position.set(-1.0, 4.2, 0);
  group.add(deckLight);

  // 4. Underwater Skeg Keel, Rudder & Brass Propeller (visible from underwater looking up!)
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.08), navyTrimMat);
  rudder.position.set(-5.15, -0.62, 0);
  const prop = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 8), brassMat);
  prop.rotation.z = Math.PI / 2;
  prop.position.set(-4.72, -0.64, 0);
  group.add(rudder, prop);

  // 5. Gentle Animated Kelvin V-Wake Trail Astern
  const wakeMat = createShipWakeMaterial();
  const wakeGeo = new THREE.PlaneGeometry(18, 7.2, 1, 1);
  wakeGeo.rotateX(-Math.PI / 2);
  const wakeMesh = new THREE.Mesh(wakeGeo, wakeMat);
  wakeMesh.position.set(-14.2, 0.06, 0);
  group.add(wakeMesh);

  // 6. Invisible Interaction Hitbox covering the boat silhouette
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 4.0, 3.8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.set(0.4, 1.2, 0);
  group.add(hitbox);

  // 7. World-Space Bow & Hull Water Spray Particle Pool (added to surfaceGroup externally)
  const SPRAY_COUNT = 260;
  const sprayPos = new Float32Array(SPRAY_COUNT * 3);
  const sprayVel = new Float32Array(SPRAY_COUNT * 3);
  const sprayLife = new Float32Array(SPRAY_COUNT);
  const sprayMax = new Float32Array(SPRAY_COUNT);
  for (let i = 0; i < SPRAY_COUNT; i++) {
    sprayPos[i * 3 + 1] = -999;
    sprayLife[i] = 99;
    sprayMax[i] = 1;
  }
  const sprayPosAttr = new THREE.BufferAttribute(sprayPos, 3);
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', sprayPosAttr);

  const sprayMat = new THREE.PointsMaterial({
    map: createSoftGlowSprite(),
    color: '#f2f8ff',
    size: 0.32,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const spray = new THREE.Points(sprayGeo, sprayMat);
  spray.frustumCulled = false;

  let nextSpray = 0;
  const emitParticle = (px: number, py: number, pz: number, outX: number, outZ: number) => {
    const idx = nextSpray;
    nextSpray = (nextSpray + 1) % SPRAY_COUNT;
    sprayPos[idx * 3] = px + (Math.random() - 0.5) * 0.45;
    sprayPos[idx * 3 + 1] = py;
    sprayPos[idx * 3 + 2] = pz + (Math.random() - 0.5) * 0.45;
    const speedOut = 1.0 + Math.random() * 1.5;
    sprayVel[idx * 3] = outX * speedOut + (Math.random() - 0.5) * 1.2;
    sprayVel[idx * 3 + 1] = 2.5 + Math.random() * 2.0;
    sprayVel[idx * 3 + 2] = outZ * speedOut + (Math.random() - 0.5) * 1.2;
    sprayLife[idx] = 0;
    sprayMax[idx] = 0.9 + Math.random() * 0.5;
  };

  const burstSpray = (worldPos: THREE.Vector3, count: number) => {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      emitParticle(worldPos.x, worldPos.y, worldPos.z, Math.cos(ang), Math.sin(ang));
    }
  };

  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const localToWorldXZ = (lx: number, lz: number) => ({
    wx: boatX + lx * cosYaw + lz * sinYaw,
    wz: boatZ - lx * sinYaw + lz * cosYaw,
  });

  const bowSample = localToWorldXZ(5.2, 0);
  const sternSample = localToWorldXZ(-4.8, 0);
  const portSample = localToWorldXZ(0.2, 1.6);
  const stbdSample = localToWorldXZ(0.2, -1.6);

  // Physics state (spring-damper per DOF)
  let heave = 0.02;
  let heaveVel = 0;
  let pitch = 0;
  let pitchVel = 0;
  let roll = 0;
  let rollVel = 0;
  let prevBowY = 0;
  let bowSprayCooldown = 0;

  group.position.set(boatX, heave, boatZ);
  group.rotation.set(roll, yaw, pitch, 'YXZ');

  return {
    group,
    spray,
    hitbox,
    burstSpray,
    applyImpulse: (strength: number) => {
      heaveVel -= strength * 1.2;
      rollVel += strength * 0.9 * (Math.random() > 0.5 ? 1 : -1);
      pitchVel += strength * 0.4;
      for (let i = 0; i < 30; i++) {
        const lx = -3.6 + Math.random() * 7.8;
        const side = i % 2 === 0 ? 1.75 : -1.75;
        const pW = localToWorldXZ(lx, side);
        const outDirX = side * sinYaw;
        const outDirZ = side * cosYaw;
        emitParticle(pW.wx, heave + 0.2, pW.wz, outDirX * 0.6, outDirZ * 0.6);
      }
    },
    update: (time: number, rawDt: number) => {
      const dt = Math.min(Math.max(rawDt, 0.001), 1 / 30);

      wakeMat.uniforms.uTime.value = time * 0.75;
      radarPivot.rotation.y = time * 2.1;
      mastBeacon.visible = Math.sin(time * 3.6) > -0.2;

      const hBow = sampleWaveHeight(bowSample.wx, bowSample.wz, time);
      const hStern = sampleWaveHeight(sternSample.wx, sternSample.wz, time);
      const hPlusZ = sampleWaveHeight(portSample.wx, portSample.wz, time);
      const hMinusZ = sampleWaveHeight(stbdSample.wx, stbdSample.wz, time);

      const heaveTarget = (hBow + hStern + hPlusZ + hMinusZ) * 0.25 + 0.02;
      const pitchTarget = Math.atan2(hBow - hStern, 10.0);
      const rollTarget = -Math.atan2(hPlusZ - hMinusZ, 3.2);

      heaveVel += (16.0 * (heaveTarget - heave) - 4.5 * heaveVel) * dt;
      heave += heaveVel * dt;

      pitchVel += (12.0 * (pitchTarget - pitch) - 3.6 * pitchVel) * dt;
      pitch += pitchVel * dt;

      rollVel += (8.0 * (rollTarget - roll) - 2.0 * rollVel) * dt;
      roll += rollVel * dt;

      group.position.set(boatX, heave, boatZ);
      group.rotation.set(roll, yaw, pitch, 'YXZ');

      // Bow slam spray detection
      bowSprayCooldown = Math.max(0, bowSprayCooldown - dt);
      const bowY = heave + Math.sin(pitch) * 5.2;
      const bowVel = (bowY - prevBowY) / dt;
      prevBowY = bowY;
      if (bowSprayCooldown <= 0 && bowVel < -0.8 && bowY < hBow + 0.15) {
        bowSprayCooldown = 0.35;
        for (let i = 0; i < 18; i++) {
          const ang = (Math.random() - 0.5) * Math.PI;
          emitParticle(
            bowSample.wx,
            Math.max(bowY, hBow) + 0.18,
            bowSample.wz,
            Math.cos(yaw + ang),
            -Math.sin(yaw + ang)
          );
        }
      }

      // Integrate world-space spray droplets under gravity
      for (let i = 0; i < SPRAY_COUNT; i++) {
        if (sprayLife[i] >= sprayMax[i]) continue;
        sprayLife[i] += dt;
        if (sprayLife[i] >= sprayMax[i]) {
          sprayPos[i * 3 + 1] = -999;
          continue;
        }
        sprayVel[i * 3 + 1] -= 9.8 * dt;
        sprayPos[i * 3] += sprayVel[i * 3] * dt;
        sprayPos[i * 3 + 1] += sprayVel[i * 3 + 1] * dt;
        sprayPos[i * 3 + 2] += sprayVel[i * 3 + 2] * dt;
      }
      sprayPosAttr.needsUpdate = true;
    },
  };
}

export function createRealisticSeabirds(): RealisticSeabirds {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#edf3f8', roughness: 0.55 });
  const tipMat = new THREE.MeshStandardMaterial({ color: '#263242', roughness: 0.65 });

  const birds: {
    pivot: THREE.Group;
    bird: THREE.Group;
    wL: THREE.Group;
    wR: THREE.Group;
    speed: number;
    phase: number;
    baseY: number;
  }[] = [];

  for (let i = 0; i < 7; i++) {
    const pivot = new THREE.Group();
    const bird = new THREE.Group();

    const fuselage = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), bodyMat);
    fuselage.scale.set(0.9, 0.75, 2.3);
    bird.add(fuselage);

    const wL = new THREE.Group();
    const innerL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.024, 0.15), bodyMat);
    innerL.position.x = 0.22;
    const outerL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.1), tipMat);
    outerL.position.set(0.58, -0.02, -0.03);
    outerL.rotation.y = -0.18;
    wL.add(innerL, outerL);

    const wR = new THREE.Group();
    const innerR = innerL.clone();
    innerR.position.x = -0.22;
    const outerR = outerL.clone();
    outerR.position.set(-0.58, -0.02, -0.03);
    outerR.rotation.y = 0.18;
    wR.add(innerR, outerR);

    bird.add(wL, wR);

    const radius = 6.5 + i * 2.4;
    const baseY = 4.6 + (i % 4) * 1.45;
    bird.position.set(radius, baseY, 0);
    pivot.add(bird);
    pivot.rotation.y = (i / 7) * Math.PI * 2;
    group.add(pivot);

    birds.push({
      pivot,
      bird,
      wL,
      wR,
      speed: 0.22 + (i % 3) * 0.05,
      phase: i * 1.3,
      baseY,
    });
  }

  return {
    group,
    update: (time: number, dt: number) => {
      for (const b of birds) {
        b.pivot.rotation.y += b.speed * dt;
        const flap = Math.sin(time * 5.2 + b.phase);
        b.wL.rotation.z = flap * 0.42;
        b.wR.rotation.z = -flap * 0.42;
        b.bird.position.y = b.baseY + Math.sin(time * 1.4 + b.phase) * 0.3;
      }
    },
  };
}
