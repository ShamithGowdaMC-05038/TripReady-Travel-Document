import { getReadinessColor } from '../utils/format';

interface ReadinessRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  showLabel?: boolean;
  label?: string;
}

export function ReadinessRing({
  score,
  size = 76,
  strokeWidth = 6,
  showLabel = false,
  label,
}: ReadinessRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const { stroke, textClass } = getReadinessColor(clamped);

  return (
    <div className="inline-flex items-center gap-3 shrink-0">
      <div
        className="relative inline-flex items-center justify-center"
        style={{ width: size, height: size }}
        aria-label={`Trip readiness score ${clamped} percent`}
      >
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-300 ease-out"
          />
        </svg>
        <span
          className={`absolute font-mono tabular-nums font-semibold ${
            size >= 96 ? 'text-xl' : size >= 70 ? 'text-sm' : 'text-xs'
          } ${textClass}`}
        >
          {clamped}%
        </span>
      </div>
      {showLabel && label && (
        <div className="min-w-0">
          <p className={`text-sm font-semibold ${textClass}`}>{label}</p>
          <p className="text-xs text-slate-500">Required checklist score</p>
        </div>
      )}
    </div>
  );
}
