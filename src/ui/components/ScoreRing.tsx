export function ScoreRing({ value, label, size = 64 }: { value?: number; label: string; size?: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const pct = value === undefined ? 0 : value / 10;
  return (
    <div className="flex flex-col items-center gap-1" role="img" aria-label={`${label}: ${value ?? "not scored"} out of 10`}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9be3b0" />
            <stop offset="1" stopColor="#2bb3a3" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--soft)" strokeWidth="6" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#ring)" strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="rotate-90 origin-center fill-ink font-display text-sm font-semibold">
          {value === undefined ? "–" : value.toFixed(1)}
        </text>
      </svg>
      <span className="text-xs text-muted">{label}</span>
    </div>
  );
}
