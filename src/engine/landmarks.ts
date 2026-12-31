import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { retainResources } from './resources';
import { createRusticleTexture, createSeabedTexture } from './textures';

// Soft axial falloff and a grazing-angle fade remove the hard shell of the lamp.
function searchBeam() {
  return new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying float light;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        float profile=abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));
        light=pow(profile,1.6)*smoothstep(0.,.84,uv.y);
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader: `
      varying float light;
      void main(){gl_FragColor=vec4(.39,.82,1.,light*.13);}
    `
  });
}

function erode(geometry: THREE.BufferGeometry) {
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i);
    p.setY(i,p.getY(i)+.14*Math.sin(x*3+z)*Math.cos(z*5)-.025*(x*x+z*z));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export interface AnimatedLandmark {
  group: THREE.Group;
  animate: (time: number, dt: number) => void;
  upgrade?: (isActive: () => boolean) => Promise<(() => void) | undefined>;
}

/**
 * Museum-grade RMS Titanic Bow Section (3.800 m) with hovering Explorer ROV spotlights
 */
function createTitanicWreck(): AnimatedLandmark {
  const group = new THREE.Group();

  const { map: rustMap, bumpMap: rustBump } = createRusticleTexture();
  const hullMat = new THREE.MeshStandardMaterial({
    map: rustMap,
    bumpMap: rustBump,
    roughnessMap: rustBump,
    bumpScale: 0.14,
    roughness: 0.88,
    metalness: 0.28,
    side: THREE.DoubleSide,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: '#2b1e1a',
    bumpMap: rustBump,
    roughnessMap: rustBump,
    bumpScale: 0.1,
    roughness: 0.9,
    metalness: 0.35,
  });
  const rusticleMat = new THREE.MeshStandardMaterial({
    color: '#8f4421',
    roughness: 0.92,
  });
  const deckWoodMat = new THREE.MeshStandardMaterial({
    color: '#34261c',
    roughness: 0.9,
  });

  // 1. Abyssal silt mound beneath the bow
  const { map: siltMap, bumpMap: siltBump } = createSeabedTexture();
  const siltGeo = new THREE.SphereGeometry(5.5, 90, 52);
  siltGeo.scale(1.3, 0.18, 0.9);
  erode(siltGeo);
  const siltMesh = new THREE.Mesh(
    siltGeo,
    new THREE.MeshStandardMaterial({
      map: siltMap,
      bumpMap: siltBump,
      bumpScale: 0.45,
      color: '#809399',
      roughness: 0.95,
    })
  );
  siltMesh.position.set(0, -1.58, 0);
  group.add(siltMesh);

  // 2. Sculpted Lofted Titanic Bow Section (aft break at x = -3.8 -> sharp stem prow at x = +4.6)
  const stations = [
    { x: -3.8, halfBeam: 1.52, deckY: 0.85, keelY: -1.1 },
    { x: -2.4, halfBeam: 1.42, deckY: 0.95, keelY: -1.1 },
    { x: -0.9, halfBeam: 1.24, deckY: 1.12, keelY: -1.08 },
    { x: 0.7, halfBeam: 0.98, deckY: 1.32, keelY: -1.04 },
    { x: 2.2, halfBeam: 0.64, deckY: 1.52, keelY: -0.98 },
    { x: 3.5, halfBeam: 0.28, deckY: 1.72, keelY: -0.88 },
    { x: 4.55, halfBeam: 0.025, deckY: 1.92, keelY: -0.72 },
  ];

  const segsV = 14;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const u = i / (stations.length - 1);
    for (let j = 0; j <= segsV; j++) {
      const v = j / segsV;
      const t = v * 2 - 1;
      const absT = Math.abs(t);
      const sign = t < 0 ? -1 : 1;

      const z = sign * s.halfBeam * Math.pow(absT, 0.56);
      const y = THREE.MathUtils.lerp(s.keelY, s.deckY, Math.pow(absT, 1.45));
      pos.push(s.x, y, z);
      uvs.push(u * 2.0, 1.0 - v);
    }
  }

  const stride = segsV + 1;
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < segsV; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      idx.push(a, b, d, b, c, d);
    }
  }

  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeo.setIndex(idx);
  hullGeo.computeVertexNormals();

  const shipBody = new THREE.Group();
  // Slight natural seabed list & nose-down embedment
  shipBody.rotation.set(0.05, 0.28, -0.06);

  const hullMesh = new THREE.Mesh(hullGeo, hullMat);
  shipBody.add(hullMesh);

  // Forecastle Deck Planked Top
  const deckShape = new THREE.Shape();
  deckShape.moveTo(-3.8, -1.52);
  deckShape.lineTo(0.7, -0.98);
  deckShape.quadraticCurveTo(3.2, -0.45, 4.55, 0);
  deckShape.quadraticCurveTo(3.2, 0.45, 0.7, 0.98);
  deckShape.lineTo(-3.8, 1.52);
  deckShape.closePath();

  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.08, bevelEnabled: false });
  deckGeo.rotateX(Math.PI / 2);
  const deckMesh = new THREE.Mesh(deckGeo, deckWoodMat);
  deckMesh.position.y = 1.38;
  deckMesh.rotation.z = 0.14;
  shipBody.add(deckMesh);

  // Iconic Titanic V-shaped Bow Railings, Stanchions, Anchor Crane & Bridge Superstructure
  const railCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.2, 1.38, 1.12),
    new THREE.Vector3(2.2, 1.76, 0.64),
    new THREE.Vector3(4.52, 2.14, 0.04),
  ]);
  const railCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.2, 1.38, -1.12),
    new THREE.Vector3(2.2, 1.76, -0.64),
    new THREE.Vector3(4.52, 2.14, -0.04),
  ]);
  const lowerRailL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.2, 1.24, 1.12),
    new THREE.Vector3(2.2, 1.62, 0.64),
    new THREE.Vector3(4.52, 2.0, 0.04),
  ]);
  const lowerRailR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.2, 1.24, -1.12),
    new THREE.Vector3(2.2, 1.62, -0.64),
    new THREE.Vector3(4.52, 2.0, -0.04),
  ]);
  shipBody.add(
    new THREE.Mesh(new THREE.TubeGeometry(railCurveL, 16, 0.026, 6, false), rusticleMat),
    new THREE.Mesh(new THREE.TubeGeometry(railCurveR, 16, 0.026, 6, false), rusticleMat),
    new THREE.Mesh(new THREE.TubeGeometry(lowerRailL, 16, 0.018, 6, false), rusticleMat),
    new THREE.Mesh(new THREE.TubeGeometry(lowerRailR, 16, 0.018, 6, false), rusticleMat)
  );

  // Vertical railing stanchions along both bow rails
  for (let s = 0; s <= 8; s++) {
    const u = s / 8;
    const pL = railCurveL.getPoint(u);
    const pR = railCurveR.getPoint(u);
    const stL = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 5), rusticleMat);
    stL.position.set(pL.x, pL.y - 0.12, pL.z);
    const stR = stL.clone();
    stR.position.set(pR.x, pR.y - 0.12, pR.z);
    shipBody.add(stL, stR);
  }

  // Signature bow anchor crane + hawsepipes + bower anchors + capstans
  const cranePost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.95, 7), darkIronMat);
  cranePost.position.set(3.45, 2.0, 0.0);
  const craneArm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 1.05, 7), darkIronMat);
  craneArm.position.set(3.82, 2.38, 0.0);
  craneArm.rotation.z = -1.05;
  shipBody.add(cranePost, craneArm);

  for (const side of [-1, 1]) {
    const anchor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.66, 0.14), darkIronMat);
    anchor.position.set(3.2, 1.05, side * 0.44);
    anchor.rotation.z = 0.25;
    shipBody.add(anchor);

    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.95, 6), darkIronMat);
    chain.rotation.z = Math.PI / 2;
    chain.position.set(2.35, 1.65, side * 0.28);
    shipBody.add(chain);
  }
  const capstan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.42, 10), darkIronMat);
  capstan.position.set(2.6, 1.75, 0);
  const capstan2 = capstan.clone();
  capstan2.position.set(1.9, 1.62, 0);
  shipBody.add(capstan, capstan2);

  // Cargo Hatch Coaming + Multi-tier Bridge Superstructure & Promenade Window Row + Collapsed Foremast
  const hatch = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 0.98), darkIronMat);
  hatch.position.set(0.75, 1.45, 0);
  const bridgeLower = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.95, 2.45), hullMat);
  bridgeLower.position.set(-2.25, 1.35, 0);
  const bridgeUpper = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.62, 2.05), darkIronMat);
  bridgeUpper.position.set(-2.45, 2.05, 0);
  shipBody.add(hatch, bridgeLower, bridgeUpper);

  // Darkened promenade deck windows along superstructure sides
  const windowVoidMat = new THREE.MeshBasicMaterial({ color: '#05080f' });
  for (const side of [-1, 1]) {
    for (let w = 0; w < 5; w++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.06), windowVoidMat);
      win.position.set(-1.45 - w * 0.36, 1.48, side * 1.24);
      shipBody.add(win);
    }
  }

  // Collapsed Foremast + Crow's Nest
  const collapsedMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 4.6, 8), rusticleMat);
  collapsedMast.position.set(-0.55, 1.72, -0.45);
  collapsedMast.rotation.z = 1.22;
  collapsedMast.rotation.y = 0.28;
  const crowsNest = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 10), darkIronMat);
  crowsNest.position.set(0.55, 2.15, -0.2);
  shipBody.add(collapsedMast, crowsNest);

  // Jagged Torn Aft Hull Break Ribs
  for (let r = -3; r <= 3; r++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.45, 0.14), darkIronMat);
    rib.position.set(-3.85 - Math.abs(r) * 0.08, 0.1 + (r % 2) * 0.22, r * 0.42);
    rib.rotation.z = (r % 2 === 0 ? 1 : -1) * 0.24;
    shipBody.add(rib);
  }

  // Irregular mineral fringes under the deck follow the actual hull stations.
  const fringes = new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,7,4), rusticleMat, 240);
  const dummy = new THREE.Object3D();
  for (let i=0;i<fringes.count;i++) {
    const k = i % (stations.length-1);
    const a = stations[k], b = stations[k+1];
    const f = (i*.61803399)%1;
    const side = i%12 < 6 ? 1 : -1;
    const length = .064+.66*((i*.4142)%1)**3;
    const w = .009 + .044*f;
    dummy.position.set(THREE.MathUtils.lerp(a.x,b.x,f),
      THREE.MathUtils.lerp(a.deckY,b.deckY,f)-length*.48,
      side*THREE.MathUtils.lerp(a.halfBeam,b.halfBeam,f));
    dummy.rotation.set(Math.PI+.11*Math.cos(i),0,.12*Math.sin(i*2));
    dummy.scale.set(w,length,w);
    dummy.updateMatrix();
    fringes.setMatrixAt(i,dummy.matrix);
    fringes.setColorAt(i,new THREE.Color().setScalar(.35+.58*((i*.7548)%1)));
  }
  shipBody.add(fringes);
  group.add(shipBody);
  const original = new THREE.Box3().setFromObject(shipBody);

  // 3. Hovering Autonomous Explorer ROV shining searchlights onto Titanic's prow!
  const rovPivot = new THREE.Group();
  const rovBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.48, 0.55),
    new THREE.MeshStandardMaterial({ color: '#f0a629', metalness: 0.4, roughness: 0.35 })
  );
  rovPivot.position.set(5.8, 2.45, 2.2);
  rovPivot.add(rovBody);
  const steel = new THREE.MeshStandardMaterial({color: '#374658',metalness:.76,roughness:.28});
  const lens = new THREE.MeshStandardMaterial({color:'#cceeff',emissive:'#79dfff',emissiveIntensity:3.5});
  for (const side of [-1,1]) {
    const guard = new THREE.Mesh(new THREE.TorusGeometry(.24,.028,6,28),steel);
    guard.position.set(.1,0,side*.34);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(.10,.12,.36,16),steel);
    pod.rotation.z=Math.PI/2;
    pod.position.set(-.22,-.1,side*.29);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.084,12,8),lens);
    lamp.position.set(-.4,-.1,side*.29);
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(.026,.026,.97,8),steel);
    skid.rotation.z=Math.PI/2;
    skid.position.set(0,-.26,side*.26);
    rovPivot.add(guard,pod,lamp,skid);
  }

  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(2.4, 1.2, 0.2);
  group.add(spotTarget);

  const spot = new THREE.SpotLight('#b8f4ff', 185, 32, Math.PI / 3.4, 0.55, 1.15);
  spot.position.set(5.8, 2.45, 2.2);
  spot.target = spotTarget;
  group.add(spot);

  // Dedicated ambient fill around Titanic's bow & bridge so the rusticles and hull gleam clearly at 3.800 m
  const wreckFill = new THREE.PointLight('#ffd0a3', 18, 24, 1.25);
  wreckFill.position.set(1.8, 3.6, 3.8);
  group.add(wreckFill);

  // Subtle volumetric light cone from hovering ROV
  const coneGeo = new THREE.ConeGeometry(2.3, 5.4, 16, 1, true);
  coneGeo.translate(0, -2.7, 0);
  const coneMat = searchBeam();
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.copy(rovPivot.position);
  cone.lookAt(spotTarget.position);
  cone.rotateX(-Math.PI / 2);
  group.add(cone, rovPivot);

  return {
    group,
    async upgrade(isActive) {
      const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
        .loadAsync(`${import.meta.env.BASE_URL}landmarks/titanic.glb`);
      const release = retainResources(scene);
      if (!isActive()) {
        release();
        return;
      }
      const bounds = new THREE.Box3().setFromObject(scene);
      const length = bounds.max.x - bounds.min.x;
      if (!Number.isFinite(length) || length <= 0) {
        release();
        return;
      }
      const scale = (original.max.x - original.min.x) / length;
      scene.scale.setScalar(scale);
      const center = bounds.getCenter(new THREE.Vector3());
      const target = original.getCenter(new THREE.Vector3());
      scene.position.set(target.x - center.x * scale, original.min.y - bounds.min.y * scale,
        target.z - center.z * scale);
      const rustTint = new THREE.Color('#8c624a');
      const treated = new Set<THREE.MeshStandardMaterial>();
      scene.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          if (!(material instanceof THREE.MeshStandardMaterial) || treated.has(material)) continue;
          treated.add(material);
          material.color.multiply(rustTint);
          material.roughness = Math.max(material.roughness, 0.82);
        }
      });
      scene.name = 'Titanic Wreck (Remake)';
      shipBody.visible = false;
      group.add(scene);
      return release;
    },
    animate: (t) => {
      rovPivot.position.y = 2.45 + Math.sin(t * 1.4) * 0.16;
      rovPivot.position.x = 5.8 + Math.cos(t * 0.8) * 0.2;
      cone.position.copy(rovPivot.position);
      cone.lookAt(spotTarget.position);
      cone.rotateX(-Math.PI / 2);
      spot.position.copy(rovPivot.position);
    },
  };
}

