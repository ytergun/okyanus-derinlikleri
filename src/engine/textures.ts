import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Tileable 512x512 tangent-space NormalMap for realistic sparkling multi-scale ocean ripples
 */
export function createWaterNormalMap(): THREE.CanvasTexture {
  const key = 'water-normal-256';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  const waves = [
    { fx: 2, fy: 3, amp: 0.42, phase: 0.3 },
    { fx: -4, fy: 2, amp: 0.31, phase: 1.7 },
    { fx: 5, fy: -6, amp: 0.22, phase: 2.8 },
    { fx: -7, fy: -5, amp: 0.16, phase: 4.1 },
    { fx: 11, fy: 8, amp: 0.1, phase: 0.9 },
    { fx: -13, fy: 10, amp: 0.08, phase: 3.4 },
    { fx: 17, fy: -15, amp: 0.055, phase: 5.0 },
    { fx: -21, fy: -19, amp: 0.04, phase: 2.1 },
  ];

  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let h = 0;
      for (let w = 0; w < waves.length; w++) {
        const wv = waves[w];
        h += Math.sin(twoPi * (u * wv.fx + v * wv.fy) + wv.phase) * wv.amp;
      }
      heights[y * size + x] = h;
    }
  }

  const strength = 2.8;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz);

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Weathered hull plating + vertical dripping rusticles (Halomonas titanicae) for RMS Titanic & deep wrecks
 */
export function createRusticleTexture(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const keyMap = 'rusticle-map-512';
  const keyBump = 'rusticle-bump-512';
  if (textureCache.has(keyMap) && textureCache.has(keyBump)) {
    return { map: textureCache.get(keyMap)!, bumpMap: textureCache.get(keyBump)! };
  }

  const [c1, ctx1] = makeCanvas(512, 512);
  const [c2, ctx2] = makeCanvas(512, 512);

  const grad = ctx1.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#2a201b');
  grad.addColorStop(0.55, '#1b1615');
  grad.addColorStop(1, '#321b12');
  ctx1.fillStyle = grad;
  ctx1.fillRect(0, 0, 512, 512);

  ctx2.fillStyle = '#707070';
  ctx2.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    ctx1.strokeStyle = 'rgba(10, 8, 8, 0.72)';
    ctx1.lineWidth = 2;
    ctx1.beginPath();
    ctx1.moveTo(0, y);
    ctx1.lineTo(512, y);
    ctx1.stroke();

    ctx2.strokeStyle = '#383838';
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.moveTo(0, y);
    ctx2.lineTo(512, y);
    ctx2.stroke();

    for (let rx = 8; rx < 512; rx += 18) {
      ctx2.fillStyle = '#bcbcbc';
      ctx2.fillRect(rx, y + 4, 3, 3);
    }
  }

  for (let i = 0; i < 220; i++) {
    const px = hash2(i, 1.3) * 512;
    const py = hash2(i, 4.7) * 440;
    const len = 24 + hash2(i, 9.1) * 110;
    const w = 2 + hash2(i, 3.2) * 5;

    const rGrad = ctx1.createLinearGradient(px, py, px, py + len);
    rGrad.addColorStop(0, 'rgba(176, 86, 38, 0.78)');
    rGrad.addColorStop(0.5, 'rgba(128, 56, 24, 0.55)');
    rGrad.addColorStop(1, 'rgba(60, 28, 16, 0)');
    ctx1.fillStyle = rGrad;
    ctx1.fillRect(px, py, w, len);

    ctx2.fillStyle = 'rgba(225, 225, 225, 0.45)';
    ctx2.fillRect(px, py, w * 0.8, len * 0.85);
  }

  const map = new THREE.CanvasTexture(c1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;

  const bumpMap = new THREE.CanvasTexture(c2);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  textureCache.set(keyMap, map);
  textureCache.set(keyBump, bumpMap);
  return { map, bumpMap };
}

