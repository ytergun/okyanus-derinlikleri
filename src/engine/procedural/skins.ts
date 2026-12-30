import * as THREE from 'three';
import { makeSwimMaterial, SwimUniforms } from './swimMaterial';

export interface SpeciesSkinSpec {
  id: string;
  baseHex: string;
  bellyHex: string;
  pattern:
    | 'shark'
    | 'dolphin'
    | 'tuna'
    | 'turtle'
    | 'manta'
    | 'jelly-moon'
    | 'jelly-atolla'
    | 'lanternfish'
    | 'whale'
    | 'squid-giant'
    | 'squid-vampire'
    | 'angler'
    | 'viperfish'
    | 'dumbo'
    | 'gulper'
    | 'snailfish'
    | 'amphipod'
    | 'tubeworm';
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  metalness?: number;
  transmission?: number;
  opacity?: number;
  emissiveHex?: string;
  emissiveIntensity?: number;
  bumpStrength?: number;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Converts a grayscale height canvas into a tangent-space normal map DataTexture using a Sobel filter.
 */
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number
): THREE.DataTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const ctx = heightCanvas.getContext('2d', { willReadFrequently: true })!;
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);

  const sampleH = (x: number, y: number): number => {
    const cx = (x + w) % w;
    const cy = Math.max(0, Math.min(h - 1, y));
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = tr + 2 * r + br - (tl + 2 * l + bl);
      const dy = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = Math.round(255 * (.68 + .32 * sampleH(x, y)));
    }
  }

  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const skinCache = new Map<
  string,
  {
    map: THREE.CanvasTexture;
    normalMap: THREE.DataTexture;
    emissiveMap?: THREE.CanvasTexture;
  }
>();

