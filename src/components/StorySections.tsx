import React from 'react';
import { Anchor, ArrowDown, ArrowUp, Award, Eye, Sparkles } from 'lucide-react';
import {
  CREATURES,
  depthToScroll,
  InspectableItem,
  LANDMARKS,
  OCEAN_ZONES,
  TOTAL_SCROLL_HEIGHT,
} from '../data/oceanData';

interface StorySectionsProps {
  scrollProgress: number;
  onStartDive: () => void;
  onSelectItem: (item: InspectableItem) => void;
  onDiveToItem: (item: InspectableItem) => void;
  onOpenReport: () => void;
  onReturnToSurface: () => void;
}

export const StorySections: React.FC<StorySectionsProps> = ({
  scrollProgress,
  onStartDive,
  onSelectItem,
  onDiveToItem,
  onOpenReport,
  onReturnToSurface,
}) => {
  const heroProgress = Math.min(1, scrollProgress / 0.12);
  const heroScale = 1 - heroProgress * 0.42;
  const cardTop = (t: number) => 'calc(' + t * TOTAL_SCROLL_HEIGHT + 'px - ' + 100*t + 'vh + var(--story-inset, 92px))';
  const heroOpacity = Math.max(0, 1 - heroProgress * 1.35);

  const underwaterZones = OCEAN_ZONES.filter((z) => z.id !== 'surface');
  const titanic = LANDMARKS.find((l) => l.id === 'titanic')!;
  const sammyB = LANDMARKS.find((l) => l.id === 'sammy-b')!;
  const deepSub = LANDMARKS.find((l) => l.id === 'deep-sub')!;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: TOTAL_SCROLL_HEIGHT,
        pointerEvents: 'none',
        zIndex: 30,
      }}
    >
      {/* 1. Surface Hero Section (0 px) */}
      <section
        className="story-section-hero"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 88px',
          textAlign: 'center',
          opacity: heroOpacity,
          transform: `scale(${heroScale})`,
          transformOrigin: 'center center',
          willChange: 'transform, opacity',
        }}
      >
        <div
          className="font-mono-tech"
          style={{
            fontSize: 11,
            letterSpacing: '0.26em',
            color: '#FFD4B8',
            marginBottom: 14,
            textShadow: '0 2px 16px rgba(0,0,0,0.75)',
          }}
        >
          KARADENİZ-34 BALIKÇI TEKNESİ • 0 M → 10.935 M CHALLENGER DEEP
        </div>

        <h1
          className="two-tone-heading"
          style={{
            fontSize: 'clamp(36px, 6.2vw, 84px)',
            textShadow: '0 10px 40px rgba(0, 0, 0, 0.55)',
          }}
        >
          <span className="coral">OKYANUSUN</span>
          <br />
          <span className="white">DERİNLİKLERİNE</span>
        </h1>

        <p
          style={{
            maxWidth: 600,
            marginTop: 18,
            fontSize: 15.5,
            lineHeight: 1.65,
            color: '#F0F6FC',
            textShadow: '0 2px 18px rgba(2, 10, 22, 0.9)',
          }}
        >
          Beş okyanus kuşağına dalın ve en az üç canlı, batık veya aracı inceleyin.{' '}
          <strong style={{ color: '#FFB27A' }}>Dalış Keşif Raporu</strong> derinliğinizi ve bulgularınızı kaydeder.
        </p>

        <button
          type="button"
          data-ui-interactive="true"
          onClick={onStartDive}
          className="coral-pill-btn"
          style={{
            pointerEvents: heroOpacity > 0.1 ? 'auto' : 'none',
            marginTop: 26,
            padding: '12px 24px',
            background: 'rgba(5, 13, 28, 0.68)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <span>DALIŞA BAŞLA</span>
          <ArrowDown size={14} className="animate-scroll-cue" />
        </button>
      </section>

      {/* 2. Five Pelagic Ocean Zones */}
      {underwaterZones.map((zone, idx) => {
        const topPx = cardTop(zone.scrollAnchor);
        const alignRight = idx % 2 === 1;
        const zoneCreatures = CREATURES.filter((c) => c.zoneId === zone.id);

        return (
          <section
            key={zone.id} className="story-section-card zone-story"
            style={{
              position: 'absolute',
              top: topPx,
              left: 88,
              right: 88,
              display: 'flex',
              justifyContent: alignRight ? 'flex-end' : 'flex-start',
              pointerEvents: 'none',
            }}
          >
            <div
              data-ui-interactive="true"
              className="glass-panel"
              style={{
                pointerEvents: 'auto',
                width: 'min(460px, 100%)',
                borderRadius: 22,
                padding: '20px 22px',
                borderColor: `${zone.accentColor}44`,
              }}
            >
              <div
                className="font-mono-tech"
                style={{
                  fontSize: 10.5,
                  letterSpacing: '0.18em',
                  color: '#FF6B4A',
                  marginBottom: 6,
                }}
              >
                [{zone.indexLabel}] {zone.scientificName.toUpperCase()} • {zone.depthRangeLabel}
              </div>

              <h2
                className="two-tone-heading"
                style={{ fontSize: 'clamp(24px, 2.7vw, 34px)', marginBottom: 10 }}
              >
                <span className="coral">{zone.titleTop}</span>
                <br />
                <span className="white">{zone.titleBottom}</span>
              </h2>

              <p style={{ fontSize: 13.3, lineHeight: 1.58, color: '#D3E1F2', margin: '0 0 12px' }}>
                {zone.description}
              </p>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <div style={{ padding: '7px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.035)' }}>
                  <div className="font-mono-tech" style={{ fontSize: 9, color: '#9AB0CC' }}>IŞIK</div>
                  <div style={{ fontSize: 11.5, marginTop: 2, color: '#38E8FF' }}>{zone.lightSummary}</div>
                </div>
                <div style={{ padding: '7px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.035)' }}>
                  <div className="font-mono-tech" style={{ fontSize: 9, color: '#9AB0CC' }}>SICAKLIK</div>
                  <div style={{ fontSize: 11.5, marginTop: 2 }}>{zone.tempSummary}</div>
                </div>
                <div style={{ padding: '7px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.035)' }}>
                  <div className="font-mono-tech" style={{ fontSize: 9, color: '#9AB0CC' }}>BASINÇ</div>
                  <div style={{ fontSize: 11.5, marginTop: 2 }}>{zone.pressureSummary}</div>
                </div>
              </div>

              <div
                style={{
                  paddingTop: 10,
                  borderTop: '1px solid rgba(154,176,204,0.14)',
                }}
              >
                <div
                  className="font-mono-tech"
                  style={{ fontSize: 9.5, letterSpacing: '0.14em', color: '#9AB0CC', marginBottom: 7 }}
                >
                  BU KUŞAKTAKİ GERÇEK CANLILAR ({zoneCreatures.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {zoneCreatures.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '5px 8px',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid rgba(154,176,204,0.12)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onDiveToItem(c)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#F4F8FF',
                          textAlign: 'left',
                          cursor: 'pointer',
                          padding: 0,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 9,
                        }}
                      >
                        <img loading="lazy" decoding="async" src={c.imageUrl}
                          alt={c.name}
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: '50%',
                            objectFit: 'cover',
                            border: '1px solid rgba(56,232,255,0.35)',
                            flexShrink: 0,
                          }}
                        />
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 12.6, fontWeight: 500 }}>{c.name}</span>
                            {c.bioluminescent && <Sparkles size={11} color="#38E8FF" />}
                          </div>
                          <div className="font-mono-tech" style={{ fontSize: 9.5, color: '#FF6B4A' }}>
                            {c.depthMeters.toLocaleString('tr-TR')} m • {c.latinName}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectItem(c)}
                        className="coral-pill-btn"
                        style={{ padding: '4px 10px', fontSize: 9.5 }}
                      >
                        <Eye size={11} />
                        <span>İNCELE</span>
                      </button>
                    </div>
                  ))}
                  {zone.id === 'mesopelagic' && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '5px 8px',
                        borderRadius: 10,
                        background: 'rgba(255,107,74,0.06)',
                        border: '1px solid rgba(255,178,122,0.28)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onDiveToItem(deepSub)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#FFB27A',
                          textAlign: 'left',
                          cursor: 'pointer',
                          padding: 0,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 9,
                        }}
                      >
                        <img loading="lazy" decoding="async" src={deepSub.imageUrl}
                          alt={deepSub.name}
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: '50%',
                            objectFit: 'cover',
                            border: '1px solid rgba(255,178,122,0.45)',
                            flexShrink: 0,
                          }}
                        />
                        <div>
                          <div style={{ fontSize: 12.6, fontWeight: 500 }}>{deepSub.name}</div>
                          <div className="font-mono-tech" style={{ fontSize: 9.5, color: '#FFB27A' }}>
                            750 m • ROV Hercules
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectItem(deepSub)}
                        className="coral-pill-btn"
                        style={{ padding: '4px 10px', fontSize: 9.5 }}
                      >
                        <Eye size={11} />
                        <span>İNCELE</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        );
      })}

      {/* 3. Dedicated RMS Titanic Historic Wreck Card at 3.800 m */}
      <section
        className="story-section-card"
        style={{
          position: 'absolute',
          top: cardTop(depthToScroll(titanic.depthMeters)),
          left: 88,
          right: 88,
          display: 'flex',
          justifyContent: 'flex-start',
          pointerEvents: 'none',
        }}
      >
        <div
          data-ui-interactive="true"
          className="glass-panel"
          style={{
            pointerEvents: 'auto',
            width: 'min(450px, 100%)',
            borderRadius: 22,
            overflow: 'hidden',
            borderColor: 'rgba(255, 178, 122, 0.48)',
          }}
        >
          <div style={{ position: 'relative', height: 155 }}>
            <img loading="lazy" decoding="async" src={titanic.imageUrl}
              alt="RMS Titanic Batığı Pruva (NOAA)"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(180deg, transparent 35%, rgba(5,13,28,0.95) 100%)',
              }}
            />
            <div
              className="font-mono-tech"
              style={{
                position: 'absolute',
                bottom: 10,
                left: 20,
                fontSize: 10,
                letterSpacing: '0.14em',
                color: '#FFB27A',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Anchor size={12} />
              <span>TARİHİ BATIK • 3.800 M • {titanic.yearOrStat}</span>
            </div>
          </div>

          <div style={{ padding: '12px 22px 20px' }}>
            <h2 className="two-tone-heading" style={{ fontSize: 'clamp(24px, 2.7vw, 32px)', marginBottom: 10 }}>
              <span className="coral">RMS TİTANİC</span>{' '}
              <span className="white">BATIĞI</span>
            </h2>

            <p style={{ fontSize: 13.3, lineHeight: 1.58, color: '#D3E1F2', margin: '0 0 12px' }}>
              {titanic.description}
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 8,
                marginBottom: 14,
              }}
            >
              <div style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.035)' }}>
                <div className="font-mono-tech" style={{ fontSize: 9, color: '#9AB0CC' }}>KOORDİNAT</div>
                <div style={{ fontSize: 11.8, marginTop: 2 }}>{titanic.location}</div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.035)' }}>
                <div className="font-mono-tech" style={{ fontSize: 9, color: '#9AB0CC' }}>EKOSİSTEM</div>
                <div style={{ fontSize: 11.8, marginTop: 2, color: '#FFB27A' }}>{titanic.condition}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectItem(titanic)}
              className="coral-pill-btn"
            >
              <Eye size={13} />
              <span>TİTANİC BELGESELİNİ İNCELE</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4. USS Samuel B. Roberts (DE-413) Card at 6.895 m */}
      <section
        className="story-section-card" style={{
          position: 'absolute',
          top: cardTop(depthToScroll(sammyB.depthMeters)),
          left: 88,
          right: 88,
          display: 'flex',
          justifyContent: 'flex-end',
          pointerEvents: 'none',
        }}
      >
        <div
          data-ui-interactive="true"
          className="glass-panel"
          style={{
            pointerEvents: 'auto',
            width: 'min(420px, 100%)',
            borderRadius: 22,
            overflow: 'hidden',
            borderColor: 'rgba(56, 232, 255, 0.36)',
          }}
        >
          <div style={{ position: 'relative', height: 140 }}>
            <img loading="lazy" decoding="async" src={sammyB.imageUrl}
              alt="USS Samuel B. Roberts (DE-413) Batığı"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(180deg, transparent 35%, rgba(5,13,28,0.95) 100%)',
              }}
            />
            <div
              className="font-mono-tech"
              style={{
                position: 'absolute',
                bottom: 10,
                left: 20,
                fontSize: 10,
                letterSpacing: '0.14em',
                color: '#38E8FF',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Anchor size={12} />
              <span>EN DERİN GEMİ BATIĞI • 6.895 M</span>
            </div>
          </div>

          <div style={{ padding: '12px 22px 20px' }}>
            <h2 className="two-tone-heading" style={{ fontSize: 'clamp(22px, 2.4vw, 29px)', marginBottom: 8 }}>
              <span className="coral">USS SAMUEL B.</span>{' '}
              <span className="white">ROBERTS</span>
            </h2>

            <p style={{ fontSize: 13, lineHeight: 1.55, color: '#D3E1F2', margin: '0 0 14px' }}>
              {sammyB.description}
            </p>

            <button
              type="button"
              onClick={() => onSelectItem(sammyB)}
              className="coral-pill-btn"
            >
              <Eye size={13} />
              <span>BATIĞI İNCELE</span>
            </button>
          </div>
        </div>
      </section>

      {/* 5. Challenger Deep Seafloor Finale Footer */}
      <footer className="dive-end"
        style={{
          position: 'absolute',
          bottom: 112,
          left: 88,
          right: 88,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          textAlign: 'left',
          pointerEvents: 'none',
        }}
      >
        <div
          data-ui-interactive="true"
          className="glass-panel"
          style={{
            pointerEvents: 'auto',
            maxWidth: 440,
            borderRadius: 22,
            overflow: 'hidden',
          }}
        >
          <div style={{ position: 'relative', height: 128 }}>
            <img loading="lazy" decoding="async" src={`${import.meta.env.BASE_URL}images/hydrothermal-vent.jpg`}
              alt="NOAA Hidrotermal Baca"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(180deg, transparent 30%, rgba(5,13,28,0.95) 100%)',
              }}
            />
            <div
              className="font-mono-tech"
              style={{
                position: 'absolute',
                bottom: 8,
                left: 20,
                fontSize: 10,
                color: '#FF6B4A',
                letterSpacing: '0.16em',
              }}
            >
              CHALLENGER DEEP • -10.935 METRE TABAN
            </div>
          </div>

          <div style={{ padding: '12px 24px 22px' }}>
            <h3 className="two-tone-heading" style={{ fontSize: 'clamp(22px, 2.6vw, 30px)', marginTop: 4 }}>
              <span className="coral">DÜNYA’NIN EN DERİN</span>{' '}
              <span className="white">NOKTASINA ULAŞTINIZ</span>
            </h3>
            <p style={{ fontSize: 13.3, lineHeight: 1.58, color: '#CBD9EC', margin: '10px 0 16px' }}>
              1.095 ATM hidrostatik basınç altında hidrotermal bacalar ve kemosentetik ekstremofil
              yaşam güneş ışığı olmadan varlığını sürdürüyor.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                onClick={onOpenReport}
                className="coral-pill-btn"
                style={{ borderColor: '#38E8FF', background: 'rgba(56,232,255,0.16)' }}
              >
                <Award size={14} color="#38E8FF" />
                <span>DALIŞ RAPORUNU GÖRÜNTÜLE</span>
              </button>
              <button type="button" onClick={onReturnToSurface} className="coral-pill-btn">
                <ArrowUp size={14} />
                <span>YÜZEYE GERİ DÖN (0 M)</span>
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
