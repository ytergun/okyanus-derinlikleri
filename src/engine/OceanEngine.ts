import * as THREE from 'three';
import { DiveOptics } from './optics';
import { retainResources } from './resources';
import {
  CREATURES,
  CreatureInfo,
  depthToWorldY,
  getTelemetryAtDepth,
  InspectableItem,
  LANDMARKS,
  scrollToDepth,
  scrollToWorldY,
  TelemetrySnapshot,
} from '../data/oceanData';
import { createOceanEnvironment, OceanEnvironment } from './environment';
import { loadDiveModel } from './diveModels';
import { MarineSnow } from './MarineSnow';
import { AnimatedLandmark, createLandmarkModel } from './landmarks';
import { createCreatureModel, ProceduralCreature } from './procedural/species';
import { createSkyDomeMaterial } from './shaders';
import { intersectSurface } from './waves';
import { HULL } from './europa';

const SUN_SURFACE_COLOR = new THREE.Color('#fff4e8');
const SUN_DEEP_COLOR = new THREE.Color('#5fb4d6');
const HEMI_SURFACE_COLOR = new THREE.Color('#a8ecff');
const HEMI_DEEP_COLOR = new THREE.Color('#2a6f9a');
const CENTER_NDC = new THREE.Vector2(0, 0);
const _closestPt = new THREE.Vector3();
const _hitPlane = new THREE.Vector3();


export interface HoveredItemState {
  item: InspectableItem;
  screenX: number;
  screenY: number;
}

export interface OceanEngineCallbacks {
  onTelemetry: (
    telemetry: TelemetrySnapshot,
    scrollProgress: number,
    scrollVelocity: number
  ) => void;
  onHoverItem: (hovered: HoveredItemState | null) => void;
  onSelectItem: (item: InspectableItem) => void;
  onReady: () => void;
}

interface PlacedCreature3D {
  item: CreatureInfo;
  model: ProceduralCreature | null;
  hitbox: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseScale: number;
  facing: 1 | -1;
  startle: number;
  fleeX: number;
  fleeZ: number;
  timeWarp: number;
  hoverScale: number;
}

interface PlacedLandmark3D {
  item: InspectableItem;
  landmark: AnimatedLandmark | null;
  lights: (THREE.SpotLight | THREE.PointLight)[];
  hitbox: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseScale: number;
  rotY: number;
  hoverScale: number;
}

function lerpColor(target: THREE.Color, stops: { depth: number; hex: string }[], depth: number) {
  if (depth <= stops[0].depth) {
    target.set(stops[0].hex);
    return;
  }
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (depth <= b.depth) {
      const u = (depth - a.depth) / (b.depth - a.depth);
      const ca = new THREE.Color(a.hex);
      const cb = new THREE.Color(b.hex);
      target.copy(ca).lerp(cb, u);
      return;
    }
  }
  target.set(stops[stops.length - 1].hex);
}

const FOG_COLOR_STOPS = [
  { depth: -40, hex: '#9ec4d8' },
  { depth: 0, hex: '#1a7f9c' },
  { depth: 30, hex: '#11698a' },
  { depth: 200, hex: '#06395e' },
  { depth: 1000, hex: '#021428' },
  { depth: 4000, hex: '#010812' },
  { depth: 6000, hex: '#01050d' },
  { depth: 10935, hex: '#010308' },
];

function getCreatureAnchor(c: CreatureInfo): { x: number; z: number; scale: number; facing: 1 | -1 } {
  // Place creatures cleanly on the half of the ocean opposite their StorySections card:
  // epipelagic(left)->right(+); mesopelagic(right)->left(-); bathypelagic(left)->right(+);
  // abyssopelagic(right)->left(-); hadal(left)->right(+)
  const rightSideZones = new Set(['epipelagic', 'bathypelagic', 'hadal']);
  const dir = rightSideZones.has(c.zoneId) ? 1 : -1;
  const idxHash = c.depthMeters % 3;
  const x = c.id === 'tube-worms' ? 1.8 : dir * (4.1 + idxHash * 0.4);
  const z = -2.4 - idxHash * 0.45;
  const facing: 1 | -1 = dir === 1 ? -1 : 1;
  return { x, z, scale: c.scale * 1.15, facing };
}

function getLandmarkPlacement(item: InspectableItem): {
  x: number;
  z: number;
  scale: number;
  rotY: number;
  hitSize: [number, number, number];
} {
  if (item.id === 'titanic') {
    return { x: 3.4, z: -1.6, scale: 1.25, rotY: -0.38, hitSize: [11, 5.8, 5.5] };
  }
  if (item.id === 'sammy-b') {
    return { x: -4.2, z: -2.4, scale: 1.15, rotY: 0.42, hitSize: [8, 4.5, 4.5] };
  }
  return { x: -4.2, z: -2.2, scale: 1.18, rotY: 0.25, hitSize: [6.5, 4.2, 4.2] };
}

