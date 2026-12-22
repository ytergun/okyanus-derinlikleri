import { useCallback, useEffect, useRef, useState } from 'react';
import {
  depthToScroll,
  getTelemetryAtDepth,
  InspectableItem,
  OceanZone,
  TelemetrySnapshot,
  TOTAL_SCROLL_HEIGHT,
} from './data/oceanData';
import { HoveredItemState, OceanEngine } from './engine/OceanEngine';
import { OceanSoundEngine } from './engine/SoundEngine';
import { Preloader } from './components/Preloader';
import { Navbar } from './components/Navbar';
import { DepthRulers } from './components/DepthRulers';
import { WaterlineOverlay } from './components/WaterlineOverlay';
import { TelemetryHUD } from './components/TelemetryHUD';
import { StorySections } from './components/StorySections';
import { CreatureModal } from './components/CreatureModal';
import { CatalogModal } from './components/CatalogModal';
import { ExpeditionReportModal } from './components/ExpeditionReportModal';

const STORAGE_KEY = 'abisal-kesif-progress-v1';

interface StoredProgress {
  visitedZones: string[];
  discoveredIds: string[];
  maxDepthReached: number;
}

function loadStoredProgress(): StoredProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { visitedZones: [], discoveredIds: [], maxDepthReached: 0 };
    const parsed = JSON.parse(raw) as Partial<StoredProgress>;
    return {
      visitedZones: Array.isArray(parsed.visitedZones) ? parsed.visitedZones : [],
      discoveredIds: Array.isArray(parsed.discoveredIds) ? parsed.discoveredIds : [],
      maxDepthReached: typeof parsed.maxDepthReached === 'number' ? parsed.maxDepthReached : 0,
    };
  } catch {
    return { visitedZones: [], discoveredIds: [], maxDepthReached: 0 };
  }
}

