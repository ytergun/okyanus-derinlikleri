import React from 'react';

interface WaterlineOverlayProps {
  depthMeters: number;
  scrollVelocity: number;
}

export const WaterlineOverlay: React.FC<WaterlineOverlayProps> = ({
  depthMeters,
  scrollVelocity,
}) => {
  // Visible meniscus transition around 0m (-8m to +18m)
  const nearSurface = depthMeters > -8 && depthMeters < 18;
  const surfaceFactor = nearSurface
    ? 1 - Math.abs(depthMeters - 2) / 16
    : 0;
  const clampedFactor = Math.max(0, Math.min(1, surfaceFactor));
  const waveY = 50 - depthMeters * 2.4;

  // Fast scroll underwater edge refraction glow
  const speedGlow =
    depthMeters > 2 ? Math.min(0.32, Math.abs(scrollVelocity) * 6.5) : 0;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 20,
        overflow: 'hidden',
      }}
    >
      {/* Meniscus glossy waterline wave */}
      {clampedFactor > 0.02 && (
        <div
          style={{
            position: 'absolute',
            left: '-5%',
            right: '-5%',
            top: `${Math.max(5, Math.min(95, waveY))}%`,
            height: 44,
            transform: 'translateY(-50%)',
            opacity: clampedFactor * 0.85,
            background:
              'linear-gradient(180deg, rgba(168,240,255,0) 0%, rgba(168,240,255,0.42) 48%, rgba(56,232,255,0.18) 54%, rgba(5,25,45,0) 100%)',
            filter: 'blur(2px)',
          }}
        />
      )}

      {/* Subtle underwater edge pressure & current vignette */}
      {depthMeters > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            boxShadow: `inset 0 0 ${70 + speedGlow * 120}px rgba(56, 232, 255, ${0.05 + speedGlow * 0.45})`,
            transition: 'box-shadow 0.12s ease-out',
          }}
        />
      )}
    </div>
  );
};
