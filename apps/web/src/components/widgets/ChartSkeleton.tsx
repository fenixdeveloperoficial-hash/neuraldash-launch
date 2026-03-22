'use client';

// Deterministic bar widths — no Math.random() so skeleton doesn't re-render on every tick
const BAR_WIDTHS = [72, 88, 55, 94, 67, 80, 43, 76, 61, 85];

export function ChartSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="h-full w-full p-4 flex flex-col gap-3 justify-end">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="nd-skeleton rounded"
          style={{ height: 12, width: `${BAR_WIDTHS[i % BAR_WIDTHS.length]}%` }}
        />
      ))}
    </div>
  );
}