/**
 * Naval research vessel hull plating texture with welded seams, weathering, draft marks & vessel stencil
 */
export function createShipHullTexture(nameText = 'R/V ABİSAL'): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const keyMap = `hull-map-${nameText}`;
  const keyBump = `hull-bump-${nameText}`;
  if (textureCache.has(keyMap) && textureCache.has(keyBump)) {
    return { map: textureCache.get(keyMap)!, bumpMap: textureCache.get(keyBump)! };
  }

  const [c1, ctx1] = makeCanvas(512, 512);
  const [c2, ctx2] = makeCanvas(512, 512);

  const grad = ctx1.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#c64331');
  grad.addColorStop(0.54, '#b83928');
  grad.addColorStop(0.58, '#131d2c');
  grad.addColorStop(0.68, '#131d2c');
  grad.addColorStop(0.71, '#6f1d1b');
  grad.addColorStop(1, '#4c1111');
  ctx1.fillStyle = grad;
  ctx1.fillRect(0, 0, 512, 512);

  ctx2.fillStyle = '#808080';
  ctx2.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 64) {
    ctx1.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx1.lineWidth = 1.5;
    ctx1.beginPath();
    ctx1.moveTo(0, y);
    ctx1.lineTo(512, y);
    ctx1.stroke();

    ctx2.strokeStyle = '#585858';
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.moveTo(0, y);
    ctx2.lineTo(512, y);
    ctx2.stroke();
  }

  for (let i = 0; i < 90; i++) {
    const px = hash2(i, 2.2) * 512;
    const py = hash2(i, 7.1) * 280;
    ctx1.fillStyle = 'rgba(255,255,255,0.045)';
    ctx1.fillRect(px, py, 2 + (i % 3), 40 + (i % 55));
  }

  ctx1.fillStyle = 'rgba(244, 248, 255, 0.92)';
  ctx1.font = 'bold 26px sans-serif';
  ctx1.fillText(nameText, 270, 120);
  ctx1.font = 'bold 12px monospace';
  ctx1.fillText('IMO 9842107', 270, 144);

  for (let d = 0; d < 5; d++) {
    ctx1.fillRect(60, 290 + d * 24, 18, 3);
  }

  const map = new THREE.CanvasTexture(c1);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(c2);
  textureCache.set(keyMap, map);
  textureCache.set(keyBump, bumpMap);
  return { map, bumpMap };
}

export function createHelipadTexture(): THREE.CanvasTexture {
  const key = 'helipad-512';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#242e3b';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(hash2(i, 1) * 512, hash2(i, 2) * 512, 3, 3);
  }

  ctx.strokeStyle = '#f2b729';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(256, 256, 180, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f4f8ff';
  ctx.fillRect(184, 152, 28, 208);
  ctx.fillRect(300, 152, 28, 208);
  ctx.fillRect(184, 242, 144, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function createSharkSkinTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const keyMap = 'shark-map-512';
  const keyBump = 'shark-bump-512';
  if (textureCache.has(keyMap) && textureCache.has(keyBump)) {
    return { map: textureCache.get(keyMap)!, bumpMap: textureCache.get(keyBump)! };
  }

  const [c1, ctx1] = makeCanvas(512, 512);
  const [c2, ctx2] = makeCanvas(512, 512);

  ctx1.fillStyle = '#edf3f8';
  ctx1.fillRect(0, 0, 512, 512);

  ctx1.fillStyle = '#3c4d5e';
  ctx1.beginPath();
  ctx1.moveTo(0, 0);
  ctx1.lineTo(512, 0);
  ctx1.lineTo(512, 285);
  for (let x = 512; x >= 0; x -= 16) {
    const wave = Math.sin(x * 0.045) * 16 + Math.cos(x * 0.11) * 7;
    ctx1.lineTo(x, 285 + wave);
  }
  ctx1.closePath();
  ctx1.fill();

  const dorsalGrad = ctx1.createLinearGradient(0, 0, 0, 260);
  dorsalGrad.addColorStop(0, 'rgba(18, 28, 38, 0.72)');
  dorsalGrad.addColorStop(1, 'rgba(60, 77, 94, 0)');
  ctx1.fillStyle = dorsalGrad;
  ctx1.fillRect(0, 0, 512, 260);

  for (let g = 0; g < 5; g++) {
    const gx = 320 + g * 14;
    ctx1.strokeStyle = 'rgba(14, 20, 28, 0.85)';
    ctx1.lineWidth = 3.5;
    ctx1.beginPath();
    ctx1.moveTo(gx, 195);
    ctx1.quadraticCurveTo(gx + 5, 232, gx - 2, 268);
    ctx1.stroke();
  }

  ctx2.fillStyle = '#808080';
  ctx2.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    const px = hash2(i, 3.1) * 512;
    const py = hash2(i, 8.7) * 512;
    ctx2.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)';
    ctx2.fillRect(px, py, 2, 2);
  }

  const map = new THREE.CanvasTexture(c1);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(c2);
  textureCache.set(keyMap, map);
  textureCache.set(keyBump, bumpMap);
  return { map, bumpMap };
}

