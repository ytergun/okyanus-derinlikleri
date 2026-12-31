import { Modal, ModalClose } from './Modal';
import React, { useCallback, useState } from 'react';
import { Anchor, ArrowDownRight, Box, Camera, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import { InspectableItem, MAX_OCEAN_DEPTH, OCEAN_ZONES } from '../data/oceanData';
import { CreaturePreviewCanvas } from './CreaturePreviewCanvas';
import { sketchfabModels } from '../data/sketchfabModels';

interface CreatureModalProps {
  webglAvailable: boolean;
  item: InspectableItem | null;
  onClose: () => void;
  onDiveToItem: (item: InspectableItem) => void;
}

export const CreatureModal: React.FC<CreatureModalProps> = ({
  webglAvailable,
  item,
  onClose,
  onDiveToItem,
}) => {
  const [preferredMode, setViewMode] = useState<'3d' | 'photo'>(
    item?.kind === 'landmark' ? 'photo' : '3d'
  );
  const [previewFailed, setPreviewFailed] = useState(false);
  const onPreviewFailure = useCallback(() => setPreviewFailed(true), []);
  const sketchfab = item && item.kind !== 'landmark' ? sketchfabModels[item.id] : undefined;
  const canPreview = webglAvailable && !previewFailed;
  const viewMode = canPreview ? preferredMode : 'photo';
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [zoomed, setZoomed] = useState(false);

  if (!item) return null;

  const isLandmark = item.kind === 'landmark';
  const zone = OCEAN_ZONES.find((z) => z.id === item.zoneId)!;
  const depthPct = Math.min(98, Math.max(2, (item.depthMeters / MAX_OCEAN_DEPTH) * 100));

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - ny) * 10,
      ry: (nx - 0.5) * 12,
      gx: nx * 100,
      gy: ny * 100,
    });
  };

  return (
    <Modal variant="creature" label={item.name} onClose={onClose}>
      <div
        className="glass-panel creature-modal-grid"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(1000px, 100%)',
          maxHeight: '90vh',
          overflowY: 'auto',
          borderRadius: 24,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(310px, 100%), 1fr))',
          position: 'relative',
          background: 'rgba(4, 12, 26, 0.95)',
        }}
      >
        <ModalClose onClose={onClose} />

        {/* Left: Live 360° Three.js Model Viewer OR Real Documentary Photo */}
        <div
          style={{
            position: 'relative',
            minHeight: 400,
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            background:
              'radial-gradient(circle at 50% 45%, rgba(16, 62, 98, 0.35) 0%, rgba(3, 8, 18, 0.96) 78%)',
            borderRight: '1px solid rgba(154, 176, 204, 0.12)',
            overflow: 'hidden',
          }}
        >
          {/* Mode Switcher for Living Creatures */}
          <div className="model-switch"
            style={{
              display: 'flex',
              gap: 8,
              justifyContent: 'center',
              zIndex: 4,
              marginBottom: 8,
            }}
          >
            <button
              type="button"
              disabled={!canPreview}
              title={canPreview ? undefined : '3B model kullanılamıyor'}
              onClick={() => setViewMode('3d')}
              className="coral-pill-btn"
              style={{
                padding: '6px 12px',
                fontSize: 10,
                background: viewMode === '3d' ? 'rgba(255,107,74,0.28)' : 'transparent',
                borderColor: viewMode === '3d' ? '#FF6B4A' : 'rgba(154,176,204,0.25)',
              }}
            >
              <Box size={12} />
              <span>3B MODEL</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('photo')}
              className="coral-pill-btn"
              style={{
                padding: '6px 12px',
                fontSize: 10,
                background: viewMode === 'photo' ? 'rgba(56,232,255,0.2)' : 'transparent',
                borderColor: viewMode === 'photo' ? '#38E8FF' : 'rgba(154,176,204,0.25)',
                color: viewMode === 'photo' ? '#38E8FF' : '#F4F8FF',
              }}
            >
              <Camera size={12} />
              <span>BELGESEL FOTOĞRAFI</span>
            </button>
          </div>

          {viewMode === '3d' && sketchfab ? (
            <>
              <iframe
                className="sketchfab-viewer"
                title={`${item.name} – Sketchfab 3B model`}
                src={`https://sketchfab.com/models/${sketchfab.uid}/embed`}
                allow="fullscreen"
                allowFullScreen
              />
              <p className="sketchfab-credit">
                <a href={`https://sketchfab.com/3d-models/${sketchfab.slug}-${sketchfab.uid}`}
                  target="_blank" rel="noreferrer">{sketchfab.author} · Sketchfab</a>
                {' · '}
                <a href={sketchfab.nonCommercial
                  ? 'https://creativecommons.org/licenses/by-nc/4.0/'
                  : 'https://creativecommons.org/licenses/by/4.0/'}
                  target="_blank" rel="noreferrer">{sketchfab.nonCommercial ? 'CC BY-NC 4.0' : 'CC BY 4.0'}</a>
              </p>
            </>
          ) : viewMode === '3d' ? (
            <>
              <div style={{ flex: 1, minHeight: 330, position: 'relative' }}>
                <CreaturePreviewCanvas
                  onUnavailable={onPreviewFailure}
                  creatureId={item.id}
                  modelKey={item.modelKey}
                  isLandmark={isLandmark}
                  accentGlow={!isLandmark && item.bioluminescent}
                />
              </div>
              <div
                className="font-mono-tech"
                style={{
                  marginTop: 8,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  fontSize: 9.5,
                  color: '#9AB0CC',
                  letterSpacing: '0.06em',
                }}
              >
                <span style={{ color: '#FF6B4A' }}>THREE.JS PBR • 360° SÜRÜKLE</span>
                <span>{window.matchMedia('(pointer: coarse)').matches ? 'İKİ PARMAKLA YAKINLAŞTIR' : 'YAKINLAŞTIRMAK İÇİN KAYDIRIN'}</span>
              </div>
            </>
          ) : (
            <>
              <div
                onMouseMove={handleMouseMove}
                onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
                onClick={() => setZoomed((z) => !z)}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: 340,
                  borderRadius: 16,
                  overflow: 'hidden',
                  border: '1px solid rgba(255, 107, 74, 0.32)',
                  boxShadow: '0 22px 50px rgba(0, 0, 0, 0.65)',
                  transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                  transition: 'transform 0.16s ease-out',
                  cursor: zoomed ? 'zoom-out' : 'zoom-in',
                  margin: 'auto 0',
                }}
              >
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: zoomed ? 'scale(1.36)' : 'scale(1.02)',
                    transition: 'transform 0.35s ease',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    pointerEvents: 'none',
                    background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(56,232,255,0.18), transparent 55%)`,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: 10,
                    right: 10,
                    padding: '5px 8px',
                    borderRadius: 999,
                    background: 'rgba(4,11,24,0.72)',
                    color: '#F4F8FF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 10,
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  {zoomed ? <ZoomOut size={12} /> : <ZoomIn size={12} />}
                  <span>{zoomed ? 'UZAKLAŞ' : 'YAKINLAŞ'}</span>
                </div>
              </div>

              <div
                className="font-mono-tech"
                style={{
                  marginTop: 10,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  fontSize: 9.5,
                  color: '#9AB0CC',
                  letterSpacing: '0.06em',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#38E8FF' }}>
                  <Camera size={11} /> GERÇEK BELGESEL FOTOĞRAFI
                </span>
                <span style={{ textAlign: 'right' }}>{item.photoCredit}</span>
              </div>
            </>
          )}
        </div>

        {/* Right: Scientific / Historical Facts & Depth Gauge */}
        <div style={{ padding: '28px 28px 26px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              className="font-mono-tech"
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 10,
                letterSpacing: '0.1em',
                color: '#FF6B4A',
                border: '1px solid rgba(255,107,74,0.45)',
                background: 'rgba(255,107,74,0.1)',
              }}
            >
              [{zone.indexLabel}] {zone.name.toUpperCase()}
            </span>
            {isLandmark ? (
              <span
                className="font-mono-tech"
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: 10,
                  color: '#FFB27A',
                  border: '1px solid rgba(255,178,122,0.45)',
                  background: 'rgba(255,178,122,0.1)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Anchor size={11} /> TARİHİ BATIK / ARAÇ
              </span>
            ) : (
              item.bioluminescent && (
                <span
                  className="font-mono-tech"
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: 10,
                    color: '#38E8FF',
                    border: '1px solid rgba(56,232,255,0.4)',
                    background: 'rgba(56,232,255,0.1)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Sparkles size={11} /> BİYOLÜMİNESAN
                </span>
              )
            )}
          </div>

          <h2 className="font-display" style={{ fontSize: 28, fontWeight: 400, margin: '12px 0 4px' }}>
            {item.name}
          </h2>
          <div style={{ fontStyle: 'italic', color: '#9AB0CC', fontSize: 14, marginBottom: 16 }}>
            {isLandmark ? item.subtitle : item.latinName}
          </div>

          <div
            style={{
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(154,176,204,0.14)',
              marginBottom: 16,
            }}
          >
            <div
              className="font-mono-tech"
              style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#9AB0CC', marginBottom: 6 }}
            >
              <span>0 M (YÜZEY)</span>
              <span style={{ color: '#FF6B4A' }}>KONUM: {item.depthMeters.toLocaleString('tr-TR')} M</span>
              <span>10.935 M</span>
            </div>
            <div
              style={{
                position: 'relative',
                height: 6,
                borderRadius: 999,
                background: 'linear-gradient(90deg, #38E8FF 0%, #2468b8 25%, #16224a 60%, #050812 100%)',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: `${depthPct}%`,
                  top: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  background: '#FF6B4A',
                  boxShadow: '0 0 10px #FF6B4A',
                }}
              />
            </div>
          </div>

          {isLandmark ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
                <div style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>
                  <div className="font-mono-tech" style={{ fontSize: 9.5, color: '#9AB0CC' }}>TARİH / BASINÇ</div>
                  <div style={{ fontSize: 13.5, marginTop: 2 }}>{item.yearOrStat}</div>
                </div>
                <div style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>
                  <div className="font-mono-tech" style={{ fontSize: 9.5, color: '#9AB0CC' }}>KONUM</div>
                  <div style={{ fontSize: 13.5, marginTop: 2 }}>{item.location}</div>
                </div>
                <div style={{ gridColumn: '1 / -1', padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>
                  <div className="font-mono-tech" style={{ fontSize: 9.5, color: '#9AB0CC' }}>DURUM</div>
                  <div style={{ fontSize: 13.5, marginTop: 2 }}>{item.condition}</div>
                </div>
              </div>
              <div style={{ fontSize: 13.5, lineHeight: 1.6, color: '#D6E4F5', marginBottom: 14 }}>
                {item.description}
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
                <div style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>
                  <div className="font-mono-tech" style={{ fontSize: 9.5, color: '#9AB0CC' }}>DERİNLİK ARALIĞI</div>
                  <div style={{ fontSize: 13.5, marginTop: 2 }}>{item.depthRangeText}</div>
                </div>
                <div style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>
                  <div className="font-mono-tech" style={{ fontSize: 9.5, color: '#9AB0CC' }}>MAKSİMUM BOY</div>
                  <div style={{ fontSize: 13.5, marginTop: 2 }}>{item.maxLength}</div>
                </div>
                <div style={{ gridColumn: '1 / -1', padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>
                  <div className="font-mono-tech" style={{ fontSize: 9.5, color: '#9AB0CC' }}>BESLENME</div>
                  <div style={{ fontSize: 13.5, marginTop: 2 }}>{item.diet}</div>
                </div>
              </div>
              <div style={{ fontSize: 13.5, lineHeight: 1.6, color: '#D6E4F5', marginBottom: 14 }}>
                <strong style={{ color: '#FF6B4A', fontWeight: 500 }}>Adaptasyon: </strong>
                {item.adaptation}
              </div>
            </>
          )}

          <ul style={{ margin: '0 0 20px', paddingLeft: 18, color: '#9AB0CC', fontSize: 13, lineHeight: 1.65 }}>
            {item.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>

          <button
            type="button"
            className="coral-pill-btn"
            onClick={() => onDiveToItem(item)}
          >
            <span>BU DERİNLİĞE DAL ({item.depthMeters.toLocaleString('tr-TR')} M)</span>
            <ArrowDownRight size={14} />
          </button>
        </div>
      </div>
    </Modal>
  );
};
