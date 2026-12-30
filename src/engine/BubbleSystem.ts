import * as THREE from 'three';
import { createRealisticBubbleMaterial } from './shaders';
import { createSoftGlowSprite } from './textures';

const BUBBLE_COUNT = 900;
const SNOW_COUNT = 2800;

interface BubbleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  life: number;
  maxLife: number;
  wobblePhase: number;
  wobbleFreq: number;
  tint: number;
}

export class BubbleAndParticleSystem {
  private bubblePoints: THREE.Points;
  private bubbleMat: THREE.ShaderMaterial;
  private bubbleSlots: BubbleSlot[];
  private bubblePosAttr: THREE.BufferAttribute;
  private bubbleSizeAttr: THREE.BufferAttribute;
  private bubbleAlphaAttr: THREE.BufferAttribute;
  private bubbleTintAttr: THREE.BufferAttribute;
  private nextSlot = 0;

  private snowPoints: THREE.Points;
  private snowMat: THREE.PointsMaterial;
  private snowPosAttr: THREE.BufferAttribute;
  private snowSeeds: Float32Array;
  private prevDepth = -40;

  constructor(scene: THREE.Scene) {
    // 1. Scroll-Reactive Realistic 3D Bubble Pool
    const bGeo = new THREE.BufferGeometry();
    const bPos = new Float32Array(BUBBLE_COUNT * 3);
    const bSize = new Float32Array(BUBBLE_COUNT);
    const bAlpha = new Float32Array(BUBBLE_COUNT);
    const bTint = new Float32Array(BUBBLE_COUNT);

    this.bubblePosAttr = new THREE.BufferAttribute(bPos, 3);
    this.bubbleSizeAttr = new THREE.BufferAttribute(bSize, 1);
    this.bubbleAlphaAttr = new THREE.BufferAttribute(bAlpha, 1);
    this.bubbleTintAttr = new THREE.BufferAttribute(bTint, 1);

    bGeo.setAttribute('position', this.bubblePosAttr);
    bGeo.setAttribute('aSize', this.bubbleSizeAttr);
    bGeo.setAttribute('aAlpha', this.bubbleAlphaAttr);
    bGeo.setAttribute('aTint', this.bubbleTintAttr);

    this.bubbleMat = createRealisticBubbleMaterial();
    this.bubblePoints = new THREE.Points(bGeo, this.bubbleMat);
    this.bubblePoints.frustumCulled = false;
    scene.add(this.bubblePoints);

    this.bubbleSlots = Array.from({ length: BUBBLE_COUNT }, () => ({
      active: false,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 1,
      vz: 0,
      size: 0.4,
      life: 0,
      maxLife: 2,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleFreq: 2 + Math.random() * 3,
      tint: Math.random(),
    }));

    // 2. Marine Snow & Bioluminescent Plankton Column
    const sGeo = new THREE.BufferGeometry();
    const sPos = new Float32Array(SNOW_COUNT * 3);
    this.snowSeeds = new Float32Array(SNOW_COUNT * 3);
    for (let i = 0; i < SNOW_COUNT; i++) {
      sPos[i * 3] = (Math.random() - 0.5) * 44;
      sPos[i * 3 + 1] = -Math.random() * 44 - 0.5;
      sPos[i * 3 + 2] = (Math.random() - 0.5) * 34 - 4;
      this.snowSeeds[i * 3] = Math.random() * Math.PI * 2;
      this.snowSeeds[i * 3 + 1] = 0.2 + Math.random() * 0.6;
      this.snowSeeds[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
    }
    this.snowPosAttr = new THREE.BufferAttribute(sPos, 3);
    sGeo.setAttribute('position', this.snowPosAttr);

    this.snowMat = new THREE.PointsMaterial({
      map: createSoftGlowSprite(),
      color: '#7eeeff',
      size: 0.34,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.snowPoints = new THREE.Points(sGeo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    scene.add(this.snowPoints);
  }

  private spawnBubble(camPos: THREE.Vector3, speedBoost = 1, isCloseBokeh = false) {
    const slot = this.bubbleSlots[this.nextSlot];
    this.nextSlot = (this.nextSlot + 1) % BUBBLE_COUNT;

    const spreadX = isCloseBokeh ? 10 : 18;
    const zOffset = isCloseBokeh ? -(4 + Math.random() * 6) : -(5 + Math.random() * 17);
    const yOffset = (Math.random() - 0.52) * 16;
    const spawnY = Math.min(-0.6, camPos.y + yOffset);

    slot.active = true;
    slot.x = camPos.x + (Math.random() - 0.5) * spreadX;
    slot.y = spawnY;
    slot.z = camPos.z + zOffset;
    slot.vx = (Math.random() - 0.5) * 0.45;
    slot.vy = (1.6 + Math.random() * 2.8) * speedBoost;
    slot.vz = (Math.random() - 0.5) * 0.35;
    slot.size = isCloseBokeh
      ? 1.15 + Math.random() * 1.45
      : 0.24 + Math.pow(Math.random(), 1.8) * 0.88;
    slot.life = 0;
    slot.maxLife = 1.6 + Math.random() * 2.4;
    slot.wobblePhase = Math.random() * Math.PI * 2;
    slot.wobbleFreq = 2.4 + Math.random() * 3.4;
    slot.tint = Math.random();
  }

  public update(
    time: number,
    dt: number,
    camPos: THREE.Vector3,
    depthMeters: number,
    scrollVelocity: number
  ) {
    const safeDt = Math.min(dt, 0.05);
    const absVel = Math.abs(scrollVelocity);

    // Light level smoothly dims from 1.0 at surface to 0.25 in deep ocean
    const lightLevel = depthMeters < 0 ? 1.0 : Math.max(0.22, 1.0 - Math.min(depthMeters, 1500) / 1500);
    this.bubbleMat.uniforms.uLightLevel.value = lightLevel;

    // 1. Spawn bubbles when underwater
    if (camPos.y < 1.5) {
      // Waterline plunge burst when crossing 0m -> 22m
      if (this.prevDepth <= 2 && depthMeters > 2 && depthMeters < 35) {
        for (let i = 0; i < 42; i++) {
          this.spawnBubble(camPos, 1.2, i % 5 === 0);
        }
      }

      // Scroll-velocity-reactive stream (triggers noticeably on scroll!)
      if (absVel > 0.0008) {
        const count = Math.min(28, Math.ceil(absVel * 950));
        for (let i = 0; i < count; i++) {
          this.spawnBubble(camPos, 0.9 + Math.min(absVel * 18, 1.4), i % 6 === 0);
        }
      }

      // Gentle ambient bubbles near surface and near seafloor vents
      if (depthMeters > 0 && (depthMeters < 180 || depthMeters > 9600)) {
        if (Math.random() < 0.45) {
          this.spawnBubble(camPos, 0.75, false);
        }
      }
    }
    this.prevDepth = depthMeters;

    // Update active bubble slots
    const posArr = this.bubblePosAttr.array as Float32Array;
    const sizeArr = this.bubbleSizeAttr.array as Float32Array;
    const alphaArr = this.bubbleAlphaAttr.array as Float32Array;
    const tintArr = this.bubbleTintAttr.array as Float32Array;

    for (let i = 0; i < BUBBLE_COUNT; i++) {
      const b = this.bubbleSlots[i];
      if (!b.active) {
        alphaArr[i] = 0;
        continue;
      }

      b.life += safeDt;
      if (b.life >= b.maxLife || b.y >= -0.25) {
        b.active = false;
        alphaArr[i] = 0;
        continue;
      }

      const wobbleX = Math.sin(time * b.wobbleFreq + b.wobblePhase) * 0.48;
      const wobbleZ = Math.cos(time * b.wobbleFreq * 0.8 + b.wobblePhase) * 0.36;
      b.x += (b.vx + wobbleX) * safeDt;
      b.y += b.vy * safeDt;
      b.z += (b.vz + wobbleZ) * safeDt;

      const normLife = b.life / b.maxLife;
      const fadeIn = Math.min(1, normLife * 6.0);
      const fadeOut = 1.0 - Math.pow(normLife, 2.2);
      const surfaceFade = Math.min(1, Math.max(0, (-b.y - 0.25) * 1.4));

      posArr[i * 3] = b.x;
      posArr[i * 3 + 1] = b.y;
      posArr[i * 3 + 2] = b.z;
      sizeArr[i] = b.size;
      alphaArr[i] = fadeIn * fadeOut * surfaceFade * 0.9;
      tintArr[i] = b.tint;
    }

    this.bubblePosAttr.needsUpdate = true;
    this.bubbleSizeAttr.needsUpdate = true;
    this.bubbleAlphaAttr.needsUpdate = true;
    this.bubbleTintAttr.needsUpdate = true;

    // 2. Wrap & animate Marine Snow / Bioluminescent Plankton around camera Y
    const snowArr = this.snowPosAttr.array as Float32Array;
    const bandHalf = 24;
    const minY = camPos.y - bandHalf;
    const maxY = Math.min(-0.4, camPos.y + bandHalf);
    const spanY = Math.max(4, maxY - minY);

    for (let i = 0; i < SNOW_COUNT; i++) {
      const phase = this.snowSeeds[i * 3];
      const driftSpeed = this.snowSeeds[i * 3 + 1];

      let sx = snowArr[i * 3] + Math.sin(time * 0.6 + phase) * safeDt * .48;
      let sy = snowArr[i * 3 + 1] - driftSpeed * safeDt * 0.45;
      let sz = snowArr[i * 3 + 2];

      if (sy < minY) sy += spanY;
      if (sy > maxY) sy = minY + ((sy - minY) % spanY);
      if (sx < -22) sx += 44;
      if (sx > 22) sx -= 44;

      snowArr[i * 3] = sx;
      snowArr[i * 3 + 1] = sy;
      snowArr[i * 3 + 2] = sz;
    }
    this.snowPosAttr.needsUpdate = true;

    // Color & visibility transition across depth zones
    if (depthMeters < -2) {
      this.snowMat.opacity = 0;
    } else if (depthMeters < 200) {
      this.snowMat.color.set('#7beeff');
      this.snowMat.opacity = 0.46;
      this.snowMat.size = 0.28;
    } else if (depthMeters < 1000) {
      this.snowMat.color.set('#78b4e8');
      this.snowMat.opacity = 0.52;
      this.snowMat.size = 0.32;
    } else {
      // Bioluminescent sparks in Midnight / Abyssal / Hadal zones
      const pulse = 0.52 + 0.14 * Math.sin(time * 1.6);
      this.snowMat.color.set(depthMeters > 6000 ? '#5cf0ff' : '#738eff');
      this.snowMat.opacity = pulse;
      this.snowMat.size = 0.24;
    }
  }

  public burstAt(pos: THREE.Vector3, count = 24) {
    for (let i = 0; i < count; i++) {
      const slot = this.bubbleSlots[this.nextSlot];
      this.nextSlot = (this.nextSlot + 1) % BUBBLE_COUNT;

      slot.active = true;
      slot.x = pos.x + (Math.random() - 0.5) * 0.8;
      slot.y = Math.min(-0.3, pos.y + (Math.random() - 0.5) * 0.8);
      slot.z = pos.z + (Math.random() - 0.5) * 0.8;
      slot.vx = (Math.random() - 0.5) * 1.2;
      slot.vy = 1.2 + Math.random() * 1.8;
      slot.vz = (Math.random() - 0.5) * 1.2;
      slot.size = 0.18 + Math.random() * 0.52;
      slot.life = 0;
      slot.maxLife = 1.5 + Math.random() * 1.1;
      slot.wobblePhase = Math.random() * Math.PI * 2;
      slot.wobbleFreq = 2.4 + Math.random() * 3.0;
      slot.tint = Math.random();
    }
  }
}