export class OceanEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private optics: DiveOptics;
  private camera: THREE.PerspectiveCamera;
  private env: OceanEnvironment;
  private marineSnow: MarineSnow;
  private placedCreatures: PlacedCreature3D[] = [];
  private placedLandmarks: PlacedLandmark3D[] = [];
  private hitboxes: THREE.Mesh[] = [];
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rovHeadlamp: THREE.PointLight;
  private diveLight: THREE.SpotLight;
  private diveTarget: THREE.Object3D;
  // Keep shader light counts stable when landmarks enter or leave the scene.
  private surveySpot = new THREE.SpotLight(0xffffff,0);
  private surveyFill = new THREE.PointLight(0xffffff,0);
  private hoverLight: THREE.PointLight;
  private fog: THREE.FogExp2;
  private clearColor = new THREE.Color('#9ec4d8');

  private callbacks: OceanEngineCallbacks;
  private targetScrollT = 0;
  private smoothScrollT = 0;
  private prevSmoothT = 0;
  private currentDepth = -40;
  private pointerNdc = new THREE.Vector2(99, 99);
  private pointerActive = false;
  private lastRippleTime = -1;
  private pointerClient = { x: 0, y: 0 };
  private parallaxTarget = new THREE.Vector2(0, 0);
  private parallaxSmooth = new THREE.Vector2(0, 0);
  private raycaster = new THREE.Raycaster();
  private hoveredId: string | null = null;

  private animFrameId = 0;
  private paused = false;
  private lastProgress = -1;
  private lastVelocity = 0;
  private hoverX = 0;
  private hoverY = 0;
  private releaseScene: () => void;
  private compiling = new Map<THREE.Group, Promise<void>>();
  private releases = new Map<THREE.Group, () => void>();
  private requestedDiveModels = new WeakSet<THREE.Group>();
  private slowSeconds = 0;
  private reducedRatio = false;
  private clock = new THREE.Clock();
  private lastTelemetryTime = 0;
  private disposed = false;
  private preloadTask: number | null = null;

  constructor(container: HTMLElement, callbacks: OceanEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setClearColor(this.clearColor, 0);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.optics = new DiveOptics(this.renderer);
    this.fog = new THREE.FogExp2('#0b5d7a', 0.014);
    this.scene.fog = this.fog;

    this.setupEnvironmentReflections();

    this.camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      400
    );
    this.camera.position.set(0, 5.2, 16.5);

    this.hemiLight = new THREE.HemisphereLight('#a8ecff', '#071b30', 1.4);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffd8ad', 2.2);
    this.sunLight.position.set(-9, 28, 16);
    if (container.clientWidth >= 960) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024,1024);
      Object.assign(this.sunLight.shadow.camera, {left:-14,right:14,top:14,bottom:-14,near:1,far:70});
      this.sunLight.shadow.camera.updateProjectionMatrix();
      this.sunLight.shadow.normalBias = 0.017;
      this.sunLight.shadow.bias = -0.00012;
    }
    this.scene.add(this.sunLight);

    // Subtle ROV underwater headlamp illuminating deep-sea 3D models
    this.rovHeadlamp = new THREE.PointLight('#94ebff', 0, 38, 1.3);
    this.scene.add(this.rovHeadlamp);

    // Cursor-driven abyssal dive flashlight
    this.diveTarget = new THREE.Object3D();
    this.diveTarget.position.set(0, 0, -5);
    this.scene.add(this.diveTarget);

    this.diveLight = new THREE.SpotLight('#d6f3ff', 0, 36, 0.42, 0.55, 1.3);
    this.diveLight.target = this.diveTarget;
    this.scene.add(this.diveLight, this.surveySpot, this.surveySpot.target, this.surveyFill);

    // Cyan hover highlight aura around hovered creature or wreck
    this.hoverLight = new THREE.PointLight('#8ff3ff', 0, 7);
    this.scene.add(this.hoverLight);

    this.env = createOceanEnvironment(this.scene);
    this.marineSnow = new MarineSnow(this.scene);

    // 1. Register all 18 procedural Three.js living creatures (built lazily per frame so startup never freezes)
    const sphereHitGeo = new THREE.SphereGeometry(2.15, 8, 8);
    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });

    for (const c of CREATURES) {
      const { x, z, scale, facing } = getCreatureAnchor(c);
      const wy = c.id === 'tube-worms' ? -417.95 : depthToWorldY(c.depthMeters);

      const hitbox = new THREE.Mesh(sphereHitGeo, hitboxMat);
      hitbox.position.set(x, wy, z);
      hitbox.scale.setScalar(Math.max(0.95, scale * 0.95));
      hitbox.userData.item = c;
      this.scene.add(hitbox);

      this.placedCreatures.push({
        item: c,
        model: null,
        hitbox,
        baseX: x,
        baseY: wy,
        baseZ: z,
        baseScale: scale,
        facing,
        startle: 0,
        fleeX: 0,
        fleeZ: 0,
        timeWarp: 0,
        hoverScale: 1,
      });
    }

    // 2. Register historic wrecks & submersibles (built lazily per frame)
    const boxHitGeo = new THREE.BoxGeometry(1, 1, 1);
    for (const lm of LANDMARKS) {
      const { x, z, scale, rotY, hitSize } = getLandmarkPlacement(lm);
      const wy = depthToWorldY(lm.depthMeters);

      const hitbox = new THREE.Mesh(boxHitGeo, hitboxMat);
      hitbox.position.set(x, wy + 0.8, z);
      hitbox.rotation.y = rotY;
      hitbox.scale.set(hitSize[0], hitSize[1], hitSize[2]);
      hitbox.userData.item = lm;
      this.scene.add(hitbox);

      this.placedLandmarks.push({
        item: lm,
        landmark: null,
        lights: [],
        hitbox,
        baseX: x,
        baseY: wy,
        baseZ: z,
        baseScale: scale,
        rotY,
        hoverScale: 1,
      });
    }

    this.releaseScene = retainResources(this.scene);
    this.bindEvents();
    this.clock.start();
    this.animFrameId = requestAnimationFrame(this.loop);
    // Let the diver continue on a slow connection while the surface loads.
    void Promise.race([this.env.ready, new Promise(resolve => setTimeout(resolve, 2800))])
      .then(() => {
        if (!this.disposed) this.callbacks.onReady();
      });
  }

  private setupEnvironmentReflections() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    const skyMat = createSkyDomeMaterial();
    const skySphere = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), skyMat);
    envScene.add(skySphere);

    this.envRenderTarget = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.85;

    skySphere.geometry.dispose();
    skyMat.dispose();
    pmrem.dispose();
  }

  private helmKeys = new Set<string>();
  private helmTouch = new Set<string>();

  public helm(key: string, pressed: boolean) {
    if (pressed) this.helmTouch.add(key);
    else this.helmTouch.delete(key);
  }

  private onHelmKey = (event: KeyboardEvent) => {
    const key = event.code;
    if (!['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(key)) return;
    if (event.type === 'keyup') {
      this.helmKeys.delete(key);
    } else if (!this.paused && this.currentDepth < 0 && !event.ctrlKey && !event.metaKey &&
      !(event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))) {
      event.preventDefault();
      this.helmKeys.add(key);
    }
  };

  private clearHelm = () => {
    this.helmKeys.clear();
    this.helmTouch.clear();
  };

  public setScrollProgress(t: number) {
    this.targetScrollT = Math.max(0, Math.min(1, t));
  }

  private bindEvents() {
    window.addEventListener('keydown', this.onHelmKey);
    window.addEventListener('keyup', this.onHelmKey);
    window.addEventListener('blur', this.clearHelm);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('click', this.onClick);
  }

  public setPaused(paused: boolean) {
    if (this.disposed || this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.clearHelm();
      cancelAnimationFrame(this.animFrameId);
    } else {
      // Rebase the clock without advancing the simulation during the pause.
      const elapsed = this.clock.elapsedTime;
      this.clock.start();
      this.clock.elapsedTime = elapsed;
      this.animFrameId = requestAnimationFrame(this.loop);
    }
  }

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.setScrollProgress(window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight));
    if (this.paused) this.optics.render(this.scene, this.camera, this.clock.elapsedTime, this.currentDepth, this.pointerActive ? this.pointerNdc : CENTER_NDC);
  };

  private updatePointer(e: MouseEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerNdc.set(nx, ny);
    this.pointerActive = true;
    this.pointerClient.x = e.clientX;
    this.pointerClient.y = e.clientY;
    this.parallaxTarget.set(nx * 1.15, ny * 0.55);
  }

  private onPointerMove = (e: PointerEvent) => {
    if (this.paused) return;
    this.updatePointer(e);

    if (this.currentDepth >= 0 || this.overControls(e)) return;
    const now = this.clock.elapsedTime;
    const dragging = (e.buttons & 1) !== 0;
    if (now - this.lastRippleTime < (dragging ? 0.075 : 0.16)) return;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    if (intersectSurface(this.raycaster.ray, now, 55, _hitPlane, this.env.heightAt)) {
      this.lastRippleTime = now;
      this.env.addRipple(_hitPlane.x, _hitPlane.z, dragging ? 0.19 : 0.055);
    }
  };

  // React can remove the menu before the window listener runs.
  private overControls(e: MouseEvent) {
    return e.composedPath().some(node => node instanceof Element &&
      node.matches('button, input, a, dialog, [data-ui-interactive="true"]'));
  }

  private onClick = (e: MouseEvent) => {
    if (this.paused) return;
    if (this.overControls(e)) return;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitboxes, false);
    if (hits.length > 0) {
      const item = hits[0].object.userData.item as InspectableItem | undefined;
      if (item) {
        this.callbacks.onSelectItem(item);
        return;
      }
    }

    if (this.currentDepth < 0) {
      const surfHits = this.raycaster.intersectObjects(this.env.surfaceInteractives, false);
      if (surfHits.length > 0) {
        const fn = surfHits[0].object.userData.onInteract as (() => void) | undefined;
        fn?.();
        return;
      }
      if (intersectSurface(this.raycaster.ray, this.clock.elapsedTime, 68, _hitPlane, this.env.heightAt)) {
        this.env.splashAt(_hitPlane.x, _hitPlane.z);
      }

    }
  };

  private updateCameraAndAtmosphere(t: number, time: number, scrollVelocity: number): number {
    const depth = scrollToDepth(t);
    this.currentDepth = depth;
    const worldY = scrollToWorldY(t);

    this.parallaxSmooth.lerp(this.parallaxTarget, 0.06);

    const surfaceBlend = depth < 0 ? Math.min(1, Math.max(0, -depth / 40)) : 0;
    const portrait = this.container.clientWidth <= 768 && this.container.clientHeight > 440 ? 1 : 0;
    const offset = portrait * surfaceBlend * 6.94;
    const followX = (this.env.boat.group.position.x - HULL.x) * surfaceBlend;
    const followZ = (this.env.boat.group.position.z - HULL.z) * surfaceBlend;
    const camX = followX + offset + this.parallaxSmooth.x * 0.76 + Math.sin(time * 0.32) * 0.22;
    const waveBob = depth < 0 ? this.env.heightAt(camX, 6 + followZ, time) * 0.35 * surfaceBlend : 0;
    const camY = worldY + waveBob;
    const surfaceZ = Math.max(16.5, (36.8 - 20 * portrait) / this.camera.aspect - 5.5);
    const camZ = followZ + THREE.MathUtils.lerp(13.8 + portrait * 6, surfaceZ, surfaceBlend);

    const currentSway =
      depth > 0 ? Math.sin(time * 0.27) * 0.35 * THREE.MathUtils.clamp(depth / 50, 0, 1) : 0;
    const lookX = followX + offset + this.parallaxSmooth.x * 0.42 + currentSway;
    const lookY = THREE.MathUtils.lerp(worldY - 0.5, 1.65 + portrait * THREE.MathUtils.clamp(10.7 - 10 * this.camera.aspect, 3.1, 6.3), surfaceBlend);
    const lookZ = followZ + THREE.MathUtils.lerp(-3.5, -8.5, surfaceBlend);

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(lookX, lookY, lookZ);
    this.camera.rotateZ(
      THREE.MathUtils.clamp(scrollVelocity * 0.5, -0.05, 0.05) +
        (depth > 0 ? Math.sin(time * 0.37) * 0.01 : 0)
    );

    this.camera.updateMatrixWorld();
    const waveAtCam = this.env.heightAt(camX, camZ, time);
    const underwater = this.camera.position.y < waveAtCam;
    const effectiveDepth = underwater && depth < 5 ? 5 : depth;

    lerpColor(this.clearColor, FOG_COLOR_STOPS, effectiveDepth);
    this.fog.color.copy(this.clearColor);
    this.renderer.setClearColor(this.clearColor, 1);

    this.sunLight.shadow.autoUpdate = depth < 75;
    this.sunLight.color.lerpColors(
      SUN_SURFACE_COLOR,
      SUN_DEEP_COLOR,
      THREE.MathUtils.clamp(depth / 150, 0, 1)
    );
    this.hemiLight.color.lerpColors(
      HEMI_SURFACE_COLOR,
      HEMI_DEEP_COLOR,
      THREE.MathUtils.clamp(depth / 300, 0, 1)
    );

    if (!underwater && depth < 0) {
      this.fog.density = THREE.MathUtils.lerp(0.013, 0.0038, surfaceBlend);
      this.sunLight.intensity = 2.35;
      this.hemiLight.intensity = 1.45;
      this.rovHeadlamp.intensity = 0;
      this.scene.environmentIntensity = 0.92;
    } else if (depth <= 200) {
      const u = Math.max(0, depth) / 200;
      this.fog.density = THREE.MathUtils.lerp(0.013, 0.019, u);
      this.sunLight.intensity = THREE.MathUtils.lerp(2.1, 0.9, u);
      this.hemiLight.intensity = THREE.MathUtils.lerp(1.3, 0.75, u);
      this.rovHeadlamp.intensity = THREE.MathUtils.lerp(0.8, 2.2, u);
      this.scene.environmentIntensity = THREE.MathUtils.lerp(0.85, 0.48, u);
    } else if (depth <= 1000) {
      const u = (depth - 200) / 800;
      this.fog.density = THREE.MathUtils.lerp(0.019, 0.024, u);
      this.sunLight.intensity = THREE.MathUtils.lerp(0.9, 0.25, u);
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.75, 0.45, u);
      this.rovHeadlamp.intensity = THREE.MathUtils.lerp(2.2, 4.6, u);
      this.scene.environmentIntensity = THREE.MathUtils.lerp(0.48, 0.32, u);
    } else {
      this.fog.density = 0.025;
      this.sunLight.intensity = 0.14;
      this.hemiLight.intensity = 0.38;
      this.rovHeadlamp.intensity = 5.5;
      this.scene.environmentIntensity = 0.28;
    }

    this.rovHeadlamp.intensity += THREE.MathUtils.smoothstep(depth, 700, 1800) * 19;
    this.rovHeadlamp.position.set(
      this.camera.position.x,
      this.camera.position.y + 1.4,
      this.camera.position.z - 1.2
    );

    // Cursor-driven abyssal dive flashlight
    this.diveLight.position.copy(this.camera.position);
    this.raycaster.setFromCamera(this.pointerActive ? this.pointerNdc : CENTER_NDC, this.camera);
    this.diveTarget.position
      .copy(this.raycaster.ray.origin)
      .addScaledVector(this.raycaster.ray.direction, 14);
    this.diveLight.intensity = THREE.MathUtils.lerp(
      0,
      128,
      THREE.MathUtils.clamp((depth - 150) / 650, 0, 1)
    );

    return depth;
  }

  private updateHoverRaycast() {
    if (!this.pointerActive) return;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitboxes, false);
    if (hits.length > 0) {
      const item = hits[0].object.userData.item as InspectableItem | undefined;
      if (item) {
        if (this.hoveredId === item.id && this.hoverX === this.pointerClient.x &&
            this.hoverY === this.pointerClient.y) return;
        this.hoverX = this.pointerClient.x;
        this.hoverY = this.pointerClient.y;
        this.hoveredId = item.id;
        this.renderer.domElement.style.cursor = 'pointer';
        this.callbacks.onHoverItem({
          item,
          screenX: this.pointerClient.x,
          screenY: this.pointerClient.y,
        });
        return;
      }
    }

    if (this.currentDepth < 0) {
      const surfHits = this.raycaster.intersectObjects(this.env.surfaceInteractives, false);
      if (surfHits.length > 0) {
        if (this.hoveredId !== null) {
          this.hoveredId = null;
          this.callbacks.onHoverItem(null);
        }
        this.renderer.domElement.style.cursor = 'pointer';
        return;
      }
    }

    if (this.hoveredId !== null) {
      this.hoveredId = null;
      this.callbacks.onHoverItem(null);
    }
    this.renderer.domElement.style.cursor = 'default';
  }

  private unload(group: THREE.Group) {
    this.scene.remove(group);
    const release = this.releases.get(group);
    const ready = this.compiling.get(group);
    if (ready && release) void ready.then(release);
    else release?.();
    this.releases.delete(group);
  }

  private materializeNextModel(idle = false) {
    const camY = this.camera.position.y;
    let bestCreature: PlacedCreature3D | null = null;
    let bestCreatureDist = Infinity;

    for (const pc of this.placedCreatures) {
      const d = Math.abs(pc.baseY - camY);
      if (pc.model) {
        if (d > 110) {
          this.unload(pc.model.group);
          pc.model = null;
        } else if (this.currentDepth >= 0 && d < 46) {
          this.upgradeCreature(pc, pc.model);
        }
        continue;
      }
      if (d < bestCreatureDist) {
        bestCreatureDist = d;
        bestCreature = pc;
      }
    }

    let bestLandmark: PlacedLandmark3D | null = null;
    let bestLandmarkDist = Infinity;
    for (const lm of this.placedLandmarks) {
      const d = Math.abs(lm.baseY - camY);
      if (lm.landmark) {
        if (d > 110) {
          this.unload(lm.landmark.group);
          lm.lights.length = 0;
          lm.landmark = null;
        }
        continue;
      }
      if (d < bestLandmarkDist) {
        bestLandmarkDist = d;
        bestLandmark = lm;
      }
    }

    // Preload outside the 46/50 visibility limits, evict much farther away.
    const nearest = Math.min(bestCreatureDist, bestLandmarkDist);
    if (nearest > 75 || (nearest > 30 && Math.abs(this.targetScrollT-this.smoothScrollT)>.012)) return;

    // Visible subjects take priority. Prepare the rest between animation frames.
    if (!idle && nearest > 23 && typeof window.requestIdleCallback === 'function') {
      if (this.preloadTask === null) {
        this.preloadTask = window.requestIdleCallback(() => {
          this.preloadTask = null;
          if (!this.disposed && !this.paused) this.materializeNextModel(true);
        }, {timeout: 240});
      }
      return;
    }

    if (bestLandmark && bestLandmarkDist <= bestCreatureDist) {
      const built = createLandmarkModel(bestLandmark.item.modelKey);
      built.group.position.set(bestLandmark.baseX, bestLandmark.baseY, bestLandmark.baseZ);
      built.group.rotation.y = bestLandmark.rotY;
      built.group.scale.setScalar(bestLandmark.baseScale);
      built.group.visible = bestLandmarkDist < 50;
      this.releases.set(built.group, retainResources(built.group));
      this.scene.add(built.group);
      bestLandmark.landmark = built;
      void built.upgrade?.(() => this.releases.has(built.group)).then(release => {
        if (!release) return;
        const originalRelease = this.releases.get(built.group);
        if (!originalRelease) {
          release();
          return;
        }
        this.releases.set(built.group, () => {
          release();
          originalRelease();
        });
        this.warmShaders(built.group);
      }).catch(error => console.warn('Titanic modeli yüklenemedi', error));
      const lights = bestLandmark.lights;
      built.group.traverse(obj => {
        if (obj instanceof THREE.SpotLight || obj instanceof THREE.PointLight) {
          lights.push(obj);
          obj.visible = false;
        }
      });
      this.warmShaders(built.group);
    } else if (bestCreature) {
      const built = createCreatureModel(bestCreature.item.id);
      built.group.position.set(bestCreature.baseX, bestCreature.baseY, bestCreature.baseZ);
      built.group.scale.setScalar(bestCreature.baseScale);
      if (bestCreature.facing === -1) {
        built.group.rotation.y = Math.PI;
      }
      built.group.visible = bestCreatureDist < 46;
      this.releases.set(built.group, retainResources(built.group));
      this.scene.add(built.group);
      bestCreature.model = built;
      this.warmShaders(built.group);
    }
  }

  private upgradeCreature(creature: PlacedCreature3D, fallback: ProceduralCreature) {
    if (this.requestedDiveModels.has(fallback.group)) return;
    this.requestedDiveModels.add(fallback.group);
    const pending = loadDiveModel(creature.item.id);
    if (!pending) return;
    void pending.then(({ model, dispose }) => {
      if (this.disposed || creature.model !== fallback) {
        dispose();
        return;
      }

      const { group } = model;
      group.position.copy(fallback.group.position);
      group.rotation.copy(fallback.group.rotation);
      group.scale.copy(fallback.group.scale);
      group.visible = fallback.group.visible;
      this.requestedDiveModels.add(group);
      this.releases.set(group, dispose);
      this.scene.add(group);
      creature.model = model;
      this.unload(fallback.group);
      this.warmShaders(group);
    }).catch(error => {
      if (!this.disposed) console.warn('Dalış modeli yüklenemedi', creature.item.id, error);
    });
  }

  private warmShaders(group: THREE.Group) {
    // Distant specimens use thin-shell translucency. Full refraction stays in
    // the close-up viewer; the main camera avoids a second full-scene pass.
    group.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      const material = node.material;
      if (material instanceof THREE.MeshPhysicalMaterial && material.transmission > 0) {
        material.opacity *= 1 - .36 * material.transmission;
        material.transmission = 0;
        material.transparent = true;
      }
    });
    if (!this.renderer.extensions.has('KHR_parallel_shader_compile')) return;
    group.visible = false;
    const ready = this.optics.prepare(group, this.scene, this.camera)
      .then(() => { this.compiling.delete(group); })
      .catch(error => {
        this.compiling.delete(group);
        if (!this.disposed) console.warn('[OceanEngine] Shader warmup',error);
      });
    this.compiling.set(group,ready);
  }

  private syncSurveyLights() {
    this.surveySpot.intensity = this.surveyFill.intensity = 0;
    let nearest = Infinity;
    for (const lm of this.placedLandmarks) {
      const distance = Math.abs(lm.baseY - this.camera.position.y);
      if (!lm.landmark?.group.visible || distance >= nearest) continue;
      nearest = distance;
      this.surveySpot.intensity = this.surveyFill.intensity = 0;
      for (const src of lm.lights) {
        const light = src instanceof THREE.SpotLight ? this.surveySpot : this.surveyFill;
        src.getWorldPosition(light.position);
        light.color.copy(src.color);
        light.intensity = src.intensity;
        light.distance = src.distance;
        light.decay = src.decay;
        if (src instanceof THREE.SpotLight) {
          src.target.getWorldPosition(this.surveySpot.target.position);
          this.surveySpot.angle = src.angle;
          this.surveySpot.penumbra = src.penumbra;
        }
      }
    }
  }

  private adjustResolution(dt: number, velocity: number) {
    // Keep the original resolution at rest and on devices sustaining smooth motion.
    const moving = Math.abs(velocity) > 0.002;
    const native = Math.min(window.devicePixelRatio || 1, 2);
    this.slowSeconds = moving && dt > 1 / 30 && dt < 0.2 ? this.slowSeconds + dt : 0;
    if (!this.reducedRatio && native > 1.5 && this.slowSeconds > 0.45) {
      this.renderer.setPixelRatio(1.5);
      this.reducedRatio = true;
    } else if (this.reducedRatio && !moving) {
      this.renderer.setPixelRatio(native);
      this.reducedRatio = false;
    }
  }

  private loop = () => {
    if (this.disposed || this.paused) return;
    this.animFrameId = requestAnimationFrame(this.loop);

    const dt = this.clock.getDelta();
    const time = this.clock.elapsedTime;

    this.prevSmoothT = this.smoothScrollT;
    this.smoothScrollT += (this.targetScrollT - this.smoothScrollT) * Math.min(1, dt * 8.5);
    const scrollVelocity = (this.smoothScrollT - this.prevSmoothT) / Math.max(dt, 0.008);

    if (Math.abs(this.targetScrollT - this.smoothScrollT) < 1e-7) this.smoothScrollT = this.targetScrollT;
    this.adjustResolution(dt, scrollVelocity);
    const depth = this.updateCameraAndAtmosphere(this.smoothScrollT, time, scrollVelocity);
    this.materializeNextModel();
    if (depth >= 0) this.clearHelm();
    const held = (key: string) => Number(this.helmKeys.has(key) || this.helmTouch.has(key));
    this.env.boat.drive(held('KeyW') - held('KeyS'), held('KeyD') - held('KeyA'));
    this.env.update(time, dt, this.camera.position, depth);
    this.marineSnow.update(time, dt, this.camera.position, depth);

    // Update pointer ray before creature startle/evasion checks
    this.raycaster.setFromCamera(this.pointerActive ? this.pointerNdc : CENTER_NDC, this.camera);

    // Raycaster ignores Object3D.visible. Reuse the active list for hover and clicks.
    this.hitboxes.length = 0;
    let hoverTargetPos: THREE.Vector3 | null = null;

    // Animate visible Three.js 3D creatures + cursor-evasion reaction + hover scale
    for (const pc of this.placedCreatures) {
      const dy = Math.abs(pc.baseY - this.camera.position.y);
      const visible = dy < 46 && !!pc.model && !this.compiling.has(pc.model.group);
      pc.hitbox.visible = visible && !!pc.model;
      if (!pc.model) continue;
      pc.model.group.visible = visible;
      if (visible) {
        this.hitboxes.push(pc.hitbox);
        let targetFleeX = 0;
        let targetFleeZ = 0;

        if (depth > 0 && this.pointerActive) {
          this.raycaster.ray.closestPointToPoint(pc.model.group.position, _closestPt);
          const dist = _closestPt.distanceTo(pc.model.group.position);
          if (dist < 2.6 * pc.baseScale) {
            pc.startle = 1;
          }
          if (pc.startle > 0.01 && pc.item.id !== 'tube-worms') {
            const dx = pc.model.group.position.x - _closestPt.x;
            const dz = pc.model.group.position.z - _closestPt.z;
            const len = Math.hypot(dx, dz) || 1;
            targetFleeX = (dx / len) * 2.4 * pc.startle;
            targetFleeZ = (dz / len) * 2.4 * pc.startle;
          }
        }

        pc.startle = Math.max(0, pc.startle - dt * 0.45);
        pc.timeWarp += dt * pc.startle * 1.8;

        const lerpRate = Math.min(1, dt * 3);
        pc.fleeX += (targetFleeX - pc.fleeX) * lerpRate;
        pc.fleeZ += (targetFleeZ - pc.fleeZ) * lerpRate;

        pc.model.update(time + pc.timeWarp, dt);

        if (pc.item.id !== 'tube-worms') {
          const swayX = Math.sin(time * 0.42 + pc.baseY) * 1.15;
          const swayZ = Math.cos(time * 0.34 + pc.baseY) * 0.45;
          const schooling = pc.item.id.endsWith('-school');
          const current = Math.sin(time*.27 + pc.baseY*.35);
          pc.model.group.position.y = pc.baseY + current * (schooling ? .43 : .21);
          pc.model.group.position.x = pc.baseX + swayX + pc.fleeX + (schooling ? current * 1.3 : 0);
          pc.model.group.position.z = pc.baseZ + swayZ + pc.fleeZ;
          pc.hitbox.position.copy(pc.model.group.position);
        }

        const isHovered = this.hoveredId === pc.item.id;
        const targetHover = isHovered ? 1.07 : 1.0;
        pc.hoverScale += (targetHover - pc.hoverScale) * Math.min(1, dt * 10);
        pc.model.group.scale.setScalar(pc.baseScale * pc.hoverScale);
        if (isHovered) {
          hoverTargetPos = pc.model.group.position;
        }
      }
    }

    // Animate visible 3D historic wrecks & deep submersibles
    for (const lm of this.placedLandmarks) {
      const dy = Math.abs(lm.baseY - this.camera.position.y);
      const visible = dy < 50 && !!lm.landmark && !this.compiling.has(lm.landmark.group);
      lm.hitbox.visible = visible && !!lm.landmark;
      if (!lm.landmark) continue;
      lm.landmark.group.visible = visible;
      if (visible) {
        this.hitboxes.push(lm.hitbox);
        lm.landmark.animate(time, dt);
        const isHovered = this.hoveredId === lm.item.id;
        const targetHover = isHovered ? 1.05 : 1.0;
        lm.hoverScale += (targetHover - lm.hoverScale) * Math.min(1, dt * 10);
        lm.landmark.group.scale.setScalar(lm.baseScale * lm.hoverScale);
        if (lm.item.id === 'deep-sub') {
          lm.landmark.group.position.y = lm.baseY + Math.sin(time * 0.75) * 0.28;
          lm.hitbox.position.y = lm.landmark.group.position.y + 0.5;
        }
        if (isHovered) {
          hoverTargetPos = lm.landmark.group.position;
        }
      }
    }

    if (hoverTargetPos) {
      this.hoverLight.position.set(hoverTargetPos.x, hoverTargetPos.y + 1.5, hoverTargetPos.z);
      this.hoverLight.intensity += (6 - this.hoverLight.intensity) * Math.min(1, dt * 12);
    } else {
      this.hoverLight.intensity += (0 - this.hoverLight.intensity) * Math.min(1, dt * 12);
    }

    this.syncSurveyLights();
    this.updateHoverRaycast();
    if (this.currentDepth < 0) this.env.reflectShip(this.renderer, this.camera);

    if (time - this.lastTelemetryTime > 0.045 &&
        (this.lastProgress !== this.smoothScrollT || this.lastVelocity !== scrollVelocity)) {
      this.lastProgress = this.smoothScrollT;
      this.lastVelocity = scrollVelocity;
      this.lastTelemetryTime = time;
      const telemetry = getTelemetryAtDepth(depth);
      this.callbacks.onTelemetry(telemetry, this.smoothScrollT, scrollVelocity);
    }

    this.optics.render(this.scene, this.camera, this.clock.elapsedTime, this.currentDepth, this.pointerActive ? this.pointerNdc : CENTER_NDC);
  };

  public dispose() {
    this.disposed = true;
    if (this.preloadTask !== null) window.cancelIdleCallback(this.preloadTask);
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('keydown', this.onHelmKey);
    window.removeEventListener('keyup', this.onHelmKey);
    window.removeEventListener('blur', this.clearHelm);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('click', this.onClick);
    for (const group of this.releases.keys()) this.unload(group);
    this.releases.clear();
    this.env.dispose();
    this.optics.dispose();
    this.sunLight.shadow.dispose();
    this.releaseScene();
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
    }
    // Three.js polls its program cache until parallel linking has completed.
    // Destroying that cache early breaks the pending compileAsync callbacks.
    if (this.compiling.size) {
      void Promise.all(this.compiling.values()).then(() => this.renderer.dispose());
    } else {
      this.renderer.dispose();
    }
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
