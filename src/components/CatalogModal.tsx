import React, { useState } from 'react';
import { Anchor, ArrowDownRight, CheckCircle2, Eye, Search, Sparkles, X } from 'lucide-react';
import {
  CREATURES,
  InspectableItem,
  LANDMARKS,
  OCEAN_ZONES,
  ZoneId,
} from '../data/oceanData';

interface CatalogModalProps {
  open: boolean;
  onClose: () => void;
  discoveredIds: string[];
  onInspectItem: (item: InspectableItem) => void;
  onDiveToItem: (item: InspectableItem) => void;
}

type FilterTab = 'all' | 'landmarks' | Exclude<ZoneId, 'surface'>;

export const CatalogModal: React.FC<CatalogModalProps> = ({
  open,
  onClose,
  discoveredIds,
  onInspectItem,
  onDiveToItem,
}) => {
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  if (!open) return null;

  const baseItems: InspectableItem[] =
    filterTab === 'landmarks'
      ? LANDMARKS
      : filterTab === 'all'
        ? [...CREATURES, ...LANDMARKS]
        : CREATURES.filter((c) => c.zoneId === filterTab);

  const normalizedQuery = searchQuery.trim().toLocaleLowerCase('tr-TR');
  const items = normalizedQuery
    ? baseItems.filter((item) => {
        const sub = item.kind === 'landmark' ? item.subtitle : item.latinName;
        return (
          item.name.toLocaleLowerCase('tr-TR').includes(normalizedQuery) ||
          sub.toLocaleLowerCase('tr-TR').includes(normalizedQuery)
        );
      })
    : baseItems;

  return (
    <div
      data-ui-interactive="true"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 85,
        background: 'rgba(2, 7, 16, 0.8)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="glass-panel"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(1080px, 100%)',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 24,
          background: 'rgba(4, 12, 26, 0.94)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '22px 26px 16px',
            borderBottom: '1px solid rgba(154,176,204,0.14)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <div className="font-mono-tech" style={{ fontSize: 10.5, color: '#FF6B4A', letterSpacing: '0.16em' }}>
              OKYANUS EKOSİSTEMİ & BATIK KATALOĞU • {CREATURES.length} TÜR + {LANDMARKS.length} BATIK/ARAÇ
            </div>
            <h2 className="two-tone-heading" style={{ fontSize: 26, marginTop: 4 }}>
              <span className="coral">DENİZ CANLILARI</span>{' '}
              <span className="white">&amp; TARİHİ BATIKLAR</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            style={{
              width: 38,
              height: 38,
              borderRadius: '50%',
              border: '1px solid rgba(255,107,74,0.45)',
              background: 'rgba(5,13,28,0.85)',
              color: '#F4F8FF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            padding: '12px 26px',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            borderBottom: '1px solid rgba(154,176,204,0.1)',
          }}
        >
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className="coral-pill-btn"
            style={{
              padding: '6px 13px',
              background: filterTab === 'all' ? 'rgba(255,107,74,0.28)' : 'transparent',
              borderColor: filterTab === 'all' ? '#FF6B4A' : 'rgba(154,176,204,0.25)',
            }}
          >
            TÜMÜ ({CREATURES.length + LANDMARKS.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('landmarks')}
            className="coral-pill-btn"
            style={{
              padding: '6px 13px',
              background: filterTab === 'landmarks' ? 'rgba(255,178,122,0.24)' : 'transparent',
              borderColor: filterTab === 'landmarks' ? '#FFB27A' : 'rgba(255,178,122,0.35)',
              color: '#FFB27A',
            }}
          >
            ⚓ BATIKLAR &amp; ARAÇLAR ({LANDMARKS.length})
          </button>
          {OCEAN_ZONES.filter((z) => z.id !== 'surface').map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => setFilterTab(z.id as Exclude<ZoneId, 'surface'>)}
              className="coral-pill-btn"
              style={{
                padding: '6px 13px',
                background: filterTab === z.id ? 'rgba(255,107,74,0.28)' : 'transparent',
                borderColor: filterTab === z.id ? '#FF6B4A' : 'rgba(154,176,204,0.25)',
              }}
            >
              [{z.indexLabel}] {z.name}
            </button>
          ))}
          <div style={{ flex: '1 1 200px', minWidth: 180, position: 'relative', marginLeft: 'auto' }}>
            <Search
              size={13}
              color="#9AB0CC"
              style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tür, Latince ad veya batık ara..."
              aria-label="Canlı veya batık ara"
              style={{
                width: '100%',
                padding: '6px 12px 6px 30px',
                borderRadius: 999,
                border: '1px solid rgba(154,176,204,0.28)',
                background: 'rgba(2, 8, 18, 0.78)',
                color: '#F4F8FF',
                fontSize: 12,
                outline: 'none',
              }}
            />
          </div>
        </div>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            padding: '20px 26px 26px',
            overflowY: 'auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gridAutoRows: 'max-content',
            alignContent: 'start',
            gap: 14,
          }}
        >
          {items.length === 0 ? (
            <div
              role="status"
              style={{
                gridColumn: '1 / -1',
                padding: '32px 20px',
                borderRadius: 18,
                border: '1px dashed rgba(255,107,74,0.4)',
                background: 'rgba(255,107,74,0.06)',
                textAlign: 'center',
              }}
            >
              <div className="font-display" style={{ fontSize: 18, color: '#F4F8FF', marginBottom: 6 }}>
                Aramanızla eşleşen kayıt bulunamadı
              </div>
              <p style={{ fontSize: 13, color: '#9AB0CC', margin: '0 0 14px' }}>
                “{searchQuery}” için bu kuşakta sonuç yok. Filtreyi temizleyerek tüm 21 canlı ve tarihi batığı görebilirsiniz.
              </p>
              <button
                type="button"
                className="coral-pill-btn"
                onClick={() => {
                  setSearchQuery('');
                  setFilterTab('all');
                }}
              >
                <span>ARAMAYI VE FİLTREYİ TEMİZLE</span>
              </button>
            </div>
          ) : (
            items.map((item) => {
              const isLandmark = item.kind === 'landmark';
              const isDiscovered = discoveredIds.includes(item.id);
              const z = OCEAN_ZONES.find((oz) => oz.id === item.zoneId)!;
              return (
                <div
                  key={item.id}
                  style={{
                    borderRadius: 16,
                    overflow: 'hidden',
                    border: isDiscovered
                      ? '1px solid rgba(56, 232, 255, 0.45)'
                      : isLandmark
                        ? '1px solid rgba(255, 178, 122, 0.35)'
                        : '1px solid rgba(154,176,204,0.16)',
                    background: isLandmark ? 'rgba(255,107,74,0.045)' : 'rgba(255,255,255,0.025)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    {/* Real Documentary Photo Banner */}
                    <div style={{ position: 'relative', height: 148, overflow: 'hidden' }}>
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      {isDiscovered && (
                        <div
                          className="font-mono-tech"
                          style={{
                            position: 'absolute',
                            top: 8,
                            right: 8,
                            padding: '3px 8px',
                            borderRadius: 999,
                            background: 'rgba(4, 18, 34, 0.88)',
                            border: '1px solid rgba(56,232,255,0.6)',
                            color: '#38E8FF',
                            fontSize: 9,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <CheckCircle2 size={11} />
                          <span>KEŞFEDİLDİ</span>
                        </div>
                      )}
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background:
                          'linear-gradient(180deg, transparent 45%, rgba(4, 12, 26, 0.92) 100%)',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 8,
                        left: 12,
                        right: 12,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span
                        className="font-mono-tech"
                        style={{ fontSize: 10, color: isLandmark ? '#FFB27A' : '#FF6B4A' }}
                      >
                        {item.depthMeters.toLocaleString('tr-TR')} M • {z.name}
                      </span>
                      {isLandmark ? (
                        <Anchor size={13} color="#FFB27A" />
                      ) : (
                        item.bioluminescent && <Sparkles size={13} color="#38E8FF" />
                      )}
                    </div>
                  </div>

                  <div style={{ padding: '12px 15px 8px' }}>
                    <div className="font-display" style={{ fontSize: 16.5, fontWeight: 500 }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: 12, fontStyle: 'italic', color: '#9AB0CC', marginBottom: 8 }}>
                      {isLandmark ? item.subtitle : item.latinName}
                    </div>
                    <div style={{ fontSize: 12.2, lineHeight: 1.55, color: '#CBD9EC' }}>
                      {isLandmark ? item.description : item.adaptation}
                    </div>
                  </div>
                </div>

                <div style={{ padding: '8px 15px 15px', display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    className="coral-pill-btn"
                    style={{ flex: 1, justifyContent: 'center', padding: '7px 10px' }}
                  >
                    <Eye size={13} />
                    <span>İNCELE</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDiveToItem(item)}
                    className="glass-panel-subtle"
                    title="Derinliğe Git"
                    style={{
                      padding: '7px 11px',
                      borderRadius: 999,
                      color: '#38E8FF',
                      border: '1px solid rgba(56,232,255,0.35)',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                    }}
                  >
                    <ArrowDownRight size={14} />
                  </button>
                </div>
              </div>
            );
          })
          )}
        </div>
      </div>
    </div>
  );
};
