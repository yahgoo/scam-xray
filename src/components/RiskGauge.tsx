import React from 'react';
import type { Verdict } from '../types/scam';

interface RiskGaugeProps {
  risk: number;
  verdict: Verdict;
  isScanning: boolean;
}

export const RiskGauge: React.FC<RiskGaugeProps> = ({
  risk,
  verdict,
  isScanning,
}) => {
  const clamped = Math.max(0, Math.min(100, risk));
  // Map 0..100 to -90deg..+90deg
  const angle = isScanning ? -90 : -90 + (clamped / 100) * 180;

  const accentColor =
    verdict === 'Likely scam'
      ? '#EF4444'
      : verdict === 'Suspicious'
        ? '#F59E0B'
        : '#10B981';

  return (
    <div
      className="flex items-center gap-3 shrink-0"
      aria-label={`Risk score ${clamped} out of 100`}
    >
      <div className="relative w-28 h-16 shrink-0">
        <svg viewBox="0 0 120 70" className="w-full h-full overflow-visible">
          {/* Background segmented arc */}
          <path
            d="M 14 60 A 46 46 0 0 1 42 18"
            fill="none"
            stroke="#10B981"
            strokeOpacity="0.28"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M 46 16 A 46 46 0 0 1 78 18"
            fill="none"
            stroke="#F59E0B"
            strokeOpacity="0.32"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M 82 20 A 46 46 0 0 1 106 60"
            fill="none"
            stroke="#EF4444"
            strokeOpacity="0.35"
            strokeWidth="8"
            strokeLinecap="round"
          />

          {/* Active needle pivot at (60, 60) */}
          <g
            style={{
              transform: `rotate(${angle}deg)`,
              transformOrigin: '60px 60px',
              transition: 'transform 700ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <polygon points="57.5,60 60,18 62.5,60" fill={accentColor} />
            <circle cx="60" cy="60" r="5" fill="#E2E8F0" />
            <circle cx="60" cy="60" r="2.2" fill="#0B0F17" />
          </g>
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className="text-[11px] font-medium text-slate-300">
          Risk Score
        </span>
        <div className="mt-1 flex items-baseline gap-1">
          <span
            className="font-mono text-2xl font-bold tabular-nums"
            style={{ color: accentColor }}
          >
            {isScanning ? '--' : clamped}
          </span>
          <span className="font-mono text-xs text-slate-400">/100</span>
        </div>
      </div>
    </div>
  );
};
