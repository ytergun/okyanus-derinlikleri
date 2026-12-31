import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  depthToScroll,
  scrollToDepth,
  getTelemetryAtDepth,
  InspectableItem,
  OceanZone,
  TelemetrySnapshot,
  TOTAL_SCROLL_HEIGHT,
} from './data/oceanData';
import { loadStoredProgress, STORAGE_KEY, type StoredProgress } from './data/progress';
import { HoveredItemState, OceanEngine } from './engine/OceanEngine';
import { OceanSoundEngine } from './engine/SoundEngine';
import { Preloader } from './components/Preloader';
import { Navbar } from './components/Navbar';
import { DepthRulers } from './components/DepthRulers';
import { WaterlineOverlay } from './components/WaterlineOverlay';
import { TelemetryHUD } from './components/TelemetryHUD';
import { StorySections } from './components/StorySections';
const CreatureModal = lazy(() => import('./components/CreatureModal').then(m => ({ default: m.CreatureModal })));
const CatalogModal = lazy(() => import('./components/CatalogModal').then(m => ({ default: m.CatalogModal })));
const ExpeditionReportModal = lazy(() => import('./components/ExpeditionReportModal').then(m => ({ default: m.ExpeditionReportModal })));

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
  // Mount on first use, then preserve the catalog search and filters.
  const [catalogOpen, setCatalogOpen] = useState<boolean>();
  const [reportOpen, setReportOpen] = useState(false);
  const [hideCards, setHideCards] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [webglAvailable, setWebglAvailable] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [progress, setProgress] = useState<StoredProgress>(() => loadStoredProgress());

  const pendingSave = useRef<StoredProgress | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const flushProgress = useCallback(() => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = undefined;
    if (!pendingSave.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pendingSave.current));
      pendingSave.current = null;
    } catch {
      // Storage may be unavailable in private mode.
    }
  }, []);

  useEffect(() => {
    pendingSave.current = progress;
    saveTimer.current ??= window.setTimeout(flushProgress, 750);
  }, [progress, flushProgress]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) flushProgress();
    };
    window.addEventListener('pagehide', flushProgress);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushProgress);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      flushProgress();
    };
  }, [flushProgress]);

  const recordDiscovery = useCallback((item: InspectableItem) => {
    setSelectedItem(item);
    setProgress((prev) => {
      if (prev.discoveredIds.includes(item.id)) return prev;
      return {
        ...prev,
        discoveredIds: [...prev.discoveredIds, item.id],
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

    const updateTelemetry = (snap: TelemetrySnapshot, prog: number, vel: number) => {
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
    };

    let engine: OceanEngine | null = null;
    let contextLost = false;
    try {
      engine = new OceanEngine(host, {
        onReady: () => setEngineReady(true),
        onTelemetry: (snap, prog, vel) => {
          if (!contextLost) updateTelemetry(snap, prog, vel);
        },
        onHoverItem: (hovered) => setHoveredItem(hovered),
        onSelectItem: (item) => recordDiscovery(item),
      });
      engineRef.current = engine;
      setWebglAvailable(true);
    } catch (error) {
      console.error('[OceanEngine] WebGL başlatılamadı.', error);
      setWebglError(
        '3B WebGL grafik motoru bu tarayıcıda başlatılamadı. Katalog ve Belgesel modunda tüm canlıları ve tarihi batıkları incelemeye devam edebilirsiniz.'
      );
      setEngineReady(true);
    }

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
      console.warn('[OceanEngine] WebGL bağlamı kaybedildi.', (ev as WebGLContextEvent).statusMessage);
      setWebglAvailable(false);
      setWebglError(
        'WebGL grafik bağlamı geçici olarak kesildi. Sayfayı yenileyebilir veya Katalog modunda keşfe devam edebilirsiniz.'
      );
    };
    const onContextRestored = () => {
      if (!engine) return;
      contextLost = false;
      setWebglAvailable(true);
      setWebglError(null);
      handleScroll();
    };
    const canvasEl = host.querySelector('canvas');
    canvasEl?.addEventListener('webglcontextrestored', onContextRestored);
    canvasEl?.addEventListener('webglcontextlost', onContextLost);

    const handleScroll = () => {
      const maxScroll = Math.max(1, TOTAL_SCROLL_HEIGHT - window.innerHeight);
      const t = window.scrollY / maxScroll;
      if (engine && !contextLost) {
        engine.setScrollProgress(t);
      } else {
        updateTelemetry(getTelemetryAtDepth(scrollToDepth(t)), t, 0);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      canvasEl?.removeEventListener('webglcontextlost', onContextLost);
      canvasEl?.removeEventListener('webglcontextrestored', onContextRestored);
      engine?.dispose();
      sound.dispose();
    };
  }, [recordDiscovery]);

  useEffect(() => {
    engineRef.current?.setPaused(!!selectedItem || !!catalogOpen || reportOpen);
  }, [selectedItem, catalogOpen, reportOpen]);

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
    if (active) soundRef.current.update(telemetry.depthMeters, 0);
    setSoundEnabled(active);
  }, [telemetry.depthMeters]);

  return (
    <div className={hideCards ? 'clear-view' : undefined} style={{ position: 'relative', minHeight: '100vh' }}>
      {/* Full-bleed fixed Three.js WebGL Ocean Canvas */}
      <div
        ref={canvasHostRef}
        style={{
          touchAction: 'pan-y pinch-zoom',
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

      {engineReady && webglAvailable && telemetry.depthMeters < 0 && (
        <aside className="ship-helm" data-ui-interactive="true" aria-label="Gemi kumandası">
          <span>WASD ile sür</span>
          <div className="ship-helm-buttons">
            {([
              ['KeyA', '←', 'İskeleye dön'],
              ['KeyW', '↑', 'İleri'],
              ['KeyS', '↓', 'Geri'],
              ['KeyD', '→', 'Sancağa dön'],
            ] as const).map(([key, arrow, label]) => (
              <button
                key={key}
                type="button"
                aria-label={label}
                onPointerDown={event => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  engineRef.current?.helm(key, true);
                }}
                onPointerUp={() => engineRef.current?.helm(key, false)}
                onPointerCancel={() => engineRef.current?.helm(key, false)}
                onLostPointerCapture={() => engineRef.current?.helm(key, false)}
                onKeyDown={event => {
                  if (event.key === ' ' || event.key === 'Enter') engineRef.current?.helm(key, true);
                }}
                onKeyUp={() => engineRef.current?.helm(key, false)}
                onBlur={() => engineRef.current?.helm(key, false)}
              >{arrow}</button>
            ))}
          </div>
        </aside>
      )}

      <StorySections
        scrollProgress={scrollProgress}
        onStartDive={() => scrollToNormalized(0.21)}
        onSelectItem={(item) => recordDiscovery(item)}
        onDiveToItem={handleDiveToItem}
        onOpenReport={() => setReportOpen(true)}
        onReturnToSurface={() => scrollToNormalized(0)}
      />

      <TelemetryHUD
        telemetry={telemetry}
        hoveredItem={hoveredItem}
        soundEnabled={soundEnabled}
        hideCards={hideCards}
        onToggleCards={() => setHideCards(value => !value)}
        visitedZonesCount={progress.visitedZones.length}
        discoveredCount={progress.discoveredIds.length}
        onOpenReport={() => setReportOpen(true)}
        onToggleSound={handleToggleSound}
        onReturnToSurface={() => scrollToNormalized(0)}
      />

      {selectedItem && (
        <Suspense fallback={null}>
          <CreatureModal
            key={selectedItem.id}
            webglAvailable={webglAvailable}
            item={selectedItem}
            onClose={() => setSelectedItem(null)}
            onDiveToItem={handleDiveToItem}
          />
        </Suspense>
      )}

      {catalogOpen !== undefined && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {reportOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}
    </div>
  );
}

export default App;