/**
 * USS Samuel B. Roberts (DE-413) — World's deepest known shipwreck (6.895 m)
 */
function createSammyBWreck(): AnimatedLandmark {
  const group = new THREE.Group();
  const { map: rustMap, bumpMap: rustBump } = createRusticleTexture();
  const navalRustMat = new THREE.MeshStandardMaterial({
    map: rustMap,
    bumpMap: rustBump,
    roughnessMap: rustBump,
    bumpScale: 0.12,
    color: '#6b727a',
    roughness: 0.85,
    metalness: 0.32,
  });

  const ledge = new THREE.Mesh(
    erode(new THREE.IcosahedronGeometry(3.6, 7)),
    new THREE.MeshStandardMaterial({ ...createSeabedTexture(), color: '#637784', roughness: 0.95 })
  );
  ledge.scale.set(1.6, 0.35, 1.1);
  ledge.position.y = -1.68;
  group.add(ledge);

  const ship = new THREE.Group();
  ship.rotation.set(0.12, -0.35, 0.08);

  const outline = new THREE.Shape();
  outline.moveTo(-2.9,-.49);
  outline.bezierCurveTo(-.8,-.58,1.95,-.48,2.95,0);
  outline.bezierCurveTo(1.95,.48,-.8,.58,-2.9,.49);
  outline.closePath();
  const plating = new THREE.ExtrudeGeometry(outline,{depth:1.12,steps:7,bevelThickness:.025,bevelSize:.035,bevelSegments:3});
  plating.rotateX(-Math.PI/2);
  const vertices=plating.attributes.position;
  for(let i=0;i<vertices.count;i++) {
    const x=vertices.getX(i), y=vertices.getY(i), z=vertices.getZ(i);
    const tear=Math.max(0,-x-2.3)*Math.sin(y*27+z*4);
    vertices.setXYZ(i,x+.23*tear,y-.81+.018*x*x+.06*tear,z*(.53+.45*y));
  }
  plating.computeVertexNormals();
  ship.add(new THREE.Mesh(plating,navalRustMat));
  const porthole = new THREE.MeshStandardMaterial({color:'#060a0b'});
  for(const side of [-1,1]) {
    for(let k=0;k<9;k++) {
      const slot=new THREE.Mesh(new THREE.CylinderGeometry(.064,.064,.056,12),porthole);
      slot.rotation.x=Math.PI/2;
      slot.position.set(-1.84+k*.18,.708,side*.38);
      ship.add(slot);
    }
    const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
      Array.from({length:12},(_,k)=>new THREE.Vector3(k*.48-2.58,.49+.09*Math.cos(k),side*(.46-.013*k**1.47)))
    ),36,.017,5,false),navalRustMat);
    ship.add(rail);
  }

  const deckhouse = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.72, 0.75), navalRustMat);
  deckhouse.position.set(-1.1, 0.58, 0);
  ship.add(deckhouse);

  // 5-inch forward gun turret
  const turret = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.42, 0.55), navalRustMat);
  turret.position.set(1.1, 0.55, 0);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.15, 8), navalRustMat);
  barrel.rotation.z = -1.35;
  barrel.position.set(1.72, 0.66, 0);
  ship.add(turret, barrel);

  group.add(ship);

  const light = new THREE.PointLight('#7cd4ff', 14, 16, 1.4);
  light.position.set(.5, 2.5, 3.5);
  light.intensity = 42;
  group.add(light);

  return {
    group,
    animate: () => {
      // Static wreck on Hadal ledge
    },
  };
}

