interface ProgressBarProps {
  value: number;
  max: number;
  tone?: 'coral' | 'emerald' | 'navy' | 'amber' | 'rose';
  className?: string;
  label?: string;
}

const TONE_FILL: Record<NonNullable<ProgressBarProps['tone']>, string> = {
  coral: '#C93E5B',
  emerald: '#0F8B6D',
  navy: '#3B6EA5',
  amber: '#D97706',
  rose: '#E11D48',
};

export function ProgressBar({
  value,
  max,
  tone = 'coral',
  className = 'h-2',
  label,
}: ProgressBarProps) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label || '进度'}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      className={`w-full rounded-full bg-[#F5E6DC] overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 100 1"
        preserveAspectRatio="none"
        className="w-full h-full block"
        aria-hidden="true"
      >
        {pct > 0 && <rect x="0" y="0" width={pct} height="1" fill={TONE_FILL[tone]} />}
      </svg>
    </div>
  );
}
