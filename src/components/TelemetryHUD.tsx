import React from 'react';
import { ArrowUp, Award, Eye, EyeOff, Volume2, VolumeX } from 'lucide-react';
import { TelemetrySnapshot } from '../data/oceanData';
import { HoveredItemState } from '../engine/OceanEngine';

interface TelemetryHUDProps {
  telemetry: TelemetrySnapshot;
  hoveredItem: HoveredItemState | null;
  soundEnabled: boolean;
  hideCards: boolean;
  onToggleCards: () => void;
  visitedZonesCount: number;
  discoveredCount: number;
  onOpenReport: () => void;
  onToggleSound: () => void;
  onReturnToSurface: () => void;
}

export const TelemetryHUD: React.FC<TelemetryHUDProps> = ({
  telemetry,
  hoveredItem,
  soundEnabled,
  hideCards,
  onToggleCards,
  visitedZonesCount,
  discoveredCount,
  onOpenReport,
  onToggleSound,
  onReturnToSurface,
}) => {
  const { depthMeters, pressureAtm, tempC, lightPct, zone } = telemetry;

  const depthDisplay =
    Math.round(depthMeters) === 0 ? '0 m' : depthMeters < 0
      ? `YÜZEY (+${Math.abs(Math.round(depthMeters))} m)`
      : `-${Math.round(depthMeters).toLocaleString('tr-TR')} m`;

  const subtitle = hoveredItem
    ? hoveredItem.item.kind === 'landmark'
      ? hoveredItem.item.subtitle
      : hoveredItem.item.latinName
    : '';

  return (
    <>
      {hoveredItem && (
        <div
          style={{
            position: 'fixed',
            left: hoveredItem.screenX,
            top: hoveredItem.screenY,
            zIndex: 55,
            pointerEvents: 'none',
            transform: 'translate(-50%, -50%)',
          }}
        >
          <div
            className="reticle-pulse"
            style={{
              width: 46,
              height: 46,
              borderRadius: '50%',
              border: '1.5px solid #FF6B4A',
              boxShadow: '0 0 18px rgba(255, 107, 74, 0.55)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FF6B4A',
              fontSize: 16,
            }}
          >
            {hoveredItem.item.kind === 'landmark' ? '⚓' : '✦'}
          </div>
          <div
            className="glass-panel"
            style={{
              position: 'absolute',
              left: 34,
              top: -12,
              minWidth: 215,
              padding: '8px 12px',
              borderRadius: 12,
              whiteSpace: 'nowrap',
            }}
          >
            <div className="font-mono-tech" style={{ fontSize: 9.5, color: '#FF6B4A', letterSpacing: '0.12em' }}>
              {hoveredItem.item.depthMeters.toLocaleString('tr-TR')} M • İNCELEMEK İÇİN TIKLA
            </div>
            <div className="font-display" style={{ fontSize: 13.5, fontWeight: 500, color: '#F4F8FF', marginTop: 2 }}>
              {hoveredItem.item.name}
            </div>
            <div style={{ fontSize: 11, fontStyle: 'italic', color: '#9AB0CC' }}>{subtitle}</div>
          </div>
        </div>
      )}

      <div
        className="telemetry-bar-wrap"
        style={{
          position: 'fixed',
          left: 72,
          right: 72,
          bottom: 16,
          zIndex: 45,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 14,
          pointerEvents: 'none',
        }}
      >
        <div
          data-ui-interactive="true"
          className="glass-panel"
          style={{
            pointerEvents: 'auto',
            borderRadius: 16,
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div className="font-mono-tech" style={{ fontSize: 9, color: '#9AB0CC', letterSpacing: '0.14em' }}>
              DERİNLİK
            </div>
            <div className="font-mono-tech" style={{ fontSize: 14, color: '#FF6B4A', fontWeight: 500 }}>
              {depthDisplay}
            </div>
          </div>

          <div style={{ width: 1, height: 24, background: 'rgba(154,176,204,0.18)' }} />

          <div>
            <div className="font-mono-tech" style={{ fontSize: 9, color: '#9AB0CC', letterSpacing: '0.14em' }}>
              BASINÇ
            </div>
            <div className="font-mono-tech" style={{ fontSize: 13.5, color: '#F4F8FF' }}>
              {pressureAtm.toLocaleString('tr-TR')} ATM
            </div>
          </div>

          <div>
            <div className="font-mono-tech" style={{ fontSize: 9, color: '#9AB0CC', letterSpacing: '0.14em' }}>
              SICAKLIK
            </div>
            <div className="font-mono-tech" style={{ fontSize: 13.5, color: '#F4F8FF' }}>
              {tempC} °C
            </div>
          </div>

          <div>
            <div className="font-mono-tech" style={{ fontSize: 9, color: '#9AB0CC', letterSpacing: '0.14em' }}>
              IŞIK
            </div>
            <div className="font-mono-tech" style={{ fontSize: 13.5, color: lightPct > 0 ? '#38E8FF' : '#9AB0CC' }}>
              %{lightPct}
            </div>
          </div>

          <div
            style={{
              padding: '4px 10px',
              borderRadius: 999,
              border: `1px solid ${zone.accentColor}55`,
              background: `${zone.accentColor}16`,
              fontFamily: 'var(--font-mono)',
              fontSize: 10,
              letterSpacing: '0.1em',
              color: '#F4F8FF',
            }}
          >
            [{zone.indexLabel}] {zone.name.toUpperCase()}
          </div>
        </div>

        <div
          data-ui-interactive="true"
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <button
            type="button"
            onClick={onOpenReport}
            className="coral-pill-btn"
            style={{
              padding: '10px 14px',
              borderColor: visitedZonesCount >= 5 ? '#38E8FF' : 'rgba(255,107,74,0.72)',
              background: visitedZonesCount >= 5 ? 'rgba(56,232,255,0.16)' : 'rgba(5,13,28,0.82)',
            }}
            title="Dalış Keşif Raporunu Aç"
          >
            <Award size={13} color={visitedZonesCount >= 5 ? '#38E8FF' : '#FF6B4A'} />
            <span>
              RAPOR {visitedZonesCount}/5 • {discoveredCount}
            </span>
          </button>

          {depthMeters > 120 && (
            <button
              type="button"
              onClick={onReturnToSurface}
              className="coral-pill-btn"
              style={{ padding: '10px 14px' }}
              title="Yüzeye Çık"
            >
              <ArrowUp size={13} />
              <span>YÜZEY</span>
            </button>
          )}

          <button
            type="button"
            className="glass-panel view-toggle"
            title={hideCards ? 'Bilgi kartlarını göster' : 'Bilgi kartlarını gizle'}
            aria-label={hideCards ? 'Bilgi kartlarını göster' : 'Bilgi kartlarını gizle'}
            aria-pressed={hideCards}
            onClick={onToggleCards}
          >
            {hideCards ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Sesi Kapat' : 'Okyanus Sesini Aç'}
            title={soundEnabled ? 'Sesi Kapat' : 'Sualtı Ses Efektlerini Aç'}
            className="glass-panel"
            style={{
              width: 50,
              height: 50,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: soundEnabled ? '#38E8FF' : '#FF6B4A',
              borderColor: soundEnabled ? 'rgba(56,232,255,0.6)' : 'rgba(255,107,74,0.45)',
            }}
          >
            {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        </div>
      </div>
    </>
  );
};
