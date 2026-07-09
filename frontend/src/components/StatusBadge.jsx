const CONFIG = {
  active:  { label: 'ACTIVE',  dot: '#10b981', color: '#10b981', bg: '#10b98115', border: '#10b98130' },
  beta:    { label: 'BETA',    dot: '#8b5cf6', color: '#8b5cf6', bg: '#8b5cf615', border: '#8b5cf630' },
  planned: { label: 'PLANNED', dot: '#6b7280', color: '#9ca3af', bg: '#6b728012', border: '#6b728030' },
}

/** Plugin lifecycle status badge with animated dot for active plugins. */
export default function StatusBadge({ status }) {
  const cfg = CONFIG[status?.toLowerCase()] ?? CONFIG.planned

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full
                 text-xs font-medium font-mono"
      style={{ color: cfg.color, backgroundColor: cfg.bg, border: `1px solid ${cfg.border}` }}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.label === 'ACTIVE' ? 'animate-pulse' : ''}`}
        style={{ backgroundColor: cfg.dot }}
      />
      {cfg.label}
    </span>
  )
}
