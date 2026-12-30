import * as THREE from 'three';
import { wavesToGLSL } from './waves';

/**
 * Photorealistic Custom GLSL Ocean Surface Shader:
 * - 6 layered Gerstner swells in vertex shader
 * - 4-octave scrolling water normal map + GGX sun specular glitter + Schlick Fresnel
 * - Wave-crest subsurface scattering + lacy whitecap foam + hull contact foam ring
 * - Underwater underside (!gl_FrontFacing): bright Snell's Window + Voronoi caustics
 */
export function createOceanSurfaceMaterial(waterNormalMap: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.35, 0.168, -0.88).normalize() },
      uCamPos: { value: new THREE.Vector3(0, 10, 26) },
      uNormalMap: { value: waterNormalMap },
      uShipPos: { value: new THREE.Vector3(7.4, 0, -4.4) },
      uShipYaw: { value: 0 },
      uRipples: {
        value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, -100, 0)),
      },
    },
    side: THREE.DoubleSide,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec4 uRipples[12];
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveHeight;
      varying float vCrestFactor;
      varying float vRippleFoam;

      vec3 gerstnerWave(
        vec2 pos,
        vec2 dir,
        float steepness,
        float wavelength,
        float speed,
        float time,
        inout vec3 tangent,
        inout vec3 binormal
      ) {
        float k = 6.2831853 / wavelength;
        float c = sqrt(9.8 / k) * speed;
        vec2 d = normalize(dir);
        float f = k * (dot(d, pos) - c * time);
        float a = steepness / k;

        tangent += vec3(
          -d.x * d.x * (steepness * sin(f)),
          d.x * (steepness * cos(f)),
          -d.x * d.y * (steepness * sin(f))
        );
        binormal += vec3(
          -d.x * d.y * (steepness * sin(f)),
          d.y * (steepness * cos(f)),
          -d.y * d.y * (steepness * sin(f))
        );
        return vec3(
          d.x * (a * cos(f)),
          a * sin(f),
          d.y * (a * cos(f))
        );
      }

      void main() {
        vec4 worldBase = modelMatrix * vec4(position, 1.0);
        vec2 xz = worldBase.xz;

        vec3 tangent = vec3(1.0, 0.0, 0.0);
        vec3 binormal = vec3(0.0, 0.0, 1.0);
        vec3 disp = vec3(0.0);

${wavesToGLSL()}

        float rippleFoam = 0.0;
        vec2 baseXZ = worldBase.xz + disp.xz;
        for (int i = 0; i < 12; i++) {
          vec4 rInfo = uRipples[i];
          if (rInfo.w <= 0.0) continue;
          float r = distance(baseXZ, rInfo.xy);
          float age = uTime - rInfo.z;
          if (age > 0.0 && age < 5.0) {
            float ring = rInfo.w * sin(r * 4.2 - age * 8.5) * exp(-age * 0.8) * exp(-abs(r - age * 2.6) * 0.9);
            disp.y += ring;
            rippleFoam += abs(ring) * 1.6;
          }
        }
        vRippleFoam = rippleFoam;

        vec3 displacedWorld = worldBase.xyz + disp;
        vWorldPos = displacedWorld;
        vWaveHeight = disp.y;
        vNormal = normalize(cross(binormal, tangent));
        vCrestFactor = clamp((disp.y + 0.3) * 0.72 + (1.0 - vNormal.y) * 2.2, 0.0, 1.5);

        gl_Position = projectionMatrix * viewMatrix * vec4(displacedWorld, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uCamPos;
      uniform sampler2D uNormalMap;
      uniform vec3 uShipPos;
      uniform float uShipYaw;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveHeight;
      varying float vCrestFactor;
      varying float vRippleFoam;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float ggxDistribution(float NoH, float roughness) {
        float a = roughness * roughness;
        float a2 = a * a;
        float denom = (NoH * NoH) * (a2 - 1.0) + 1.0;
        return a2 / (3.14159265 * denom * denom + 0.0001);
      }

      vec3 sampleMultiScaleNormal(vec2 worldXZ, float t, float distFade) {
        vec3 n1 = texture2D(uNormalMap, worldXZ * 0.055 + vec2(t * 0.022, t * 0.015)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uNormalMap, worldXZ * 0.13 - vec2(t * 0.032, -t * 0.024)).xyz * 2.0 - 1.0;
        vec3 n3 = texture2D(uNormalMap, worldXZ * 0.34 + vec2(-t * 0.045, t * 0.038)).xyz * 2.0 - 1.0;
        vec3 n4 = texture2D(uNormalMap, worldXZ * 0.85 + vec2(t * 0.06, -t * 0.05)).xyz * 2.0 - 1.0;
        vec3 micro = normalize(n1 * 0.45 + n2 * 0.32 + n3 * 0.18 * distFade + n4 * 0.10 * distFade);
        return vec3(micro.x, micro.z, micro.y);
      }

      void main() {
        vec3 viewVec = uCamPos - vWorldPos;
        float dist = length(viewVec);
        vec3 V = viewVec / max(dist, 0.001);
        float detailFade = 1.0 - smoothstep(24.0, 160.0, dist);

        vec3 mic = sampleMultiScaleNormal(vWorldPos.xz, uTime, detailFade);
        vec3 N = normalize(vNormal + vec3(mic.x, 0.0, mic.z) * (0.48 + 0.25 * detailFade));

        if (gl_FrontFacing) {
          float NoV = max(dot(N, V), 0.001);
          float fresnel = 0.02 + 0.98 * pow(1.0 - NoV, 5.0);

          // Golden-hour sky reflection color
          vec3 R = reflect(-V, N);
          float ry = clamp(R.y, 0.0, 1.0);
          vec3 skyZenith = vec3(0.05, 0.18, 0.36);
          vec3 skyMid = vec3(0.24, 0.42, 0.60);
          vec3 skyPeach = vec3(1.0, 0.68, 0.46);
          vec3 skyRefl = mix(skyPeach, skyMid, smoothstep(0.0, 0.26, ry));
          skyRefl = mix(skyRefl, skyZenith, smoothstep(0.22, 0.78, ry));

          // Sun corona reflection & sharp GGX glittering sun path
          vec3 L = normalize(uSunDir);
          vec3 H = normalize(L + V);
          float NoH = max(dot(N, H), 0.0);
          float specGGX = ggxDistribution(NoH, 0.048) * 0.036;
          float sunCorona = pow(max(dot(R, L), 0.0), 18.0) * 0.62;
          vec3 sunCol = vec3(1.0, 0.80, 0.56) * specGGX + vec3(1.0, 0.64, 0.40) * sunCorona;

          // Deep Atlantic water absorption + vivid turquoise crest subsurface scattering
          vec3 deepWater = vec3(0.008, 0.075, 0.145);
          vec3 shallowGlow = vec3(0.04, 0.46, 0.55);
          float sss = pow(clamp(vWaveHeight * 0.95 + 0.42, 0.0, 1.0), 2.2) *
                      (0.35 + 0.65 * pow(max(0.0, dot(V, -L)), 2.0));
          vec3 waterBody = mix(deepWater, shallowGlow, sss * 0.82);

          // Lacy fBm whitecap foam + subtle hull waterline foam collar around ship
          float f1 = noise2D(vWorldPos.xz * 1.45 + uTime * 0.35);
          float f2 = noise2D(vWorldPos.xz * 3.8 - uTime * 0.55);
          float foamNoise = f1 * 0.62 + f2 * 0.38;
          float crestFoam = smoothstep(0.92, 1.38, vCrestFactor + foamNoise * 0.48);

          vec2 shipRel = vWorldPos.xz - uShipPos.xz;
          float cy = cos(uShipYaw);
          float sy = sin(uShipYaw);
          vec2 localShip = vec2(shipRel.x * cy - shipRel.y * sy, shipRel.x * sy + shipRel.y * cy);
          float hullEllip = length(vec2((localShip.x - 0.4) / 6.2, localShip.y / 1.95));
          float sternDistance = max(0., -localShip.x - 4.4);
          float wake = exp(-sternDistance*.15) * smoothstep(0.,2.,sternDistance) *
            exp(-abs(abs(localShip.y)-1.15-.24*sternDistance)*1.45) *
            smoothstep(.24,.78,noise2D(localShip*vec2(1.5,5.)+vec2(uTime*.88,0.)));
          float hullFoam = (1.0 - smoothstep(0.92, 1.24, hullEllip)) * smoothstep(0.32, 0.75, foamNoise);

          float totalFoam = clamp(crestFoam * 0.75 + hullFoam * 0.85 + wake*.78 + clamp(vRippleFoam, 0.0, 0.6), 0.0, 0.95);

          vec3 col = mix(waterBody, skyRefl, clamp(fresnel, 0.0, 0.94)) + sunCol;
          col = mix(col, vec3(0.92, 0.96, 0.99), totalFoam);

          // Distance atmospheric horizon blend
          float fogFactor = smoothstep(55.0, 225.0, dist);
          col = mix(col, vec3(0.76, 0.54, 0.46), fogFactor * 0.86);

          gl_FragColor = vec4(pow(max(col,vec3(0.)),vec3(2.1))*.78, 0.97);
        } else {
          // Underwater looking UP at surface (Snell's Window + Voronoi caustics)
          vec3 nDown = -N;
          float cosTheta = max(dot(nDown, V), 0.0);
          float snellWindow = smoothstep(0.46, 0.74, cosTheta);

          float c1 = noise2D(vWorldPos.xz * 0.65 + vec2(uTime * 0.45, uTime * 0.32));
          float c2 = noise2D(vWorldPos.xz * 1.45 - vec2(uTime * 0.55, -uTime * 0.28));
          float caustic = pow(clamp(1.0 - abs(c1 - c2) * 2.2, 0.0, 1.0), 3.0);

          vec3 windowCol = mix(vec3(0.09, 0.62, 0.78), vec3(0.84, 0.95, 1.0), snellWindow * 0.76 + caustic * 0.22);
          vec3 internalCol = mix(vec3(0.01, 0.11, 0.22), vec3(0.06, 0.38, 0.52), caustic * 0.6);

          vec3 col = mix(internalCol, windowCol, snellWindow);
          float fadeDist = 1.0 - smoothstep(42.0, 180.0, dist);
          gl_FragColor = vec4(pow(max(col,vec3(0.)),vec3(2.1))*.78, 0.88 * fadeDist);
        }
      }
    `,
  });
}

/**
 * 5-Octave Volumetric Golden-Hour Sky Dome with clean underwater dissolution
 */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.35, 0.168, -0.88).normalize() },
      uDeepColor: { value: new THREE.Color('#084b73') },
      uUnderwaterBlend: { value: 0.0 },
    },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uDeepColor;
      uniform float uUnderwaterBlend;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm5(vec2 p) {
        float val = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 5; i++) {
          val += amp * noise(p);
          p = p * 2.05 + vec2(13.1, 7.7);
          amp *= 0.5;
        }
        return val;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.25, 1.0);

        vec3 zenith = vec3(0.05, 0.16, 0.34);
        vec3 midSky = vec3(0.24, 0.42, 0.60);
        vec3 horizon = vec3(0.96, 0.62, 0.44);
        vec3 below = vec3(0.02, 0.08, 0.16);

        vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.25, max(h, 0.0)));
        col = mix(col, zenith, smoothstep(0.20, 0.78, max(h, 0.0)));
        if (h < 0.0) {
          col = mix(horizon * 0.72, below, smoothstep(0.0, -0.18, h));
        }

        // Golden sun disc & wide Mie scatter glow
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.66, 0.42) * pow(sunAmt, 6.0) * 0.38;
        col += vec3(1.0, 0.82, 0.62) * pow(sunAmt, 42.0) * 0.55;
        col += vec3(1.0, 0.94, 0.84) * smoothstep(0.9982, 0.9996, sunAmt) * 1.65;

        // 5-octave sunlit volumetric cloud layer
        if (d.y > 0.015) {
          vec2 uv = d.xz / (d.y + 0.16);
          float cloudDensity = fbm5(uv * 0.85 + vec2(uTime * 0.008, uTime * 0.003));
          float cloudMask = smoothstep(0.37, 0.68, cloudDensity) *
                            smoothstep(0.015, 0.18, d.y) *
                            (1.0 - smoothstep(0.45, 0.92, d.y));
          float rimLight = pow(sunAmt, 2.5);
          vec3 cloudShadow = vec3(0.32, 0.38, 0.50);
          vec3 cloudLit = mix(vec3(0.88, 0.82, 0.84), vec3(1.0, 0.76, 0.56), rimLight);
          vec3 cloudCol = mix(cloudShadow, cloudLit, smoothstep(0.42, 0.78, cloudDensity) * 0.8 + rimLight * 0.35);
          col = mix(col, cloudCol, cloudMask * 0.84);
        }

        col = mix(col, uDeepColor, clamp(uUnderwaterBlend, 0.0, 1.0));
        gl_FragColor = vec4(pow(max(col,vec3(0.)),vec3(2.1))*.78, 1.0);
      }
    `,
  });
}

