const CONFIG = {
  critical: { label: 'Critical', color: '#ef4444' },
  high:     { label: 'High',     color: '#f59e0b' },
  medium:   { label: 'Medium',   color: '#14b8a6' },
  low:      { label: 'Low',      color: '#64748b' },
}

/** Severity color-coded pill badge.
 *  severity: 'critical' | 'high' | 'medium' | 'low'
 *  size: 'sm' (default) | 'md' | 'lg' */
export default function SeverityBadge({ severity, size = 'sm' }) {
  const cfg   = CONFIG[severity?.toLowerCase()] ?? CONFIG.low
  const color = cfg.color
  const pad   = size === 'lg' ? 'px-3 py-1 text-sm' : size === 'md' ? 'px-2.5 py-0.5 text-xs' : 'px-2 py-0.5 text-xs'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-mono font-medium ${pad}`}
      style={{
        color,
        backgroundColor: color + '18',
        border: `1px solid ${color}38`,
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
      {cfg.label}
    </span>
  )
}
