import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { loadDiveModel } from '../engine/diveModels';
import { retainResources } from '../engine/resources';
import { createCreatureModel } from '../engine/procedural/species';
import { createLandmarkModel } from '../engine/landmarks';
import { createSkyDomeMaterial } from '../engine/shaders';
import { createSoftGlowSprite } from '../engine/textures';

interface CreaturePreviewCanvasProps {
  onUnavailable: () => void;
  creatureId: string;
  modelKey?: string;
  isLandmark?: boolean;
  accentGlow?: boolean;
}

export const CreaturePreviewCanvas: React.FC<CreaturePreviewCanvasProps> = ({
  onUnavailable,
  creatureId,
  modelKey,
  isLandmark = false,
  accentGlow = false,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (error) {
      console.error('[CreaturePreview] WebGL başlatılamadı.', creatureId, error);
      onUnavailable();
      return;
    }
    const onContextLost = (event: Event) => {
      console.warn('[CreaturePreview] WebGL bağlamı kaybedildi.', creatureId, (event as WebGLContextEvent).statusMessage);
      onUnavailable();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // PMREM reflections so wet PBR materials glint cleanly
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const skyMat = createSkyDomeMaterial();
    const skySphere = new THREE.Mesh(new THREE.SphereGeometry(30, 16, 12), skyMat);
    envScene.add(skySphere);
    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.85;
    skySphere.geometry.dispose();
    skyMat.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      host.clientWidth / Math.max(1, host.clientHeight),
      0.1,
      120
    );

    const hemi = new THREE.HemisphereLight('#a8ecff', '#091f38', 1.45);
    const key = new THREE.DirectionalLight('#ffffff', 2.4);
    key.position.set(5, 7, 5);
    const rim = new THREE.DirectionalLight(accentGlow ? '#38e8ff' : '#ff6b4a', 1.75);
    rim.position.set(-5, -2, -4);
    scene.add(hemi, key, rim);

    // Subtle floating underwater particles
    const pGeo = new THREE.BufferGeometry();
    const pCount = 80;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 12;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 8;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        map: createSoftGlowSprite(),
        color: '#6ce8ff',
        size: 0.14,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    scene.add(particles);

    const landmarkInst = isLandmark ? createLandmarkModel(modelKey ?? creatureId) : null;
    let creatureInst = isLandmark ? null : createCreatureModel(creatureId);
    let modelGroup = landmarkInst ? landmarkInst.group : creatureInst!.group;
    scene.add(modelGroup);
    const release = retainResources(scene);

    let radius = 4.2;
    let yaw = 0.65;
    let pitch = 0.24;
    let dragging = false;
    let disposed = false;

    const box = new THREE.Box3().setFromObject(modelGroup);
    const center = box.getCenter(new THREE.Vector3());
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    modelGroup.position.sub(center);
    radius = Math.max(2.2, sphere.radius * 2.55);

    const pointers = new Map<number, THREE.Vector2>();
    const distance = () => {
      const [a,b] = pointers.values();
      return a && b ? Math.max(1, a.distanceTo(b)) : 1;
    };
    let maxRadius = Math.max(18, radius * 2);
    let releaseImportedModel: (() => void) | undefined;
    void landmarkInst?.upgrade?.(() => !disposed).then(releaseModel => {
      if (disposed) releaseModel?.();
      else releaseImportedModel = releaseModel;
    }).catch(error => console.warn('Titanic modeli yüklenemedi', error));
    if (!isLandmark && creatureId === 'viperfish') {
      void loadDiveModel(creatureId)?.then(({ model, dispose }) => {
        if (disposed) {
          dispose();
          return;
        }
        const importedBounds = new THREE.Box3().setFromObject(model.group);
        const importedCenter = importedBounds.getCenter(new THREE.Vector3());
        const importedSphere = importedBounds.getBoundingSphere(new THREE.Sphere());
        if (!dragging) radius = Math.max(2.2, importedSphere.radius * 2.55);
        maxRadius = Math.max(18, radius * 2);
        scene.remove(modelGroup);
        creatureInst = model;
        modelGroup = model.group;
        modelGroup.position.sub(importedCenter);
        scene.add(modelGroup);
        releaseImportedModel = dispose;
      }).catch(() => {
        // The native preview remains usable when the GLB cannot be loaded.
      });
    }
    const onPointerDown = (e: PointerEvent) => {
      dom.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, new THREE.Vector2(e.clientX,e.clientY));
      dragging = true;
    };
    const onPointerMove = (e: PointerEvent) => {
      const point = pointers.get(e.pointerId);
      if (!point) return;
      const before = distance();
      const dx = e.clientX - point.x;
      const dy = e.clientY - point.y;
      point.set(e.clientX,e.clientY);
      if (pointers.size >= 2) {
        radius = THREE.MathUtils.clamp(radius * before / distance(), 1.6, maxRadius);
      } else {
        yaw -= dx * .01;
        pitch = THREE.MathUtils.clamp(pitch + dy*.01, -1.1, 1.1);
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      dragging = pointers.size > 0;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius = Math.max(1.6, Math.min(maxRadius, radius + e.deltaY * 0.004));
    };

    const dom = renderer.domElement;
    dom.style.touchAction = 'none';
    const observer = new ResizeObserver(() => {
      const {clientWidth:w, clientHeight:h} = host;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    observer.observe(host);
    dom.addEventListener('lostpointercapture', onPointerUp);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const clock = new THREE.Clock();
    let raf = 0;
    const renderLoop = () => {
      if (disposed) return;
      raf = requestAnimationFrame(renderLoop);
      const dt = clock.getDelta();
      const t = clock.elapsedTime;
      if (!dragging) {
        yaw += dt * 0.32;
      }
      particles.rotation.y = t * 0.05;
      if (landmarkInst) {
        landmarkInst.animate(t, dt);
      } else if (creatureInst) {
        creatureInst.update(t, dt);
      }
      camera.position.set(
        Math.cos(pitch) * Math.sin(yaw) * radius,
        Math.sin(pitch) * radius,
        Math.cos(pitch) * Math.cos(yaw) * radius
      );
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };
    renderLoop();

    return () => {
      disposed = true;
      observer.disconnect();
      dom.removeEventListener('lostpointercapture', onPointerUp);
      cancelAnimationFrame(raf);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('webglcontextlost', onContextLost);
      releaseImportedModel?.();
      release();
      envRT.dispose();
      renderer.dispose();
      if (dom.parentElement === host) host.removeChild(dom);
    };
  }, [creatureId, modelKey, isLandmark, accentGlow, onUnavailable]);

  return (
    <div
      ref={hostRef}
      style={{
        width: '100%',
        height: '100%',
        minHeight: 350,
        cursor: 'grab',
        position: 'relative',
      }}
    />
  );
};