/**
 * Animated Kelvin V-wake & prop wash foam trail behind R/V ABİSAL
 */
export function createShipWakeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        // vUv.x = 1 at stern, 0 far behind stern; vUv.y = 0.5 center axis
        float trail = 1.0 - vUv.x;
        float distFromCenter = abs(vUv.y - 0.5) * 2.0;

        // Kelvin V-arms widening behind stern
        float vArmPos = 0.14 + trail * 0.74;
        float vArm = exp(-pow((distFromCenter - vArmPos) * 5.8, 2.0));
        float propWash = exp(-pow(distFromCenter * 3.6, 2.0)) * (1.0 - trail * 0.65);

        float n = noise(vec2(vUv.x * 18.0 + uTime * 1.4, vUv.y * 14.0)) * 0.65 +
                  noise(vec2(vUv.x * 36.0 + uTime * 2.1, vUv.y * 28.0)) * 0.35;

        float fadeBack = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        float alpha = clamp((vArm * 0.65 + propWash * 0.85) * smoothstep(0.28, 0.78, n) * fadeBack, 0.0, 0.78);

        gl_FragColor = vec4(0.92, 0.97, 1.0, alpha);
      }
    `,
  });
}

/**
 * Volumetric diagonal underwater sun god rays
 */
export function createGodRayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
      uColor: { value: new THREE.Color('#47D8F5') },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        float edgeFade = sin(vUv.x * 3.14159265);
        edgeFade = pow(max(edgeFade, 0.0), 1.6);
        float verticalFade = smoothstep(0.0, 0.18, vUv.y) * pow(vUv.y, 0.85);
        float shimmer = 0.68 + 0.32 * sin(vUv.x * 16.0 + uTime * 1.1) * cos(vUv.y * 5.0 - uTime * 0.7);
        float alpha = edgeFade * verticalFade * shimmer * 0.14 * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Realistic 3D refractive bubble impostor shader with crisp Fresnel rim, thin-film iridescence & specular glints
 */
export function createRealisticBubbleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uLightLevel: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aTint;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vTint;

      void main() {
        vAlpha = aAlpha;
        vTint = aTint;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mvPosition.z, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (190.0 / dist), 2.5, 72.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uLightLevel;
      varying float vAlpha;
      varying float vTint;

      void main() {
        if (vAlpha <= 0.01) discard;
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        // Slight natural vertical bubble oblateness
        p.y *= 1.06;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;

        float nz = sqrt(max(0.0, 1.0 - r2));
        vec3 normal = vec3(p.x, -p.y, nz);

        float fresnel = pow(1.0 - nz, 2.5);
        float innerRing = smoothstep(0.62, 0.96, 1.0 - nz) * 0.35;

        vec3 keyDir = normalize(vec3(-0.46, 0.60, 0.65));
        vec3 bounceDir = normalize(vec3(0.45, -0.55, 0.55));
        float specKey = pow(max(dot(normal, keyDir), 0.0), 54.0);
        float specBounce = pow(max(dot(normal, bounceDir), 0.0), 16.0) * 0.48;

        vec3 rimCyan = vec3(0.46, 0.92, 1.0);
        vec3 rimCoral = vec3(1.0, 0.68, 0.58);
        vec3 rimColor = mix(rimCyan, rimCoral, vTint * 0.45);

        float ambientRim = mix(0.30, 1.0, uLightLevel);
        vec3 col = rimColor * (fresnel + innerRing) * ambientRim +
                   vec3(0.96, 0.99, 1.0) * (specKey * 1.45 + specBounce * ambientRim);

        float alpha = clamp((fresnel * 0.74 + innerRing * 0.3 + specKey * 0.98 + specBounce * 0.4 + 0.04) * vAlpha, 0.0, 0.94);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Translucent Fresnel bioluminescent shader for jellyfish bells & deep-sea glowing organs
 */
export function createBioluminescentBellMaterial(
  coreHex: string,
  rimHex: string,
  pulseSpeed = 2.0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uPulseSpeed: { value: pulseSpeed },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform float uPulseSpeed;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;

      void main() {
        float NoV = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float fresnel = pow(1.0 - NoV, 1.8);
        float wave = 0.55 + 0.45 * sin(vUv.y * 12.0 - uTime * uPulseSpeed);
        float radialCanals = 0.72 + 0.28 * pow(abs(sin(vUv.x * 25.1327)), 4.0);
        vec3 col = mix(uCoreColor, uRimColor, fresnel) * (0.65 + wave * 0.55) * radialCanals;
        float alpha = clamp(0.16 + fresnel * 0.70 + wave * 0.14, 0.0, 0.88);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Abyssal seafloor shader with animated underwater spotlight caustics
 */
export function createSeafloorMaterial(
  map: THREE.Texture,
  bumpMap: THREE.Texture
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.65,
    roughness: 0.92,
    metalness: 0.06,
    color: new THREE.Color('#273a54'),
  });

  mat.userData.uTime = { value: 0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = mat.userData.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWorldPosition;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         varying vec3 vWorldPosition;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float distCenter = length(vWorldPosition.xz);
         float spotlightArea = 1.0 - smoothstep(3.0, 26.0, distCenter);
         float c1 = sin(vWorldPosition.x * 0.95 + uTime * 1.1) * cos(vWorldPosition.z * 0.95 - uTime * 0.85);
         float c2 = sin((vWorldPosition.x + vWorldPosition.z) * 1.3 - uTime * 0.9);
         float caustic = pow(clamp((c1 + c2) * 0.5 + 0.5, 0.0, 1.0), 4.0);
         totalEmissiveRadiance += vec3(0.08, 0.36, 0.48) * caustic * spotlightArea * 0.42;`
      );
  };

  return mat;
}