export function createWhaleSkinTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const keyMap = 'whale-map-512';
  const keyBump = 'whale-bump-512';
  if (textureCache.has(keyMap) && textureCache.has(keyBump)) {
    return { map: textureCache.get(keyMap)!, bumpMap: textureCache.get(keyBump)! };
  }

  const [c1, ctx1] = makeCanvas(512, 512);
  const [c2, ctx2] = makeCanvas(512, 512);

  const grad = ctx1.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#252e3a');
  grad.addColorStop(0.6, '#394657');
  grad.addColorStop(1, '#586778');
  ctx1.fillStyle = grad;
  ctx1.fillRect(0, 0, 512, 512);

  ctx2.fillStyle = '#808080';
  ctx2.fillRect(0, 0, 512, 512);

  for (let y = 12; y < 512; y += 9) {
    const shade = y % 18 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.18)';
    ctx1.fillStyle = shade;
    ctx1.fillRect(0, y, 512, 3);
    ctx2.fillStyle = y % 18 === 0 ? 'rgba(210,210,210,0.35)' : 'rgba(40,40,40,0.35)';
    ctx2.fillRect(0, y, 512, 4);
  }

  for (let s = 0; s < 22; s++) {
    const sx = 330 + hash2(s, 1.1) * 160;
    const sy = 120 + hash2(s, 5.4) * 260;
    ctx1.strokeStyle = 'rgba(218, 228, 238, 0.34)';
    ctx1.lineWidth = 2;
    ctx1.beginPath();
    ctx1.arc(sx, sy, 4 + (s % 5), 0, Math.PI * 2);
    ctx1.stroke();
  }

  const map = new THREE.CanvasTexture(c1);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(c2);
  textureCache.set(keyMap, map);
  textureCache.set(keyBump, bumpMap);
  return { map, bumpMap };
}

