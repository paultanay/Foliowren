interface ScoreRingProps {
  score: number | null | undefined;
  risk?: boolean;
  label: string;
}

export function ScoreRing({ score, risk = false, label }: ScoreRingProps) {
  const value = score == null ? null : Math.round(score);
  const tone = risk
    ? (value ?? 0) < 30 ? "text-primary" : "text-destructive"
    : (value ?? 0) >= 80 ? "text-primary" : "text-amber-700";

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative grid size-16 place-items-center">
        <svg aria-hidden="true" viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" stroke="currentColor" strokeWidth="4" fill="none">
          <circle className="text-muted" cx="32" cy="32" r="29" />
          {value != null && value > 0 && (
            <circle className={tone} cx="32" cy="32" r="29" pathLength="100"
              strokeDasharray="100" strokeDashoffset={100 - value} strokeLinecap="round" />
          )}
        </svg>
        <span className="text-xl font-medium tabular-nums">
          {value ?? <span className="text-sm text-muted-foreground">N/A</span>}
          {value != null && <span className="sr-only"> out of 100</span>}
        </span>
      </div>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}
