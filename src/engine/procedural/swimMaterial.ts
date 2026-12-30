import * as THREE from 'three';

export interface SwimUniforms {
  uTime: { value: number };
  uPhase: { value: number };
  uMode: { value: number }; // 0=fish Z, 1=cetacean Y, 2=wing flap, 3=medusa bell, 4=vertical sway
  uAmp: { value: number };
  uFreq: { value: number };
  uXRange: { value: THREE.Vector2 }; // (tailX or minCoord, headX or maxCoord)
  uWingStart: { value: number }; // half-width where wing/flipper motion starts (mode 2)
}

export function createSwimUniforms(opts?: {
  mode?: number;
  amp?: number;
  freq?: number;
  phase?: number;
  xRange?: [number, number];
  wingStart?: number;
}): SwimUniforms {
  return {
    uTime: { value: 0 },
    uPhase: { value: opts?.phase ?? 0 },
    uMode: { value: opts?.mode ?? 0 },
    uAmp: { value: opts?.amp ?? 0.08 },
    uFreq: { value: opts?.freq ?? 3.6 },
    uXRange: {
      value: new THREE.Vector2(opts?.xRange?.[0] ?? -1.0, opts?.xRange?.[1] ?? 1.0),
    },
    uWingStart: { value: opts?.wingStart ?? 0.08 },
  };
}

const SWIM_COMMON_GLSL = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uMode;
uniform float uAmp;
uniform float uFreq;
uniform vec2 uXRange;
uniform float uWingStart;

vec3 swimDisplace(vec3 p) {
  vec3 d = vec3(0.0);
  if (uAmp <= 0.00001) return d;

  float span = max(uXRange.y - uXRange.x, 0.001);

  if (uMode < 0.5) {
    // 0: Lateral S-wave along X (head at uXRange.y, tail at uXRange.x)
    float t = clamp((uXRange.y - p.x) / span, 0.0, 1.0);
    float env = mix(0.06, 1.0, pow(t, 1.48));
    d.z += uAmp * env * sin(uPhase + uTime - t * uFreq);
  } else if (uMode < 1.5) {
    // 1: Dorsoventral fluke wave along X (whales / dolphins)
    float t = clamp((uXRange.y - p.x) / span, 0.0, 1.0);
    float env = mix(0.04, 1.0, pow(t, 1.55));
    d.y += uAmp * env * sin(uPhase + uTime - t * uFreq);
  } else if (uMode < 2.5) {
    // 2: Manta wing / sea-turtle flipper flap from center outward along |Z|
    float az = abs(p.z);
    float wSpan = max(uXRange.y - uWingStart, 0.05);
    float w = clamp((az - uWingStart) / wSpan, 0.0, 1.0);
    float leadLag = (uXRange.x - p.x) * 0.45;
    d.y += uAmp * pow(w, 1.32) * sin(uPhase + uTime - w * uFreq + leadLag);
  } else if (uMode < 3.5) {
    // 3: Medusa bell pulsation & trailing tentacle sway (axis along Y)
    // uXRange.x = bottom tip Y, uXRange.y = bell apex Y, uWingStart = bell rim Y
    float pulse = sin(uPhase + uTime);
    if (p.y >= uWingStart) {
      float h = clamp((uXRange.y - p.y) / max(uXRange.y - uWingStart, 0.05), 0.0, 1.0);
      float rim = pow(h, 1.15);
      float rLen = length(p.xz) + 0.0001;
      vec2 radialDir = p.xz / rLen;
      d.xz += radialDir * (uAmp * rim * pulse);
      d.y -= uAmp * 0.42 * (1.0 - h) * pulse;
    } else {
      float tailT = clamp((uWingStart - p.y) / max(uWingStart - uXRange.x, 0.05), 0.0, 1.0);
      float rLen = length(p.xz);
      float wave = sin(uPhase + uTime - tailT * uFreq + p.x * 2.1 + p.z * 1.7);
      d.x += uAmp * 0.65 * pow(tailT, 1.25) * wave;
      d.z += uAmp * 0.65 * pow(tailT, 1.25) * cos(uPhase + uTime - tailT * uFreq + p.z * 2.0);
      d.xz += normalize(p.xz + vec2(0.0001)) * (uAmp * 0.45 * (1.0 - tailT) * pulse * step(0.02, rLen));
    }
  } else {
    // 4: Vertical current sway anchored at base Y = uXRange.x, tip at uXRange.y
    float h = clamp((p.y - uXRange.x) / span, 0.0, 1.0);
    float env = pow(h, 1.45);
    d.x += uAmp * env * sin(uPhase + uTime * 0.9 - h * uFreq + p.z * 2.3);
    d.z += uAmp * 0.7 * env * cos(uPhase + uTime * 0.78 - h * uFreq + p.x * 2.1);
  }
  return d;
}
`;

export function applySwimShader(
  material: THREE.MeshPhysicalMaterial,
  uniforms: SwimUniforms
): THREE.MeshPhysicalMaterial {
  material.customProgramCacheKey = () => 'abyssal-swim-v1';
  material.onBeforeCompile = (shader) => {
    // The normal texture's alpha stores micro-roughness, avoiding an extra sampler.
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      #ifdef USE_NORMALMAP
        roughnessFactor *= texture2D(normalMap, vNormalMapUv).a;
      #endif
    `).replace('#include <opaque_fragment>', `
      float edgeLight = pow(1. - clamp(dot(normal, normalize(vViewPosition)),0.,1.), 3.);
      outgoingLight += diffuseColor.rgb * edgeLight * vec3(.06,.17,.22);
      #include <opaque_fragment>
    `);
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uPhase = uniforms.uPhase;
    shader.uniforms.uMode = uniforms.uMode;
    shader.uniforms.uAmp = uniforms.uAmp;
    shader.uniforms.uFreq = uniforms.uFreq;
    shader.uniforms.uXRange = uniforms.uXRange;
    shader.uniforms.uWingStart = uniforms.uWingStart;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${SWIM_COMMON_GLSL}`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        if (uAmp > 0.00001) {
          float swimEps = 0.015;
          vec3 swimD0 = swimDisplace(position);
          vec3 swimDx = swimDisplace(position + vec3(swimEps, 0.0, 0.0)) - swimD0;
          vec3 swimDz = swimDisplace(position + vec3(0.0, 0.0, swimEps)) - swimD0;
          vec3 swimDy = swimDisplace(position + vec3(0.0, swimEps, 0.0)) - swimD0;
          // Rotate local normal approximately by inverse transpose of deformation Jacobian
          float dZ_dX = swimDx.z / swimEps;
          float dY_dX = swimDx.y / swimEps;
          float dY_dZ = swimDz.y / swimEps;
          float dX_dY = swimDy.x / swimEps;
          float dZ_dY = swimDy.z / swimEps;
          objectNormal.x -= objectNormal.z * dZ_dX + objectNormal.y * dY_dX;
          objectNormal.z -= objectNormal.y * dY_dZ;
          objectNormal.y -= objectNormal.x * dX_dY + objectNormal.z * dZ_dY;
          objectNormal = normalize(objectNormal);
        }`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed += swimDisplace(position);`
      );
  };
  return material;
}

export function makeSwimMaterial(
  params: THREE.MeshPhysicalMaterialParameters,
  uniforms: SwimUniforms
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial(params);
  return applySwimShader(mat, uniforms);
}