/**
 * DSV Derin Keşif Denizaltısı — Alvin-style manned deep submergence vehicle (750 m)
 */
function createDeepSubmersible(): AnimatedLandmark {
  const group = new THREE.Group();
  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: '#e8f0f8',
    roughness: 0.25,
    metalness: 0.15,
    clearcoat: 0.65,
  });
  const coralMat = new THREE.MeshStandardMaterial({
    color: '#ff6b4a',
    roughness: 0.35,
    metalness: 0.25,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: '#66788f',
    metalness: 0.78,
    roughness: 0.28,
  });

  // Main streamlined syntactic foam body
  const bodyGeo = new THREE.SphereGeometry(1.15, 22, 18);
  bodyGeo.scale(1.85, 0.88, 0.85);
  group.add(new THREE.Mesh(bodyGeo, whiteMat));

  // Conning tower sail
  const sail = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 0.95, 14), coralMat);
  sail.position.set(0.35, 0.95, 0);
  group.add(sail);

  // Bow acrylic observation viewport with warm lit cockpit inside
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.54, 18, 16),
    new THREE.MeshPhysicalMaterial({
      color: '#bfefff',
      emissive: '#ffaa44',
      emissiveIntensity: 0.55,
      roughness: 0.06,
      transmission: 0.5,
      transparent: true,
      opacity: 0.85,
    })
  );
  dome.position.set(1.88, -0.05, 0);
  group.add(dome);
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#052336', clearcoat: 1, roughness: .1, metalness: .28,
  });
  for(const side of [-1,1]){
    const runner = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.55,-.7,side*.5), new THREE.Vector3(-1.38,-1.08,side*.62),
      new THREE.Vector3(1.23,-1.08,side*.62), new THREE.Vector3(1.66,-.59,side*.47)
    ]),30,.054,8,false),titaniumMat);
    group.add(runner);
    for (const x of [-.59,.12,.83]){
      const z=side*.973*Math.sqrt(1-(x/2.13)**2);
      const frame = new THREE.Mesh(new THREE.TorusGeometry(.201,.041,9,28),titaniumMat);
      frame.position.set(x,.08,z);
      frame.rotation.y=side*x*.25;
      const pane=new THREE.Mesh(new THREE.SphereGeometry(.184,20,12),glass);
      pane.scale.z=.44;
      pane.position.copy(frame.position);
      pane.rotation.copy(frame.rotation);
      group.add(frame,pane);
    }
    const ballast=new THREE.Mesh(new THREE.CapsuleGeometry(.112,1.94,6,14),coralMat);
    ballast.rotation.z=Math.PI/2;
    ballast.position.set(-.15,-.52,side*.82);
    group.add(ballast);
    const motor=new THREE.Mesh(new THREE.TorusGeometry(.235,.068,8,28),titaniumMat);
    motor.position.set(-1.41,.18,side*.77);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.058,24),glass);
    rotor.rotation.x=Math.PI/2;
    rotor.position.copy(motor.position);
    group.add(motor,rotor);
    for(let k=0;k<3;k++){
      const strut=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.44,8),titaniumMat);
      strut.position.copy(motor.position);
      strut.position.z+=side*.04;
      strut.rotation.z=k*Math.PI/3;
      group.add(strut);
    }
  }
  const hatch = new THREE.Mesh(new THREE.TorusGeometry(.37,.055,8,30),titaniumMat);
  hatch.rotation.x=Math.PI/2;
  hatch.position.set(.35,1.42,0);
  group.add(hatch);
  for(const x of [-1.1,1.35]){
    const seam = new THREE.Mesh(new THREE.TorusGeometry(.99*Math.sqrt(1-(x/2.13)**2),.027,6,48),titaniumMat);
    seam.rotation.y=Math.PI/2;
    seam.position.x=x;
    group.add(seam);
  }

  // Dual robotic manipulator arms
  for (const side of [-0.52, 0.52]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.15, 8), titaniumMat);
    arm.rotation.z = -1.2;
    arm.position.set(1.95, -0.52, side);
    group.add(arm);
  }

  // Spinning rear shrouded thruster
  const thruster = new THREE.Group();
  thruster.position.set(-2.22, 0, 0);
  const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 18), coralMat);
  shroud.rotation.y = Math.PI / 2;
  const blades = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.14), titaniumMat);
  thruster.add(shroud, blades);
  group.add(thruster);

  // Dual forward searchlight beams
  const beamGeo = new THREE.ConeGeometry(1.45, 5.6, 16, 1, true);
  beamGeo.translate(0, -2.8, 0);
  const beamMat = searchBeam();
  for (const side of [-0.45, 0.45]) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(2.05, 0.25, side);
    beam.rotation.z = Math.PI / 2 - 0.15;
    group.add(beam);
  }

  const subLight = new THREE.PointLight('#8ceeff', 10, 14, 1.5);
  subLight.position.set(2.5, 0.2, 0);
  group.add(subLight);

  return {
    group,
    animate: (t) => {
      blades.rotation.x = t * 9.0;
      group.position.y += Math.sin(t * 1.3) * 0.0018;
      group.rotation.z = Math.sin(t * 0.9) * 0.03;
    },
  };
}

export function createLandmarkModel(modelKey: string): AnimatedLandmark {
  switch (modelKey) {
    case 'titanic':
      return createTitanicWreck();
    case 'sammy_b':
      return createSammyBWreck();
    case 'deep_sub':
    default:
      return createDeepSubmersible();
  }
}