/**
 * Custom WebGL Shader for Floating Real Documentary Photographs inside the 3D Ocean:
 * - Organic feathered rounded-rect mask melting into the water column (Seas Geosciences .glow-image style)
 * - Subtle liquid underwater UV current ripple & buoyancy vertex flex
 * - Luminous coral/cyan border aura on hover & shallow-water caustic shimmer
 */
export function createUnderwaterPhotoMaterial(
  texture: THREE.Texture,
  isAbyssal: boolean,
  glowHex = '#FF6B4A'
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: texture },
      uTime: { value: 0 },
      uHover: { value: 0 },
      uOpacity: { value: 1 },
      uShallowFactor: { value: isAbyssal ? 0.0 : 1.0 },
      uGlowColor: { value: new THREE.Color(glowHex) },
      uWaterTint: { value: new THREE.Color(isAbyssal ? '#05152b' : '#0a486b') },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uHover;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float sway = sin(uv.x * 4.2 + uTime * 1.35) * cos(uv.y * 3.4 - uTime * 1.05);
        pos.z += sway * (0.08 + uHover * 0.04);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      uniform float uTime;
      uniform float uHover;
      uniform float uOpacity;
      uniform float uShallowFactor;
      uniform vec3 uGlowColor;
      uniform vec3 uWaterTint;
      varying vec2 vUv;

      float sdRoundBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + vec2(r);
        return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
      }

      void main() {
        // Subtle organic underwater current ripple
        float rippleAmt = 0.0025 + uHover * 0.003;
        vec2 uv = vUv + vec2(
          sin(vUv.y * 9.0 + uTime * 1.4) * rippleAmt,
          cos(vUv.x * 7.5 - uTime * 1.1) * rippleAmt * 0.7
        );
        uv = clamp(uv, 0.002, 0.998);

        vec3 texCol = texture2D(uTex, uv).rgb;

        // Subtle shallow-water animated caustic light shimmer
        float c1 = sin(vUv.x * 11.0 + uTime * 1.5) * cos(vUv.y * 9.0 - uTime * 1.2);
        float caustic = pow(clamp(c1 * 0.5 + 0.5, 0.0, 1.0), 5.0);
        texCol += vec3(0.18, 0.55, 0.72) * caustic * 0.14 * uShallowFactor;

        // Soft feathered rounded mask so photo melts smoothly into the surrounding 3D water
        vec2 p = vUv - 0.5;
        float dist = sdRoundBox(p, vec2(0.455, 0.445), 0.085);
        float mask = 1.0 - smoothstep(-0.045, 0.045, dist);

        // Blend outer feather edges softly with ambient ocean color
        float edgeTint = smoothstep(-0.085, 0.02, dist);
        vec3 col = mix(texCol, uWaterTint, edgeTint * 0.55);

        // Luminous coral/cyan border halo (brightens on hover)
        float rimBand = exp(-pow((dist + 0.012) * 32.0, 2.0));
        col += uGlowColor * rimBand * (0.28 + uHover * 0.95);

        // Slight lift on hover
        col *= 1.0 + uHover * 0.12;

        float alpha = mask * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
