import React from 'react';
import { depthToScroll } from '../data/oceanData';

interface DepthRulersProps {
  scrollProgress: number;
  depthMeters: number;
  onJumpToDepth: (depth: number) => void;
}

const RULER_TICKS = [
  { depth: -40, label: '+40', title: 'Yüzey (+40 m)', isWreck: false },
  { depth: 0, label: '0', title: 'Su Yüzeyi (0 m)', isWreck: false },
  { depth: 200, label: '-200', title: 'Güneş Işığı Kuşağı Sınırı (-200 m)', isWreck: false },
  { depth: 1000, label: '-1000', title: 'Alacakaranlık Kuşağı Sınırı (-1.000 m)', isWreck: false },
  { depth: 3800, label: '⚓ -3800', title: 'RMS Titanic Batığı (-3.800 m)', isWreck: true },
  { depth: 6000, label: '-6000', title: 'Abisal Kuşak Sınırı (-6.000 m)', isWreck: false },
  { depth: 6895, label: '⚓ -6895', title: 'USS Samuel B. Roberts Batığı (-6.895 m)', isWreck: true },
  { depth: 10935, label: '-10935', title: 'Mariana Çukuru Tabanı (-10.935 m)', isWreck: false },
];

export const DepthRulers: React.FC<DepthRulersProps> = ({
  scrollProgress,
  depthMeters,
  onJumpToDepth,
}) => {
  const indicatorPct = Math.max(2, Math.min(98, scrollProgress * 100));

  const renderRail = (side: 'left' | 'right') => (
    <div
      data-ui-interactive="true"
      className={side === 'left' ? 'depth-ruler-left' : 'depth-ruler-right'}
      style={{
        position: 'fixed',
        top: 96,
        bottom: 96,
        [side]: 12,
        width: 56,
        zIndex: 40,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        pointerEvents: 'auto',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          [side === 'left' ? 'left' : 'right']: 4,
          width: 1,
          background:
            'linear-gradient(to bottom, rgba(255,107,74,0.2), rgba(154,176,204,0.28) 20%, rgba(56,232,255,0.25) 75%, rgba(255,107,74,0.45))',
        }}
      />

      <div
        style={{
          position: 'absolute',
          top: `${indicatorPct}%`,
          [side === 'left' ? 'left' : 'right']: 0.5,
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: '#FF6B4A',
          boxShadow: '0 0 12px #FF6B4A, 0 0 22px rgba(255,107,74,0.8)',
          transform: 'translateY(-50%)',
          transition: 'top 0.08s linear',
        }}
      />

      {RULER_TICKS.map((tick) => {
        if (tick.isWreck && side === 'right') return null;

        const topPct = depthToScroll(tick.depth) * 100;
        const isNear = Math.abs(depthMeters - tick.depth) < (tick.depth >= 1000 ? 320 : 65);
        return (
          <button
            key={`${side}-${tick.label}`}
            type="button"
            onClick={() => onJumpToDepth(tick.depth)}
            title={tick.title}
            style={{
              position: 'absolute',
              top: `${topPct}%`,
              [side === 'left' ? 'left' : 'right']: 0,
              transform: 'translateY(-50%)',
              background: tick.isWreck ? 'rgba(255, 107, 74, 0.14)' : 'transparent',
              border: tick.isWreck ? '1px solid rgba(255, 107, 74, 0.45)' : 'none',
              borderRadius: tick.isWreck ? 999 : 0,
              padding: tick.isWreck
                ? '2px 6px'
                : side === 'left'
                  ? '2px 0 2px 10px'
                  : '2px 10px 2px 0',
              marginLeft: tick.isWreck ? 9 : 0,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              flexDirection: side === 'left' ? 'row' : 'row-reverse',
              color: tick.isWreck
                ? '#FFB27A'
                : isNear
                  ? '#FF6B4A'
                  : 'rgba(154, 176, 204, 0.65)',
              fontFamily: 'var(--font-mono)',
              fontSize: tick.isWreck ? 8.5 : 9.5,
              letterSpacing: '0.02em',
              whiteSpace: 'nowrap',
              transition: 'color 0.2s ease',
            }}
          >
            {!tick.isWreck && (
              <span
                style={{
                  display: 'inline-block',
                  width: tick.depth === 0 ? 10 : 6,
                  height: 1,
                  background: isNear ? '#FF6B4A' : 'rgba(154, 176, 204, 0.45)',
                }}
              />
            )}
            <span>{tick.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {renderRail('left')}
      {renderRail('right')}
    </>
  );
};
