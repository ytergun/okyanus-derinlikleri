import React, { useState } from 'react';
import { AlertCircle, Anchor, ArrowRight, ArrowUp, Compass, Menu, Navigation, X } from 'lucide-react';
import { MAX_OCEAN_DEPTH, OCEAN_ZONES, OceanZone } from '../data/oceanData';

interface NavbarProps {
  currentZone: OceanZone;
  onDiveToZone: (zone: OceanZone) => void;
  onJumpToDepth: (depthMeters: number) => void;
  onOpenCatalog: () => void;
  onReturnToSurface: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentZone,
  onDiveToZone,
  onJumpToDepth,
  onOpenCatalog,
  onReturnToSurface,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [depthInput, setDepthInput] = useState('');
  const [depthError, setDepthError] = useState<{
    message: string;
    recoveryLabel?: string;
    recoveryDepth?: number;
  } | null>(null);

  const handleCustomDepthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = depthInput.trim();
    const grouped = /^-?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(input);
    const cleaned = (grouped ? input.replace(/\./g, '') : input).replace(',', '.');
    if (!/^-?\d+(?:\.\d+)?$/.test(cleaned) || !Number.isFinite(Number(cleaned))) {
      setDepthError({
        message: 'Geçersiz değer: Lütfen 0 ile 10.935 arasında sayısal bir metre değeri girin.',
      });
      return;
    }
    const val = Number(cleaned);
    if (val < 0) {
      setDepthError({
        message: 'Okyanus derinliği 0 metreden küçük olamaz. Yüzeye çıkmak için 0 m seçebilirsiniz.',
        recoveryLabel: 'Yüzeye Dön (0 m)',
        recoveryDepth: 0,
      });
      return;
    }
    if (val > MAX_OCEAN_DEPTH) {
      setDepthError({
        message: `Bilinen en derin okyanus noktası ${MAX_OCEAN_DEPTH.toLocaleString('tr-TR')} m (Challenger Deep).`,
        recoveryLabel: '10.935 m’ye Dal',
        recoveryDepth: MAX_OCEAN_DEPTH,
      });
      return;
    }
    setDepthError(null);
    setDepthInput('');
    onJumpToDepth(val);
    setMenuOpen(false);
  };

  return (
    <header
      data-ui-interactive="true"
      className="navbar-header"
      style={{
        position: 'fixed',
        top: 16,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 60,
        width: 'min(860px, calc(100vw - 84px))',
      }}
    >
      <div
        className="glass-panel"
        style={{
          height: 54,
          borderRadius: menuOpen ? '22px 22px 0 0' : 999,
          padding: '0 10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          transition: 'border-radius 0.2s ease',
        }}
      >
        <button
          type="button"
          className="coral-pill-btn"
          onClick={() => setMenuOpen((o) => !o)}
          style={{ padding: '7px 14px' }}
        >
          {menuOpen ? <X size={13} /> : <Menu size={13} />}
          <span>MENÜ</span>
        </button>

        <button
          type="button"
          onClick={onReturnToSurface}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: 'transparent',
            border: 'none',
            color: '#F4F8FF',
            cursor: 'pointer',
            padding: '4px 8px',
          }}
        >
          <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
            <circle cx="16" cy="16" r="14" stroke="#F4F8FF" strokeWidth="1.4" strokeOpacity="0.85" />
            <path
              d="M6 17C9 13 12 13 16 17C20 21 23 21 26 17"
              stroke="#FF6B4A"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M8 12.5C11 9.5 14 9.5 16 12.5C18 15.5 21 15.5 24 12.5"
              stroke="#38E8FF"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <div style={{ textAlign: 'left', lineHeight: 1.05 }}>
            <div className="font-display" style={{ fontSize: 13.5, letterSpacing: '0.16em', fontWeight: 500 }}>
              <span style={{ color: '#FF6B4A' }}>ABİSAL</span> KEŞİF
            </div>
            <div
              className="font-mono-tech navbar-subtitle"
              style={{ fontSize: 8.5, letterSpacing: '0.18em', color: '#9AB0CC' }}
            >
              OKYANUS BİLİMLERİ
            </div>
          </div>
        </button>

        <button
          type="button"
          className="coral-pill-btn"
          onClick={() => {
            setMenuOpen(false);
            onOpenCatalog();
          }}
          style={{ padding: '7px 14px' }}
        >
          <span>CANLILAR</span>
          <ArrowRight size={13} />
        </button>
      </div>

      {menuOpen && (
        <div
          className="glass-panel"
          style={{
            maxHeight: 'calc(100dvh - 84px)',
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            borderTop: 'none',
            borderRadius: '0 0 22px 22px',
            padding: '18px 22px 22px',
            background: 'rgba(4, 11, 24, 0.92)',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
              gap: 10,
            }}
          >
            {OCEAN_ZONES.filter((z) => z.id !== 'surface').map((zone) => {
              const active = currentZone.id === zone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => {
                    onDiveToZone(zone);
                    setMenuOpen(false);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '11px 14px',
                    borderRadius: 12,
                    border: active
                      ? '1px solid rgba(255, 107, 74, 0.7)'
                      : '1px solid rgba(154, 176, 204, 0.14)',
                    background: active ? 'rgba(255, 107, 74, 0.12)' : 'rgba(255, 255, 255, 0.025)',
                    color: '#F4F8FF',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <div>
                    <div className="font-mono-tech" style={{ fontSize: 10, color: '#FF6B4A', letterSpacing: '0.12em' }}>
                      [{zone.indexLabel}] {zone.depthRangeLabel}
                    </div>
                    <div className="font-display" style={{ fontSize: 14, fontWeight: 500, marginTop: 2 }}>
                      {zone.name}
                    </div>
                  </div>
                  <Compass size={15} color={active ? '#FF6B4A' : '#9AB0CC'} />
                </button>
              );
            })}
          </div>

          {/* Historic Shipwrecks Quick-Dive Shortcuts */}
          <div
            style={{
              marginTop: 12,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <button
              type="button"
              onClick={() => {
                onJumpToDepth(3800);
                setMenuOpen(false);
              }}
              className="coral-pill-btn"
              style={{ padding: '7px 14px', borderColor: 'rgba(255, 178, 122, 0.7)' }}
            >
              <Anchor size={13} color="#FFB27A" />
              <span>RMS TİTANİC BATIĞI (3.800 M)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onJumpToDepth(6895);
                setMenuOpen(false);
              }}
              className="coral-pill-btn"
              style={{ padding: '7px 14px' }}
            >
              <Anchor size={13} />
              <span>USS SAMUEL B. ROBERTS (6.895 M)</span>
            </button>
          </div>

          {/* Interactive custom depth jump with validation & error recovery */}
          <form
            onSubmit={handleCustomDepthSubmit}
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid rgba(154, 176, 204, 0.14)',
            }}
          >
            <div
              className="font-mono-tech"
              style={{
                fontSize: 9.5,
                letterSpacing: '0.14em',
                color: '#9AB0CC',
                marginBottom: 8,
              }}
            >
              ÖZEL DERİNLİĞE DAL (0 – 10.935 METRE)
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                inputMode="numeric"
                value={depthInput}
                onChange={(e) => {
                  setDepthInput(e.target.value);
                  if (depthError) setDepthError(null);
                }}
                placeholder="Örn: 140, 3800 veya 10935"
                aria-label="Hedef derinlik (metre)"
                aria-invalid={Boolean(depthError)}
                aria-describedby={depthError ? "custom-depth-error" : undefined}
                style={{
                  flex: '1 1 180px',
                  padding: '8px 12px',
                  borderRadius: 999,
                  border: `1px solid ${depthError ? '#FF6B4A' : 'rgba(154,176,204,0.32)'}`,
                  background: 'rgba(2, 8, 18, 0.8)',
                  color: '#F4F8FF',
                  fontSize: 12,
                  fontFamily: 'var(--font-mono)',
                  outline: 'none',
                }}
              />
              <button type="submit" className="coral-pill-btn" style={{ padding: '8px 14px' }}>
                <Navigation size={12} />
                <span>DERİNLİĞE GİT</span>
              </button>
            </div>

            {depthError && (
              <div
                role="alert"
                style={{
                  marginTop: 10,
                  padding: '9px 12px',
                  borderRadius: 12,
                  border: '1px solid rgba(255, 107, 74, 0.55)',
                  background: 'rgba(255, 107, 74, 0.12)',
                  color: '#FFD7CC',
                  fontSize: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <AlertCircle size={15} color="#FF6B4A" />
                  <span id="custom-depth-error">{depthError.message}</span>
                </span>
                {depthError.recoveryLabel && depthError.recoveryDepth !== undefined && (
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToDepth(depthError.recoveryDepth!);
                      setDepthError(null);
                      setDepthInput('');
                      setMenuOpen(false);
                    }}
                    className="coral-pill-btn"
                    style={{ padding: '5px 12px', fontSize: 10 }}
                  >
                    <span>{depthError.recoveryLabel}</span>
                  </button>
                )}
              </div>
            )}
          </form>

          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid rgba(154, 176, 204, 0.14)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <button
              type="button"
              onClick={() => {
                onReturnToSurface();
                setMenuOpen(false);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'transparent',
                border: 'none',
                color: '#9AB0CC',
                fontFamily: 'var(--font-mono)',
                fontSize: 11,
                letterSpacing: '0.12em',
                cursor: 'pointer',
              }}
            >
              <ArrowUp size={13} color="#FF6B4A" />
              <span>YÜZEYE DÖN (0 M)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenCatalog();
                setMenuOpen(false);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'transparent',
                border: 'none',
                color: '#38E8FF',
                fontFamily: 'var(--font-mono)',
                fontSize: 11,
                letterSpacing: '0.12em',
                cursor: 'pointer',
              }}
            >
              <span>TÜM DENİZ CANLILARI & BATIKLAR</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <details className="surface-credits">
            <summary>Gemi ve dalga modelleri</summary>
            <p>
              <a href="https://sketchfab.com/3d-models/viking-line-ms-europa-1993-c27533d9b3024e6c835d5f308a8f278e" target="_blank" rel="noreferrer">
                Viking Line M/S Europa (1993)
              </a> — FHA_studios. Model sahneye göre ölçeklendirildi.
            </p>
            <p>
              <a href="https://sketchfab.com/3d-models/ocean-wave-f86f444dc7cc4458a0140f05a03c5896" target="_blank" rel="noreferrer">
                ocean wave
              </a> — Andrea Marziano. Dalga animasyonu etkileşimli bir su yüzeyine dönüştürüldü.
            </p>
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
              CC BY 4.0 lisansı
            </a>
          </details>
        </div>
      )}
    </header>
  );
};