export function createTurtleShellTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const keyMap = 'turtle-map-512';
  const keyBump = 'turtle-bump-512';
  if (textureCache.has(keyMap) && textureCache.has(keyBump)) {
    return { map: textureCache.get(keyMap)!, bumpMap: textureCache.get(keyBump)! };
  }

  const [c1, ctx1] = makeCanvas(512, 512);
  const [c2, ctx2] = makeCanvas(512, 512);

  ctx1.fillStyle = '#2d361b';
  ctx1.fillRect(0, 0, 512, 512);
  ctx2.fillStyle = '#404040';
  ctx2.fillRect(0, 0, 512, 512);

  const cols = 5;
  const rows = 5;
  const cw = 512 / cols;
  const ch = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c + (r % 2) * 0.5) * cw;
      const cy = (r + 0.5) * ch;
      const grad = ctx1.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.54);
      grad.addColorStop(0, '#a87d38');
      grad.addColorStop(0.45, '#596127');
      grad.addColorStop(0.85, '#2b3315');
      grad.addColorStop(1, '#181e0c');

      ctx1.fillStyle = grad;
      ctx1.beginPath();
      ctx2.fillStyle = '#d4d4d4';
      ctx2.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * cw * 0.48;
        const py = cy + Math.sin(a) * ch * 0.48;
        if (k === 0) {
          ctx1.moveTo(px, py);
          ctx2.moveTo(px, py);
        } else {
          ctx1.lineTo(px, py);
          ctx2.lineTo(px, py);
        }
      }
      ctx1.closePath();
      ctx2.closePath();
      ctx1.fill();
      ctx2.fill();

      ctx1.strokeStyle = 'rgba(218, 174, 88, 0.35)';
      ctx1.lineWidth = 2;
      for (let ray = 0; ray < 8; ray++) {
        const ra = (ray / 8) * Math.PI * 2;
        ctx1.beginPath();
        ctx1.moveTo(cx, cy);
        ctx1.lineTo(cx + Math.cos(ra) * cw * 0.36, cy + Math.sin(ra) * ch * 0.36);
        ctx1.stroke();
      }

      ctx1.strokeStyle = '#14190a';
      ctx1.lineWidth = 4;
      ctx1.stroke();
      ctx2.strokeStyle = '#202020';
      ctx2.lineWidth = 6;
      ctx2.stroke();
    }
  }

  const map = new THREE.CanvasTexture(c1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(c2);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  textureCache.set(keyMap, map);
  textureCache.set(keyBump, bumpMap);
  return { map, bumpMap };
}

export function createSquidSkinTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const keyMap = 'squid-map-512';
  const keyBump = 'squid-bump-512';
  if (textureCache.has(keyMap) && textureCache.has(keyBump)) {
    return { map: textureCache.get(keyMap)!, bumpMap: textureCache.get(keyBump)! };
  }

  const [c1, ctx1] = makeCanvas(512, 512);
  const [c2, ctx2] = makeCanvas(512, 512);

  const grad = ctx1.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#8d2432');
  grad.addColorStop(0.5, '#b8404c');
  grad.addColorStop(1, '#d88c88');
  ctx1.fillStyle = grad;
  ctx1.fillRect(0, 0, 512, 512);

  ctx2.fillStyle = '#808080';
  ctx2.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 480; i++) {
    const px = hash2(i, 2.7) * 512;
    const py = hash2(i, 6.3) * 512;
    const r = 1.5 + (i % 5);
    ctx1.fillStyle = i % 3 === 0 ? 'rgba(255, 210, 200, 0.25)' : 'rgba(80, 12, 24, 0.35)';
    ctx1.beginPath();
    ctx1.arc(px, py, r, 0, Math.PI * 2);
    ctx1.fill();

    ctx2.fillStyle = i % 2 === 0 ? 'rgba(210,210,210,0.22)' : 'rgba(50,50,50,0.22)';
    ctx2.beginPath();
    ctx2.arc(px, py, r, 0, Math.PI * 2);
    ctx2.fill();
  }

  const map = new THREE.CanvasTexture(c1);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(c2);
  textureCache.set(keyMap, map);
  textureCache.set(keyBump, bumpMap);
  return { map, bumpMap };
}

