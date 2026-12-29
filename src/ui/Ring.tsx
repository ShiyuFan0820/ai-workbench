// 圆环进度。value 为 0–1，超过 1 按 1 画。
export function Ring({ value, color, size = 64, stroke = 5, label }: { value: number; color: string; size?: number; stroke?: number; label?: string }) {
  const r = 20 - stroke / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} role="img" aria-label={label ?? `${Math.round(v * 100)}%`}>
      <g transform="rotate(-90 20 20)" fill="none" stroke-linecap="round">
        <circle cx="20" cy="20" r={r} stroke-width={stroke} style={`stroke:color-mix(in srgb, ${color} 18%, transparent)`} />
        {v > 0 && <circle cx="20" cy="20" r={r} stroke-width={stroke} stroke-dasharray={`${(c * v).toFixed(2)} ${c.toFixed(2)}`} style={`stroke:${color}`} />}
      </g>
      {label && (
        <text x="20" y="23.5" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">
          {label}
        </text>
      )}
    </svg>
  );
}
