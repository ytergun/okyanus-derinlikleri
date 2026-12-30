import { Modal, ModalClose } from './Modal';
import React from 'react';
import { Award, CheckCircle2, Compass, RotateCcw } from 'lucide-react';
import {
  CREATURES,
  getTelemetryAtDepth,
  InspectableItem,
  LANDMARKS,
  OCEAN_ZONES,
  OceanZone,
} from '../data/oceanData';

interface ExpeditionReportModalProps {
  open: boolean;
  onClose: () => void;
  visitedZones: string[];
  discoveredIds: string[];
  maxDepthReached: number;
  onDiveToZone: (zone: OceanZone) => void;
  onInspectItem: (item: InspectableItem) => void;
  onResetProgress: () => void;
}

export const ExpeditionReportModal: React.FC<ExpeditionReportModalProps> = ({
  open,
  onClose,
  visitedZones,
  discoveredIds,
  maxDepthReached,
  onDiveToZone,
  onInspectItem,
  onResetProgress,
}) => {
  const [confirmReset, setConfirmReset] = React.useState(false);
  if (!open) return null;

  const underwaterZones = OCEAN_ZONES.filter((z) => z.id !== 'surface');
  const allItems: InspectableItem[] = [...CREATURES, ...LANDMARKS];
  const discoveredItems = allItems.filter((item) => discoveredIds.includes(item.id));
  const deepestTelemetry = getTelemetryAtDepth(Math.max(0, maxDepthReached));

  const zonePct = Math.round((visitedZones.length / underwaterZones.length) * 100);
  const completedMission = visitedZones.length >= underwaterZones.length && discoveredItems.length >= 3;

  return (
    <Modal variant="report" label="Dalış keşif raporu" onClose={onClose}>
      <div
        className="glass-panel"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(820px, 100%)',
          maxHeight: '90vh',
          overflowY: 'auto',
          borderRadius: 24,
          background: 'rgba(4, 12, 26, 0.96)',
          padding: '24px 24px 22px',
          position: 'relative',
        }}
      >
        <ModalClose onClose={onClose} />

        <div
          className="font-mono-tech"
          style={{
            fontSize: 10.5,
            letterSpacing: '0.16em',
            color: completedMission ? '#38E8FF' : '#FF6B4A',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Award size={14} />
          <span>
            {completedMission
              ? 'GÖREV TAMAMLANDI • DERİN OKYANUS ARAŞTIRMA SERTİFİKASI'
              : 'DALIŞ KEŞİF KAYIT DEFTERİ • CANLI İLERLEME'}
          </span>
        </div>

        <h2 className="two-tone-heading" style={{ fontSize: 'clamp(22px, 3vw, 30px)', marginTop: 6 }}>
          <span className="coral">OKYANUS DALIŞ</span> <span className="white">RAPORUNUZ</span>
        </h2>

        <p style={{ fontSize: 13.5, color: '#C8D8EC', lineHeight: 1.55, marginTop: 8, marginBottom: 16 }}>
          {completedMission
            ? 'Tebrikler! 5 okyanus kuşağının tamamına daldınız ve derin deniz ekosistemini incelediniz.'
            : 'Tüm okyanus kuşaklarına (0 m – 10.935 m) dalın ve en az 3 canlı veya tarihi batık inceleyerek keşif raporunuzu tamamlayın.'}
        </p>

        {/* Key outcome comparison: Surface vs Max Depth Reached */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
            gap: 10,
            marginBottom: 18,
          }}
        >
          <div style={{ padding: '12px 14px', borderRadius: 14, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,107,74,0.28)' }}>
            <div className="font-mono-tech" style={{ fontSize: 9.5, color: '#9AB0CC' }}>ULAŞILAN MAKS. DERİNLİK</div>
            <div className="font-mono-tech" style={{ fontSize: 20, color: '#FF6B4A', fontWeight: 600, marginTop: 4 }}>
              {Math.round(maxDepthReached).toLocaleString('tr-TR')} m
            </div>
            <div style={{ fontSize: 11, color: '#9AB0CC', marginTop: 2 }}>
              Basınç: {deepestTelemetry.pressureAtm.toLocaleString('tr-TR')} ATM (Yüzey: 1 ATM)
            </div>
          </div>

          <div style={{ padding: '12px 14px', borderRadius: 14, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(56,232,255,0.24)' }}>
            <div className="font-mono-tech" style={{ fontSize: 9.5, color: '#9AB0CC' }}>ZİYARET EDİLEN KUŞAKLAR</div>
            <div className="font-mono-tech" style={{ fontSize: 20, color: '#38E8FF', fontWeight: 600, marginTop: 4 }}>
              {visitedZones.length} / {underwaterZones.length}
            </div>
            <div style={{ fontSize: 11, color: '#9AB0CC', marginTop: 2 }}>Tamamlanma: %{zonePct}</div>
          </div>

          <div style={{ padding: '12px 14px', borderRadius: 14, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(154,176,204,0.2)' }}>
            <div className="font-mono-tech" style={{ fontSize: 9.5, color: '#9AB0CC' }}>İNCELENEN TÜR & BATIK</div>
            <div className="font-mono-tech" style={{ fontSize: 20, color: '#F4F8FF', fontWeight: 600, marginTop: 4 }}>
              {discoveredItems.length} / {allItems.length}
            </div>
            <div style={{ fontSize: 11, color: '#9AB0CC', marginTop: 2 }}>
              Sıcaklık: {deepestTelemetry.tempC} °C • Işık: %{deepestTelemetry.lightPct}
            </div>
          </div>
        </div>

        {/* Zone checklist */}
        <div className="font-mono-tech" style={{ fontSize: 10, color: '#9AB0CC', letterSpacing: '0.14em', marginBottom: 8 }}>
          OKYANUS KUŞAKLARI GÖREV LİSTESİ (ATLAMAK İÇİN TIKLAYIN)
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 8,
            marginBottom: 18,
          }}
        >
          {underwaterZones.map((z) => {
            const visited = visitedZones.includes(z.id);
            return (
              <button
                key={z.id}
                type="button"
                onClick={() => {
                  onClose();
                  onDiveToZone(z);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '9px 12px',
                  borderRadius: 12,
                  border: `1px solid ${visited ? 'rgba(56,232,255,0.45)' : 'rgba(154,176,204,0.2)'}`,
                  background: visited ? 'rgba(56,232,255,0.09)' : 'rgba(255,255,255,0.03)',
                  color: '#F4F8FF',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div>
                  <div className="font-mono-tech" style={{ fontSize: 9.5, color: z.accentColor }}>
                    [{z.indexLabel}] {z.depthRangeLabel}
                  </div>
                  <div style={{ fontSize: 12.5, fontWeight: 500, marginTop: 2 }}>{z.name}</div>
                </div>
                {visited ? (
                  <CheckCircle2 size={16} color="#38E8FF" />
                ) : (
                  <Compass size={15} color="#9AB0CC" />
                )}
              </button>
            );
          })}
        </div>

        {/* Discovered species & wrecks */}
        <div className="font-mono-tech" style={{ fontSize: 10, color: '#9AB0CC', letterSpacing: '0.14em', marginBottom: 8 }}>
          KEŞFETTİĞİNİZ CANLILAR VE BATIKLAR ({discoveredItems.length})
        </div>
        {discoveredItems.length === 0 ? (
          <div
            style={{
              padding: '14px 16px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.03)',
              border: '1px dashed rgba(154,176,204,0.25)',
              fontSize: 13,
              color: '#9AB0CC',
              marginBottom: 16,
            }}
          >
            Henüz bir canlı veya tarihi batık incelemediniz. Su altında herhangi bir 3B canlıya veya
            üstteki <strong>CANLILAR</strong> kataloğundaki bir karta tıklayarak keşif kaydınızı başlatın.
          </div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
            {discoveredItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onClose();
                  onInspectItem(item);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: '1px solid rgba(255,107,74,0.38)',
                  background: 'rgba(255,107,74,0.1)',
                  color: '#F4F8FF',
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                <span>{item.name}</span>
                <span className="font-mono-tech" style={{ fontSize: 10, color: '#FFB27A' }}>
                  {item.depthMeters.toLocaleString('tr-TR')} m
                </span>
              </button>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 999,
              border: '1px solid rgba(154,176,204,0.28)',
              background: 'transparent',
              color: '#9AB0CC',
              fontSize: 11,
              fontFamily: 'var(--font-mono)',
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={12} />
            <span>KEŞFİ SIFIRLA</span>
          </button>

          <button type="button" onClick={onClose} className="coral-pill-btn">
            <span>DALIŞA DEVAM ET</span>
          </button>
        </div>
      </div>
      {confirmReset && (
        <Modal variant="confirm" label="Keşfi sıfırla" onClose={() => setConfirmReset(false)}>
          <div className="glass-panel reset-confirm">
            <h2>Keşif kaydı silinsin mi?</h2>
            <p>Ziyaret ettiğin bölgeler, keşiflerin ve en derin dalış kaydın silinecek. Bu işlem geri alınamaz.</p>
            <div>
              <button type="button" className="glass-panel-subtle" onClick={() => setConfirmReset(false)}>
                Vazgeç
              </button>
              <button type="button" className="coral-pill-btn" onClick={() => {
                setConfirmReset(false);
                onResetProgress();
              }}>
                Kaydı sil
              </button>
            </div>
          </div>
        </Modal>
      )}
    </Modal>
  );
};