export function createCountershadedSkin(
  topHex: string,
  midHex: string,
  bellyHex: string,
  spots = false
): THREE.CanvasTexture {
  const key = `skin:${topHex}:${midHex}:${bellyHex}:${spots}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.48, midHex);
  grad.addColorStop(0.72, bellyHex);
  grad.addColorStop(1, bellyHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 900; i++) {
    const px = hash2(i, 12.9) * 512;
    const py = hash2(i, 78.2) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(px, py, 4, 2);
  }

  if (spots) {
    for (let i = 0; i < 110; i++) {
      const px = hash2(i, 31.7) * 512;
      const py = hash2(i, 19.3) * 320;
      const r = 2 + (i % 5);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set(key, tex);
  return tex;
}

export function createTurtleShellTexture(): THREE.CanvasTexture {
  return createTurtleShellTextures().map;
}

export function createMantaTexture(): THREE.CanvasTexture {
  const key = 'manta-skin-512';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#0c1422');
  grad.addColorStop(0.6, '#142034');
  grad.addColorStop(1, '#09101c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = 'rgba(226, 238, 250, 0.78)';
  ctx.beginPath();
  ctx.moveTo(128, 140);
  ctx.quadraticCurveTo(192, 190, 236, 256);
  ctx.quadraticCurveTo(168, 224, 108, 176);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(384, 140);
  ctx.quadraticCurveTo(320, 190, 276, 256);
  ctx.quadraticCurveTo(344, 224, 404, 176);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function createAbyssalSkinTexture(
  baseHex: string,
  photophoreHex?: string
): THREE.CanvasTexture {
  const key = `abyss:${baseHex}:${photophoreHex ?? 'none'}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 650; i++) {
    const px = hash2(i, 17.3) * 512;
    const py = hash2(i, 43.1) * 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.arc(px, py, 2 + (i % 7), 0, Math.PI * 2);
    ctx.fill();
  }

  if (photophoreHex) {
    for (let i = 0; i < 24; i++) {
      const px = 22 + i * 20;
      const py = 380 + Math.sin(i * 0.7) * 10;
      const g = ctx.createRadialGradient(px, py, 0, px, py, 12);
      g.addColorStop(0, photophoreHex);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function createSeabedTexture(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const keyMap = 'seabed-map-512';
  const keyBump = 'seabed-bump-512';
  if (textureCache.has(keyMap) && textureCache.has(keyBump)) {
    return {
      map: textureCache.get(keyMap)!,
      bumpMap: textureCache.get(keyBump)!,
    };
  }

  const [c1, ctx1] = makeCanvas(512, 512);
  ctx1.fillStyle = '#0e1828';
  ctx1.fillRect(0, 0, 512, 512);

  const [c2, ctx2] = makeCanvas(512, 512);
  ctx2.fillStyle = '#707070';
  ctx2.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2200; i++) {
    const px = hash2(i, 19.7) * 512;
    const py = hash2(i, 53.9) * 512;
    const r = 1 + (i % 10);
    ctx1.fillStyle = i % 2 === 0 ? 'rgba(32, 46, 72, 0.3)' : 'rgba(6, 10, 18, 0.38)';
    ctx1.beginPath();
    ctx1.arc(px, py, r, 0, Math.PI * 2);
    ctx1.fill();

    ctx2.fillStyle = i % 2 === 0 ? 'rgba(218, 218, 218, 0.24)' : 'rgba(38, 38, 38, 0.26)';
    ctx2.beginPath();
    ctx2.arc(px, py, r, 0, Math.PI * 2);
    ctx2.fill();
  }

  const map = new THREE.CanvasTexture(c1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);

  const bumpMap = new THREE.CanvasTexture(c2);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 6);

  textureCache.set(keyMap, map);
  textureCache.set(keyBump, bumpMap);
  return { map, bumpMap };
}