function generateSpeciesMaps(spec: SpeciesSkinSpec) {
  const cached = skinCache.get(spec.id);
  if (cached) return cached;

  const W = 256;
  const H = 256;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const aCtx = albedoCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = W;
  heightCanvas.height = H;
  const hCtx = heightCanvas.getContext('2d', { willReadFrequently: true })!;

  let emCanvas: HTMLCanvasElement | undefined;
  let eCtx: CanvasRenderingContext2D | undefined;
  if (spec.emissiveHex && (spec.emissiveIntensity ?? 0) > 0) {
    emCanvas = document.createElement('canvas');
    emCanvas.width = W;
    emCanvas.height = H;
    eCtx = emCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, W, H);
  }

  // Base countershading gradient: Canvas top (y=0, UV v=1) is DORSAL, bottom (y=H, UV v=0) is VENTRAL
  const grad = aCtx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, spec.baseHex);
  grad.addColorStop(0.46, spec.baseHex);
  grad.addColorStop(0.56, spec.bellyHex);
  grad.addColorStop(1.0, spec.bellyHex);
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, W, H);

  // Neutral mid-gray height
  hCtx.fillStyle = 'rgb(128,128,128)';
  hCtx.fillRect(0, 0, W, H);

  const rand = seededRand(spec.id.split('').reduce((acc, c) => acc * 31 + c.charCodeAt(0), 7));

  // Fine organic skin grain across all species
  for (let i = 0; i < 900; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const rad = 0.8 + rand() * 1.8;
    const v = 128 + (rand() - 0.5) * 32;
    hCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    hCtx.fillRect(x, y, rad, rad);
  }

  switch (spec.pattern) {
    case 'shark': {
      // Crisp jagged countershading line + 5 vertical gill slits around u ~ 0.68-0.75
      aCtx.fillStyle = spec.bellyHex;
      aCtx.beginPath();
      aCtx.moveTo(0, H * 0.52);
      for (let x = 0; x <= W; x += 12) {
        const u = x / W;
        const jitter = (Math.sin(u * 28) * 0.025 + Math.cos(u * 61) * 0.015) * H;
        // White snout underside starts higher near jaws, dips behind gills
        const lineY = H * (0.48 + (u > 0.62 && u < 0.78 ? 0.05 : 0)) + jitter;
        aCtx.lineTo(x, lineY);
      }
      aCtx.lineTo(W, H);
      aCtx.lineTo(0, H);
      aCtx.closePath();
      aCtx.fill();

      // 5 gill slits on lateral flank
      for (let g = 0; g < 5; g++) {
        const gx = W * (0.68 + g * 0.015);
        aCtx.strokeStyle = 'rgba(20, 26, 36, 0.72)';
        aCtx.lineWidth = 2.4;
        aCtx.beginPath();
        aCtx.moveTo(gx, H * 0.41);
        aCtx.quadraticCurveTo(gx + 3, H * 0.49, gx - 1, H * 0.57);
        aCtx.stroke();

        hCtx.strokeStyle = 'rgb(40,40,40)';
        hCtx.lineWidth = 3.2;
        hCtx.beginPath();
        hCtx.moveTo(gx, H * 0.41);
        hCtx.quadraticCurveTo(gx + 3, H * 0.49, gx - 1, H * 0.57);
        hCtx.stroke();
      }
      // Faint pectoral/flank scars
      aCtx.strokeStyle = 'rgba(220, 232, 240, 0.25)';
      aCtx.lineWidth = 1.2;
      for (let s = 0; s < 14; s++) {
        const sx = W * (0.28 + rand() * 0.48);
        const sy = H * (0.22 + rand() * 0.28);
        aCtx.beginPath();
        aCtx.moveTo(sx, sy);
        aCtx.lineTo(sx + (rand() - 0.5) * 28, sy + (rand() - 0.5) * 14);
        aCtx.stroke();
      }
      break;
    }

    case 'dolphin': {
      // Three-tone cape + lighter thoracic hourglass sweep + bright white belly
      aCtx.fillStyle = '#5f7690';
      aCtx.beginPath();
      aCtx.moveTo(0, H * 0.34);
      aCtx.bezierCurveTo(W * 0.35, H * 0.42, W * 0.65, H * 0.52, W, H * 0.46);
      aCtx.lineTo(W, H);
      aCtx.lineTo(0, H);
      aCtx.closePath();
      aCtx.fill();

      const dg = aCtx.createLinearGradient(0, H * 0.46, 0, H * 0.78);
      dg.addColorStop(0, '#9eb3c8');
      dg.addColorStop(0.55, '#dce5ef');
      dg.addColorStop(1, '#f3f7fa');
      aCtx.fillStyle = dg;
      aCtx.beginPath();
      aCtx.moveTo(0, H * 0.54);
      aCtx.bezierCurveTo(W * 0.4, H * 0.48, W * 0.75, H * 0.62, W, H * 0.56);
      aCtx.lineTo(W, H);
      aCtx.lineTo(0, H);
      aCtx.closePath();
      aCtx.fill();
      break;
    }

    case 'tuna': {
      // Metallic steel-blue dorsal, mirror silver flanks, warm yellow finlets edge on tail
      const tg = aCtx.createLinearGradient(0, 0, 0, H);
      tg.addColorStop(0, '#102946');
      tg.addColorStop(0.28, '#23557e');
      tg.addColorStop(0.42, '#86a9c4');
      tg.addColorStop(0.58, '#d4e2ee');
      tg.addColorStop(1, '#eef5fa');
      aCtx.fillStyle = tg;
      aCtx.fillRect(0, 0, W, H);

      // Subtle lateral iridescence & vertical mackerel-like faint bars
      for (let b = 0; b < 22; b++) {
        aCtx.fillStyle = 'rgba(205, 228, 248, 0.12)';
        aCtx.fillRect(W * (0.2 + b * 0.025), H * 0.25, 5, H * 0.35);
      }
      // Yellow dorsal/ventral peduncle finlet accents
      aCtx.fillStyle = '#e7c645';
      aCtx.fillRect(W * 0.08, 0, W * 0.22, H * 0.08);
      aCtx.fillRect(W * 0.08, H * 0.92, W * 0.22, H * 0.08);
      break;
    }

    case 'lanternfish': {
      // Iridescent metallic blue-bronze top + bright lateral photophore rows!
      const lg = aCtx.createLinearGradient(0, 0, 0, H);
      lg.addColorStop(0, '#171f3b');
      lg.addColorStop(0.35, '#3b4a6f');
      lg.addColorStop(0.56, '#b7b9cb');
      lg.addColorStop(1, '#848fa8');
      aCtx.fillStyle = lg;
      aCtx.fillRect(0, 0, W, H);

      // Scale grid shimmer
      for (let row = 4; row < 28; row++) {
        for (let col = 4; col < 38; col++) {
          const sx = (col / 40) * W + (row % 2) * 5;
          const sy = (row / 32) * H;
          aCtx.strokeStyle = 'rgba(220, 232, 255, 0.14)';
          aCtx.beginPath();
          aCtx.arc(sx, sy, 5, -0.7, 0.7);
          aCtx.stroke();
        }
      }
      // Photophore dots along belly and mid-lower flank
      for (let i = 0; i < 24; i++) {
        const px = W * (0.14 + i * 0.028);
        const py = H * (0.64 + Math.sin(i * 0.45) * 0.05);
        aCtx.fillStyle = '#d4f6ff';
        aCtx.beginPath();
        aCtx.arc(px, py, 3.2, 0, Math.PI * 2);
        aCtx.fill();
        if (eCtx) {
          eCtx.fillStyle = '#8ef0ff';
          eCtx.beginPath();
          eCtx.arc(px, py, 4.4, 0, Math.PI * 2);
          eCtx.fill();
        }
      }
      break;
    }

    case 'turtle': {
      // Olive-bronze dorsal carapace scute mosaic + cream/ochre plastron belly
      aCtx.fillStyle = '#3b4628';
      aCtx.fillRect(0, 0, W, H * 0.56);
      aCtx.fillStyle = '#c8b888';
      aCtx.fillRect(0, H * 0.56, W, H * 0.44);

      // Hexagonal carapace scutes with radiating amber sunburst streaks
      const scuteRows = 4;
      const scuteCols = 5;
      for (let r = 0; r < scuteRows; r++) {
        for (let c = 0; c < scuteCols; c++) {
          const cx = W * (0.18 + (c / scuteCols) * 0.62 + (r % 2) * 0.06);
          const cy = H * (0.1 + (r / scuteRows) * 0.38);
          const rad = 28;
          const sg = aCtx.createRadialGradient(cx, cy, 2, cx, cy, rad);
          sg.addColorStop(0, '#8d733c');
          sg.addColorStop(0.55, '#594e2a');
          sg.addColorStop(1, '#262d1b');
          aCtx.fillStyle = sg;
          aCtx.beginPath();
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2;
            const px = cx + Math.cos(ang) * rad * 1.15;
            const py = cy + Math.sin(ang) * rad * 0.85;
            if (k === 0) aCtx.moveTo(px, py);
            else aCtx.lineTo(px, py);
          }
          aCtx.closePath();
          aCtx.fill();
          aCtx.strokeStyle = '#1b2013';
          aCtx.lineWidth = 3;
          aCtx.stroke();

          // Bump height ridge around each scute
          hCtx.strokeStyle = 'rgb(45,45,45)';
          hCtx.lineWidth = 4;
          hCtx.stroke();
        }
      }

      // Mottled head/flipper scales forward (u > 0.78)
      for (let i = 0; i < 65; i++) {
        const sx = W * (0.76 + rand() * 0.24);
        const sy = H * (0.15 + rand() * 0.5);
        aCtx.fillStyle = rand() > 0.4 ? '#364427' : '#857c52';
        aCtx.beginPath();
        aCtx.ellipse(sx, sy, 6 + rand() * 5, 4 + rand() * 3, rand(), 0, Math.PI * 2);
        aCtx.fill();
      }
      break;
    }

    case 'manta': {
      // Top velvety charcoal-black with crisp chevron white shoulder patches! Bottom snowy white with dark gill/margin rim
      aCtx.fillStyle = '#171c26';
      aCtx.fillRect(0, 0, W, H * 0.5);
      aCtx.fillStyle = '#e7edf2';
      aCtx.fillRect(0, H * 0.5, W, H * 0.5);

      // Iconic bright white dorsal shoulder chevrons (broad & vivid)
      aCtx.fillStyle = 'rgba(232, 240, 246, 0.94)';
      aCtx.beginPath();
      aCtx.moveTo(W * 0.88, H * 0.04);
      aCtx.quadraticCurveTo(W * 0.64, H * 0.1, W * 0.5, H * 0.28);
      aCtx.quadraticCurveTo(W * 0.64, H * 0.34, W * 0.8, H * 0.2);
      aCtx.closePath();
      aCtx.fill();

      // Subtle belly spot cluster & 5 gill slits on underside
      for (let g = 0; g < 5; g++) {
        const gx = W * (0.58 + g * 0.032);
        aCtx.strokeStyle = 'rgba(40, 48, 60, 0.65)';
        aCtx.lineWidth = 3;
        aCtx.beginPath();
        aCtx.moveTo(gx, H * 0.68);
        aCtx.lineTo(gx - 6, H * 0.8);
        aCtx.stroke();
      }
      for (let s = 0; s < 16; s++) {
        aCtx.fillStyle = 'rgba(35, 42, 54, 0.5)';
        aCtx.beginPath();
        aCtx.ellipse(W * (0.28 + rand() * 0.34), H * (0.62 + rand() * 0.28), 6 + rand() * 8, 4 + rand() * 5, rand(), 0, Math.PI * 2);
        aCtx.fill();
      }
      break;
    }

    case 'whale': {
      // Dark weathered slate-gray skin covered in wrinkled folds, giant-squid sucker scars, and subtle ridges
      aCtx.fillStyle = '#333d4b';
      aCtx.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 6) {
        const wv = (rand() - 0.5) * 14;
        aCtx.fillStyle = `rgba(22, 27, 34, ${0.15 + rand() * 0.18})`;
        aCtx.fillRect(0, y, W, 3);
        hCtx.fillStyle = `rgb(${128 + wv * 4},${128 + wv * 4},${128 + wv * 4})`;
        hCtx.fillRect(0, y, W, 4);
      }
      // Circular squid-sucker scars & pale knuckle scrapes on head (u > 0.6)
      for (let s = 0; s < 35; s++) {
        const sx = W * (0.45 + rand() * 0.53);
        const sy = H * rand();
        aCtx.strokeStyle = 'rgba(170, 182, 198, 0.36)';
        aCtx.lineWidth = 2;
        aCtx.beginPath();
        aCtx.arc(sx, sy, 3 + rand() * 5, 0, Math.PI * 2);
        aCtx.stroke();
        aCtx.beginPath();
        aCtx.moveTo(sx, sy);
        aCtx.lineTo(sx - 18 - rand() * 25, sy + (rand() - 0.5) * 8);
        aCtx.stroke();
      }
      break;
    }

    case 'jelly-moon': {
      // Translucent ice-blue bell with 4 horseshoe-shaped lilac/lavender gonads near apex!
      aCtx.fillStyle = '#a4c8ef';
      aCtx.fillRect(0, 0, W, H);
      // 4 glowing horseshoe rings around u=0.45..0.55 near center
      const centers = [
        [0.42, 0.42],
        [0.58, 0.42],
        [0.42, 0.58],
        [0.58, 0.58],
      ];
      for (const [cx, cy] of centers) {
        aCtx.strokeStyle = '#d387d9';
        aCtx.lineWidth = 8;
        aCtx.beginPath();
        aCtx.arc(W * cx, H * cy, 24, 0.4, Math.PI * 1.75);
        aCtx.stroke();
        if (eCtx) {
          eCtx.strokeStyle = '#b478e6';
          eCtx.lineWidth = 9;
          eCtx.beginPath();
          eCtx.arc(W * cx, H * cy, 24, 0.4, Math.PI * 1.75);
          eCtx.stroke();
        }
      }
      // Radial gastrovascular canals
      aCtx.strokeStyle = 'rgba(215, 236, 255, 0.45)';
      aCtx.lineWidth = 2;
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2;
        aCtx.beginPath();
        aCtx.moveTo(W * 0.5, H * 0.5);
        aCtx.lineTo(W * 0.5 + Math.cos(ang) * W * 0.48, H * 0.5 + Math.sin(ang) * H * 0.48);
        aCtx.stroke();
      }
      break;
    }

    case 'jelly-atolla': {
      // Deep crimson/burgundy bell with vivid electric-cyan coronal bioluminescent ring
      aCtx.fillStyle = '#731422';
      aCtx.fillRect(0, 0, W, H);
      // Coronal radial grooves & glowing pinwheel ring around bell rim
      for (let g = 0; g < 22; g++) {
        const gx = (g / 22) * W;
        aCtx.fillStyle = g % 2 === 0 ? '#500d17' : '#962235';
        aCtx.fillRect(gx, H * 0.35, W / 24, H * 0.65);
        hCtx.fillStyle = g % 2 === 0 ? 'rgb(90,90,90)' : 'rgb(165,165,165)';
        hCtx.fillRect(gx, H * 0.35, W / 24, H * 0.65);
      }
      if (eCtx) {
        // Electric blue burglar-alarm coronal ring at mid-bell
        const eg = eCtx.createLinearGradient(0, H * 0.42, 0, H * 0.68);
        eg.addColorStop(0, '#000000');
        eg.addColorStop(0.45, '#13bfff');
        eg.addColorStop(0.55, '#6cf2ff');
        eg.addColorStop(1, '#000000');
        eCtx.fillStyle = eg;
        eCtx.fillRect(0, H * 0.42, W, H * 0.26);
      }
      break;
    }

    case 'squid-giant': {
      // Crimson-rust mantle dappled with iridescent ivory chromatophore spots
      const sg = aCtx.createLinearGradient(0, 0, 0, H);
      sg.addColorStop(0, '#962720');
      sg.addColorStop(0.5, '#ba3f2f');
      sg.addColorStop(1, '#df8f7d');
      aCtx.fillStyle = sg;
      aCtx.fillRect(0, 0, W, H);

      for (let i = 0; i < 420; i++) {
        const x = rand() * W;
        const y = rand() * H;
        aCtx.fillStyle =
          rand() > 0.35 ? 'rgba(65, 14, 12, 0.42)' : 'rgba(245, 200, 185, 0.36)';
        aCtx.beginPath();
        aCtx.arc(x, y, 2 + rand() * 5.5, 0, Math.PI * 2);
        aCtx.fill();
      }
      break;
    }

    case 'squid-vampire': {
      // Deep maroon-velvet mantle + blue glowing arm-tip photophores
      aCtx.fillStyle = '#3b111c';
      aCtx.fillRect(0, 0, W, H);
      for (let i = 0; i < 180; i++) {
        aCtx.fillStyle = 'rgba(22, 6, 12, 0.45)';
        aCtx.beginPath();
        aCtx.arc(rand() * W, rand() * H, 4 + rand() * 9, 0, Math.PI * 2);
        aCtx.fill();
      }
      if (eCtx) {
        // Photophore spots near base of fins/rear mantle
        for (let i = 0; i < 2; i++) {
          eCtx.fillStyle = '#4ad8ff';
          eCtx.beginPath();
          eCtx.arc(W * 0.32, H * (i === 0 ? 0.28 : 0.72), 14, 0, Math.PI * 2);
          eCtx.fill();
        }
      }
      break;
    }

    case 'angler': {
      // Mottled obsidian-charcoal velvety warty abyssal skin
      aCtx.fillStyle = '#17151a';
      aCtx.fillRect(0, 0, W, H);
      for (let i = 0; i < 350; i++) {
        const x = rand() * W;
        const y = rand() * H;
        const r = 2 + rand() * 6;
        aCtx.fillStyle = rand() > 0.5 ? '#26212a' : '#0c0b0e';
        aCtx.beginPath();
        aCtx.arc(x, y, r, 0, Math.PI * 2);
        aCtx.fill();
        hCtx.fillStyle = rand() > 0.5 ? 'rgb(185,185,185)' : 'rgb(85,85,85)';
        hCtx.beginPath();
        hCtx.arc(x, y, r, 0, Math.PI * 2);
        hCtx.fill();
      }
      break;
    }

    case 'viperfish': {
      // Gunmetal blue-silver metallic iridescent scales + 2 ventral rows of glowing photophores
      const vg = aCtx.createLinearGradient(0, 0, 0, H);
      vg.addColorStop(0, '#0f1622');
      vg.addColorStop(0.45, '#2b394d');
      vg.addColorStop(1, '#11161f');
      aCtx.fillStyle = vg;
      aCtx.fillRect(0, 0, W, H);

      // Large hexagonal metallic plate ridges
      for (let col = 0; col < 24; col++) {
        const x = (col / 24) * W;
        aCtx.strokeStyle = 'rgba(130, 165, 210, 0.22)';
        aCtx.lineWidth = 2;
        aCtx.beginPath();
        aCtx.moveTo(x, 0);
        aCtx.lineTo(x + 8, H);
        aCtx.stroke();
        hCtx.strokeStyle = 'rgb(168,168,168)';
        hCtx.beginPath();
        hCtx.moveTo(x, 0);
        hCtx.lineTo(x + 8, H);
        hCtx.stroke();
      }
      if (eCtx) {
        for (let i = 0; i < 28; i++) {
          const px = W * (0.08 + i * 0.031);
          eCtx.fillStyle = '#53dcff';
          eCtx.beginPath();
          eCtx.arc(px, H * 0.82, 3.2, 0, Math.PI * 2);
          eCtx.arc(px, H * 0.91, 2.8, 0, Math.PI * 2);
          eCtx.fill();
        }
      }
      break;
    }

    case 'dumbo': {
      // Soft salmon-peach translucent gelatinous octopus skin
      const dg = aCtx.createLinearGradient(0, 0, 0, H);
      dg.addColorStop(0, '#f3a48a');
      dg.addColorStop(0.5, '#f6b9a3');
      dg.addColorStop(1, '#fad7cb');
      aCtx.fillStyle = dg;
      aCtx.fillRect(0, 0, W, H);
      for (let i = 0; i < 120; i++) {
        aCtx.fillStyle = 'rgba(255, 224, 212, 0.28)';
        aCtx.beginPath();
        aCtx.arc(rand() * W, rand() * H, 4 + rand() * 8, 0, Math.PI * 2);
        aCtx.fill();
      }
      break;
    }

    case 'gulper': {
      // Matte pitch-black / ink-violet ribbon skin with white lateral line
      aCtx.fillStyle = '#0e0c14';
      aCtx.fillRect(0, 0, W, H);
      // Subtle white-silver lateral line along mid-body
      aCtx.strokeStyle = 'rgba(205, 212, 228, 0.45)';
      aCtx.lineWidth = 2;
      aCtx.beginPath();
      aCtx.moveTo(0, H * 0.45);
      aCtx.lineTo(W, H * 0.45);
      aCtx.stroke();
      break;
    }

    case 'snailfish': {
      // Translucent pale blush-pink gelatinous skin with rosy visceral core glow
      const sg = aCtx.createLinearGradient(0, 0, 0, H);
      sg.addColorStop(0, '#ecaab6');
      sg.addColorStop(0.45, '#f6cad3');
      sg.addColorStop(0.75, '#fbe2e7');
      sg.addColorStop(1, '#f4b8c4');
      aCtx.fillStyle = sg;
      aCtx.fillRect(0, 0, W, H);
      // Warm coral-pink visceral core near forward-mid belly
      const vg = aCtx.createRadialGradient(W * 0.68, H * 0.62, 6, W * 0.68, H * 0.62, W * 0.18);
      vg.addColorStop(0, 'rgba(222, 112, 128, 0.65)');
      vg.addColorStop(1, 'rgba(222, 112, 128, 0)');
      aCtx.fillStyle = vg;
      aCtx.fillRect(0, 0, W, H);
      break;
    }

    case 'amphipod': {
      // Translucent ivory-cream chitin armor plates with distinct amber-tan plate overlaps
      const ag = aCtx.createLinearGradient(0, 0, 0, H);
      ag.addColorStop(0, '#dfd0b8');
      ag.addColorStop(0.55, '#ede4d3');
      ag.addColorStop(1, '#d9c7ab');
      aCtx.fillStyle = ag;
      aCtx.fillRect(0, 0, W, H);
      // Shaded articulated exoskeleton plate seams
      for (let p = 1; p < 12; p++) {
        const px = (p / 12) * W;
        const pg = aCtx.createLinearGradient(px - 14, 0, px + 4, 0);
        pg.addColorStop(0, 'rgba(130, 96, 64, 0)');
        pg.addColorStop(0.8, 'rgba(130, 96, 64, 0.42)');
        pg.addColorStop(1, 'rgba(85, 60, 38, 0.72)');
        aCtx.fillStyle = pg;
        aCtx.fillRect(px - 14, 0, 18, H);

        hCtx.strokeStyle = 'rgb(45,45,45)';
        hCtx.lineWidth = 6;
        hCtx.beginPath();
        hCtx.moveTo(px, 0);
        hCtx.lineTo(px, H);
        hCtx.stroke();
      }
      break;
    }

    case 'tubeworm': {
      // Parchment-white chitinous ringed stalk
      aCtx.fillStyle = '#d8d3c8';
      aCtx.fillRect(0, 0, W, H);
      for (let r = 0; r < 24; r++) {
        const ry = (r / 24) * H;
        aCtx.strokeStyle = 'rgba(110, 102, 92, 0.45)';
        aCtx.lineWidth = 2.5;
        aCtx.beginPath();
        aCtx.moveTo(0, ry);
        aCtx.lineTo(W, ry);
        aCtx.stroke();
        hCtx.strokeStyle = 'rgb(75,75,75)';
        hCtx.lineWidth = 3.5;
        hCtx.stroke();
      }
      break;
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const normalMap = heightCanvasToNormalTexture(heightCanvas, spec.bumpStrength ?? 1.8);

  let emissiveMap: THREE.CanvasTexture | undefined;
  if (emCanvas) {
    emissiveMap = new THREE.CanvasTexture(emCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.needsUpdate = true;
  }

  const res = { map, normalMap, emissiveMap };
  skinCache.set(spec.id, res);
  return res;
}

export function createSpeciesMaterial(
  spec: SpeciesSkinSpec,
  uniforms: SwimUniforms,
  extra?: THREE.MeshPhysicalMaterialParameters
): THREE.MeshPhysicalMaterial {
  const maps = generateSpeciesMaps(spec);
  return makeSwimMaterial(
    {
      map: maps.map,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: spec.roughness,
      metalness: spec.metalness ?? 0.04,
      clearcoat: spec.clearcoat,
      clearcoatRoughness: spec.clearcoatRoughness,
      transmission: spec.transmission ?? 0,
      thickness: spec.transmission ? 0.5 : 0,
      transparent: (spec.opacity ?? 1) < 1 || (spec.transmission ?? 0) > 0,
      opacity: spec.opacity ?? 1,
      emissive: spec.emissiveHex ? new THREE.Color(spec.emissiveHex) : new THREE.Color(0x000000),
      emissiveMap: maps.emissiveMap ?? null,
      emissiveIntensity: spec.emissiveIntensity ?? 0,
      side: extra?.side ?? THREE.FrontSide,
      ...extra,
    },
    uniforms
  );
}