export function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OceanEngine | null>(null);
  const soundRef = useRef<OceanSoundEngine | null>(null);

  const [engineReady, setEngineReady] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrollVelocity, setScrollVelocity] = useState(0);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(() => getTelemetryAtDepth(-40));
  const [hoveredItem, setHoveredItem] = useState<HoveredItemState | null>(null);
  const [selectedItem, setSelectedItem] = useState<InspectableItem | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [progress, setProgress] = useState<StoredProgress>(() => loadStoredProgress());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }, [progress]);

  const recordDiscovery = useCallback((item: InspectableItem) => {
    setSelectedItem(item);
    setProgress((prev) => {
      const hasItem = prev.discoveredIds.includes(item.id);
      const hasZone = prev.visitedZones.includes(item.zoneId);
      if (hasItem && hasZone) return prev;
      return {
        ...prev,
        discoveredIds: hasItem ? prev.discoveredIds : [...prev.discoveredIds, item.id],
        visitedZones: hasZone ? prev.visitedZones : [...prev.visitedZones, item.zoneId],
      };
    });
  }, []);

  const handleResetProgress = useCallback(() => {
    setProgress({ visitedZones: [], discoveredIds: [], maxDepthReached: 0 });
  }, []);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const sound = new OceanSoundEngine();
    soundRef.current = sound;

    let engine: OceanEngine | null = null;
    try {
      engine = new OceanEngine(host, {
        onReady: () => setEngineReady(true),
        onTelemetry: (snap, prog, vel) => {
          setTelemetry(snap);
          setScrollProgress(prog);
          setScrollVelocity(vel);
          sound.update(snap.depthMeters, vel);
          if (snap.depthMeters > 2) {
            setProgress((prev) => {
              const nextMax = Math.max(prev.maxDepthReached, Math.round(snap.depthMeters));
              const zoneId = snap.zone.id;
              const shouldAddZone = zoneId !== 'surface' && !prev.visitedZones.includes(zoneId);
              if (nextMax === prev.maxDepthReached && !shouldAddZone) return prev;
              return {
                ...prev,
                maxDepthReached: nextMax,
                visitedZones: shouldAddZone ? [...prev.visitedZones, zoneId] : prev.visitedZones,
              };
            });
          }
        },
        onHoverItem: (hovered) => setHoveredItem(hovered),
        onSelectItem: (item) => recordDiscovery(item),
      });
      engineRef.current = engine;
    } catch {
      setWebglError(
        '3B WebGL grafik motoru bu tarayıcıda başlatılamadı. Katalog ve Belgesel modunda tüm canlıları ve tarihi batıkları incelemeye devam edebilirsiniz.'
      );
      setEngineReady(true);
    }

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglError(
        'WebGL grafik bağlamı geçici olarak kesildi. Sayfayı yenileyebilir veya Katalog modunda keşfe devam edebilirsiniz.'
      );
    };
    const canvasEl = host.querySelector('canvas');
    canvasEl?.addEventListener('webglcontextlost', onContextLost);

    const handleScroll = () => {
      const maxScroll = Math.max(1, TOTAL_SCROLL_HEIGHT - window.innerHeight);
      const t = window.scrollY / maxScroll;
      engine?.setScrollProgress(t);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      canvasEl?.removeEventListener('webglcontextlost', onContextLost);
      engine?.dispose();
      sound.dispose();
    };
  }, [recordDiscovery]);

  const scrollToNormalized = useCallback((t: number) => {
    const maxScroll = Math.max(1, TOTAL_SCROLL_HEIGHT - window.innerHeight);
    window.scrollTo({
      top: Math.max(0, Math.min(1, t)) * maxScroll,
      behavior: 'smooth',
    });
  }, []);

  const handleDiveToZone = useCallback(
    (zone: OceanZone) => {
      scrollToNormalized(zone.scrollAnchor);
    },
    [scrollToNormalized]
  );

  const handleJumpToDepth = useCallback(
    (depthMeters: number) => {
      scrollToNormalized(depthToScroll(depthMeters));
    },
    [scrollToNormalized]
  );

  const handleDiveToItem = useCallback(
    (item: InspectableItem) => {
      setSelectedItem(null);
      setCatalogOpen(false);
      scrollToNormalized(depthToScroll(item.depthMeters));
    },
    [scrollToNormalized]
  );

  const handleToggleSound = useCallback(() => {
    if (!soundRef.current) return;
    const active = soundRef.current.toggle();
    setSoundEnabled(active);
  }, []);

  return (
    <div style={{ position: 'relative', minHeight: '100vh' }}>
      {/* Full-bleed fixed Three.js WebGL Ocean Canvas */}
      <div
        ref={canvasHostRef}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 1,
        }}
      />

      <Preloader engineReady={engineReady} />

      <WaterlineOverlay
        depthMeters={telemetry.depthMeters}
        scrollVelocity={scrollVelocity}
      />

      <Navbar
        currentZone={telemetry.zone}
        onDiveToZone={handleDiveToZone}
        onJumpToDepth={handleJumpToDepth}
        onOpenCatalog={() => setCatalogOpen(true)}
        onReturnToSurface={() => scrollToNormalized(0)}
      />

      <DepthRulers
        scrollProgress={scrollProgress}
        depthMeters={telemetry.depthMeters}
        onJumpToDepth={handleJumpToDepth}
      />

      {webglError && (
        <div
          role="alert"
          data-ui-interactive="true"
          className="glass-panel"
          style={{
            position: 'fixed',
            top: 84,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 95,
            width: 'min(640px, calc(100vw - 28px))',
            borderRadius: 16,
            padding: '14px 18px',
            borderColor: 'rgba(255, 107, 74, 0.65)',
            background: 'rgba(22, 10, 16, 0.94)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <span style={{ fontSize: 13, color: '#FFD7CC', flex: '1 1 280px' }}>{webglError}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="coral-pill-btn"
              onClick={() => {
                setWebglError(null);
                setCatalogOpen(true);
              }}
            >
              <span>KATALOGDA DEVAM ET</span>
            </button>
            <button
              type="button"
              className="coral-pill-btn"
              onClick={() => window.location.reload()}
            >
              <span>YENİLE</span>
            </button>
          </div>
        </div>
      )}

      <StorySections
        scrollProgress={scrollProgress}
        onStartDive={() => scrollToNormalized(0.18)}
        onSelectItem={(item) => recordDiscovery(item)}
        onDiveToItem={handleDiveToItem}
        onOpenReport={() => setReportOpen(true)}
        onReturnToSurface={() => scrollToNormalized(0)}
      />

      <TelemetryHUD
        telemetry={telemetry}
        hoveredItem={hoveredItem}
        soundEnabled={soundEnabled}
        visitedZonesCount={progress.visitedZones.length}
        discoveredCount={progress.discoveredIds.length}
        onOpenReport={() => setReportOpen(true)}
        onToggleSound={handleToggleSound}
        onReturnToSurface={() => scrollToNormalized(0)}
      />

      <CreatureModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onDiveToItem={handleDiveToItem}
      />

      <CatalogModal
        open={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        discoveredIds={progress.discoveredIds}
        onInspectItem={(item) => {
          setCatalogOpen(false);
          recordDiscovery(item);
        }}
        onDiveToItem={handleDiveToItem}
      />

      <ExpeditionReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        visitedZones={progress.visitedZones}
        discoveredIds={progress.discoveredIds}
        maxDepthReached={progress.maxDepthReached}
        onDiveToZone={handleDiveToZone}
        onInspectItem={(item) => recordDiscovery(item)}
        onResetProgress={handleResetProgress}
      />
    </div>
  );
}

export default App;
