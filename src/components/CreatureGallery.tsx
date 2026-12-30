import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { retainResources } from '../engine/resources';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CREATURES } from '../data/oceanData';
import { createCreatureModel, ProceduralCreature } from '../engine/procedural/species';

interface ProjectedLabel {
  id: string;
  name: string;
  latinName: string;
  depthMeters: number;
  left: number;
  top: number;
}

export const CreatureGallery: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let rafId = 0;
    let disposed = false;

    try {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, width < 700 ? 1.4 : 2));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x061426);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      const envTarget = pmrem.fromScene(room, 0.04);
      room.dispose();
      pmrem.dispose();
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.72;

      let cols = width < 700 ? 2 : width < 1050 ? 4 : 6;
      let rows = Math.ceil(CREATURES.length / cols);
      const cellW = 3.1;
      const cellH = 2.55;

      const aspect = width / Math.max(1, height);
      const minW = cols * cellW + 1.0;
      const minH = rows * cellH + 1.35;
      const viewH = Math.max(minH, minW / aspect);
      const viewW = viewH * aspect;
      const camera = new THREE.OrthographicCamera(
        -viewW / 2,
        viewW / 2,
        viewH / 2,
        -viewH / 2,
        0.1,
        100
      );
      camera.position.set(0, 0, 12);
      camera.lookAt(0, 0, 0);

      // Clean documentary studio lighting
      scene.add(new THREE.HemisphereLight(0x88c8ff, 0x0c1e34, 1.05));
      const key = new THREE.DirectionalLight(0xfff5e8, 2.2);
      key.position.set(5, 8, 9);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x3ad4ff, 1.15);
      rim.position.set(-7, -3, -5);
      scene.add(rim);

      interface CellItem {
        id: string;
        name: string;
        latinName: string;
        depthMeters: number;
        holder: THREE.Group;
        model: ProceduralCreature;
        center: THREE.Vector3;
      }

      const cells: CellItem[] = [];

      CREATURES.forEach((c, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = (col - (cols - 1) / 2) * cellW;
        const cy = ((rows - 1) / 2 - row) * cellH + 0.14;

        const holder = new THREE.Group();
        holder.position.set(cx, cy, 0);

        const model = createCreatureModel(c.id);
        // Put specimen in crisp 3/4 side profile (tilt flat swimmers slightly toward camera)
        model.group.rotation.y = -0.38;
        model.group.rotation.x =
          c.id === 'manta-ray' || c.id === 'sea-turtle' ? 0.36 : 0.14;
        model.group.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(model.group);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const fitScale = 2.05 / maxDim;
        model.group.scale.multiplyScalar(fitScale);
        model.group.position.sub(center.multiplyScalar(fitScale));

        holder.add(model.group);
        scene.add(holder);

        cells.push({
          id: c.id,
          name: c.name,
          latinName: c.latinName,
          depthMeters: c.depthMeters,
          holder,
          model,
          center: new THREE.Vector3(cx, cy - 1.04, 0),
        });
      });

      const updateProjectedLabels = () => {
        const w = renderer.domElement.clientWidth;
        const h = renderer.domElement.clientHeight;
        const projected = cells.map((cell) => {
          const v = cell.center.clone().project(camera);
          return {
            id: cell.id,
            name: cell.name,
            latinName: cell.latinName,
            depthMeters: cell.depthMeters,
            left: (v.x * 0.5 + 0.5) * w,
            top: (-v.y * 0.5 + 0.5) * h,
          };
        });
        setLabels(projected);
      };

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (!w || !h) return;
        cols = w < 700 ? 2 : w < 1050 ? 4 : 6;
        rows = Math.ceil(cells.length / cols);
        cells.forEach((cell, idx) => {
          const cx = (idx % cols - (cols - 1) / 2) * cellW;
          const cy = ((rows - 1) / 2 - Math.floor(idx / cols)) * cellH + .14;
          cell.holder.position.set(cx, cy, 0);
          cell.center.set(cx, cy - 1.04, 0);
        });
        const asp = w / Math.max(1, h);
        const minW = cols * cellW + 1.0;
        const minH = rows * cellH + 1.35;
        const vh = Math.max(minH, minW / asp);
        const vw = vh * asp;
        camera.left = -vw / 2;
        camera.right = vw / 2;
        camera.top = vh / 2;
        camera.bottom = -vh / 2;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        updateProjectedLabels();
      };

      window.addEventListener('resize', onResize);
      updateProjectedLabels();

      const clock = new THREE.Clock();
      const animate = () => {
        if (disposed) return;
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const t = clock.elapsedTime;
        for (const cell of cells) {
          cell.model.update(t, dt);
        }
        renderer.render(scene, camera);
      };
      const release = retainResources(scene);
      animate();

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', onResize);
        release();
        envTarget.dispose();
        renderer.domElement.remove();
        renderer.dispose();
      };
    } catch (err) {
      console.error('[CreatureGallery] Galeri oluşturulamadı.', err);
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  }, []);

  return (
    <div className="audit-gallery"
      style={{
        position: 'relative',
        width: '100vw',
        height: 'var(--gallery-height, 100vh)',
        background: '#061426',
        overflow: 'hidden',
        color: '#e8f4fc',
        fontFamily: 'var(--font-body)',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 20,
          right: 20,
          zIndex: 20,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          pointerEvents: 'none',
        }}
      >
        <div>
          <span
            style={{
              fontSize: 12,
              letterSpacing: '0.18em',
              color: '#38d9f5',
              fontWeight: 700,
              textTransform: 'uppercase',
            }}
          >
            THREE.JS PROSEDÜREL MODEL GALERİSİ • 18 CANLI
          </span>
        </div>
        <a
          href="/"
          style={{
            pointerEvents: 'auto',
            color: '#9ee7ff',
            textDecoration: 'none',
            fontSize: 12,
            border: '1px solid rgba(56,217,245,0.35)',
            borderRadius: 999,
            padding: '6px 14px',
            background: 'rgba(6,20,38,0.75)',
          }}
        >
          ← Okyanus Keşfine Dön
        </a>
      </div>

      {errorMsg && (
        <div
          style={{
            position: 'absolute',
            top: 60,
            left: 20,
            zIndex: 30,
            background: '#4a121b',
            padding: 12,
            borderRadius: 8,
          }}
        >
          {errorMsg}
        </div>
      )}

      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {labels.map((lbl) => (
        <div
          key={lbl.id}
          style={{
            position: 'absolute',
            left: lbl.left,
            top: lbl.top,
            transform: 'translate(-50%, -50%)',
            textAlign: 'center',
            pointerEvents: 'none',
            width: 'var(--label-width, auto)',
            whiteSpace: 'normal',
            textShadow: '0 2px 6px rgba(0,0,0,0.9)',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: '#e6f5ff' }}>{lbl.name}</div>
          <div style={{ fontSize: 10, color: '#6fd8f2', fontStyle: 'italic' }}>
            {lbl.depthMeters.toLocaleString('tr-TR')} m
          </div>
        </div>
      ))}
    </div>
  );
};