export function createSoftGlowSprite(): THREE.CanvasTexture {
  const key = 'soft-glow-sprite';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Traditional wooden/steel fishing trawler hull paint (navy-blue upper, crisp white sheer band, rust-red below waterline)
 */
export function createFishingBoatHullTexture(boatName = 'KARADENİZ-34'): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const keyMap = `fboat-hull-${boatName}`;
  const keyBump = `fboat-bump-${boatName}`;
  if (textureCache.has(keyMap) && textureCache.has(keyBump)) {
    return { map: textureCache.get(keyMap)!, bumpMap: textureCache.get(keyBump)! };
  }

  const [c1, ctx1] = makeCanvas(512, 512);
  const [c2, ctx2] = makeCanvas(512, 512);

  // Top of canvas (y=0) is upper bulwark, bottom (y=512) is keel
  ctx1.fillStyle = '#12314f';
  ctx1.fillRect(0, 0, 512, 512);

  // White gunwale rim & crisp mid-hull trim stripe
  ctx1.fillStyle = '#eef4fa';
  ctx1.fillRect(0, 0, 512, 26);
  ctx1.fillRect(0, 224, 512, 22);

  // Ochre/coral accent stripe just above waterline
  ctx1.fillStyle = '#d95b38';
  ctx1.fillRect(0, 246, 512, 12);

  // Dark weathered navy transition & rust-red anti-fouling lower hull
  const redGrad = ctx1.createLinearGradient(0, 258, 0, 512);
  redGrad.addColorStop(0, '#962c22');
  redGrad.addColorStop(0.5, '#731e17');
  redGrad.addColorStop(1, '#4c120e');
  ctx1.fillStyle = redGrad;
  ctx1.fillRect(0, 258, 512, 254);

  // Wooden hull planking seams & bump grain
  ctx2.fillStyle = '#808080';
  ctx2.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 28) {
    ctx1.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx1.lineWidth = 1.5;
    ctx1.beginPath();
    ctx1.moveTo(0, y);
    ctx1.lineTo(512, y);
    ctx1.stroke();

    ctx2.strokeStyle = '#525252';
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.moveTo(0, y);
    ctx2.lineTo(512, y);
    ctx2.stroke();
  }

  // Saltwater & rust weathering streaks near waterline & scuppers
  for (let i = 0; i < 110; i++) {
    const wx = hash2(i, 4.1) * 512;
    const wy = 40 + hash2(i, 9.3) * 210;
    ctx1.fillStyle = 'rgba(235, 244, 252, 0.06)';
    ctx1.fillRect(wx, wy, 2 + (i % 3), 24 + (i % 36));
  }

  // Crisp Turkish fishing boat registration & name stencil on bow/midship
  ctx1.fillStyle = 'rgba(244, 248, 255, 0.94)';
  ctx1.font = 'bold 26px sans-serif';
  ctx1.fillText(boatName, 265, 118);
  ctx1.font = 'bold 14px monospace';
  ctx1.fillStyle = '#ffd166';
  ctx1.fillText('TR-34-B-048', 268, 144);

  const map = new THREE.CanvasTexture(c1);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(c2);
  textureCache.set(keyMap, map);
  textureCache.set(keyBump, bumpMap);
  return { map, bumpMap };
}

/**
 * Weathered teak/pine working deck planks texture
 */
export function createWoodenDeckTexture(): THREE.CanvasTexture {
  const key = 'fishing-wood-deck';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#8b6340';
  ctx.fillRect(0, 0, 512, 512);

  for (let p = 0; p < 16; p++) {
    const y = p * 32;
    const shade = (hash2(p, 3.1) - 0.5) * 26;
    ctx.fillStyle = `rgb(${Math.round(138 + shade)},${Math.round(98 + shade * 0.7)},${Math.round(62 + shade * 0.5)})`;
    ctx.fillRect(0, y, 512, 30);
    ctx.fillStyle = '#2d1e12';
    ctx.fillRect(0, y + 30, 512, 2);
  }
  // Subtle salt grime
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(25,15,8,0.06)';
    ctx.fillRect(hash2(i, 1.3) * 512, hash2(i, 8.7) * 512, 18, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Braided emerald-teal diamond trawling net mesh texture
 */
export function createFishingNetTexture(): THREE.CanvasTexture {
  const key = 'fishing-net-tex';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#123e34';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#2b8a6f';
  ctx.lineWidth = 3;
  const step = 24;
  for (let i = -256; i < 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, 256);
    ctx.lineTo(i + 256, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  textureCache.set(key, tex);
  return tex;
}
