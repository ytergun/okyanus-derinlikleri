import React, { useEffect, useState } from 'react';

interface PreloaderProps {
  engineReady: boolean;
}

export const Preloader: React.FC<PreloaderProps> = ({ engineReady }) => {
  const [progress, setProgress] = useState(0);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const target = engineReady ? 100 : Math.min(92, (elapsed / 320) * 92);
      setProgress((prev) => {
        const next = prev + (target - prev) * 0.28;
        return next > 98.5 && engineReady ? 100 : next;
      });
      if (!engineReady || elapsed < 360) {
        raf = requestAnimationFrame(tick);
      } else {
        setProgress(100);
        setTimeout(() => setHidden(true), 240);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engineReady]);

  if (hidden) return null;

  const pct = Math.min(100, Math.round(progress));
  const done = pct >= 100;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'radial-gradient(circle at 50% 45%, #0a1f3c 0%, #030812 72%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'opacity 0.55s ease, visibility 0.55s ease',
        opacity: done ? 0 : 1,
        pointerEvents: done ? 'none' : 'auto',
      }}
    >
      <div style={{ position: 'relative', width: 250, height: 250, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg viewBox="0 0 220 220" width="250" height="250" className="radar-spin" style={{ position: 'absolute', inset: 0 }}>
          <circle
            cx="110"
            cy="110"
            r="98"
            fill="none"
            stroke="rgba(255, 107, 74, 0.22)"
            strokeWidth="1"
            strokeDasharray="3 6"
          />
          <circle
            cx="110"
            cy="110"
            r="84"
            fill="none"
            stroke="rgba(56, 232, 255, 0.18)"
            strokeWidth="1"
          />
          <path
            d="M110 12 A98 98 0 0 1 208 110"
            fill="none"
            stroke="#FF6B4A"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>

        <div style={{ textAlign: 'center', position: 'relative', zIndex: 2 }}>
          <div
            className="font-mono-tech"
            style={{ fontSize: 11, letterSpacing: '0.2em', color: '#9AB0CC', marginBottom: 8 }}
          >
            [ {String(pct).padStart(2, '0')} ]
          </div>
          <div
            className="font-display"
            style={{ fontSize: 20, fontWeight: 300, letterSpacing: '0.18em', color: '#F4F8FF' }}
          >
            <span style={{ color: '#FF6B4A' }}>ABİSAL</span> KEŞİF
          </div>
          <div
            className="font-mono-tech"
            style={{ fontSize: 9.5, letterSpacing: '0.18em', color: '#38E8FF', marginTop: 10 }}
          >
            DERİNLİK VERİLERİ YÜKLENİYOR
          </div>
        </div>
      </div>
    </div>
  );
};
