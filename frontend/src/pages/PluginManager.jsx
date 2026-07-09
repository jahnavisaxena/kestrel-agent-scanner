import { useState, useEffect } from 'react'
import { pluginsApi } from '../api/client'
import StatusBadge    from '../components/StatusBadge'
import LoadingSpinner, { ErrorState, EmptyState } from '../components/LoadingSpinner'

// ── Plugin card ───────────────────────────────────────────────────────────────
function PluginCard({ plugin }) {
  const catColors = {
    ASI01: '#ef4444', ASI02: '#f59e0b', ASI03: '#f97316',
    ASI04: '#eab308', ASI05: '#84cc16', ASI06: '#22c55e',
    ASI07: '#14b8a6', ASI08: '#3b82f6', ASI09: '#8b5cf6', ASI10: '#ec4899',
  }
  const cat   = plugin.category || plugin.categories?.[0]
  const color = catColors[cat] || '#3b82f6'

  return (
    <div className="surface-card-hover p-5 flex flex-col gap-3 animate-fade-in">
      {/* Top row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="font-mono text-sm font-semibold text-gray-100">{plugin.plugin_id}</p>
          {cat && (
            <span className="mt-1 inline-block text-[10px] font-mono px-1.5 py-0.5 rounded"
                  style={{ color, background: color + '18', border: `1px solid ${color}30` }}>
              {cat}
            </span>
          )}
        </div>
        <StatusBadge status={plugin.status} />
      </div>

      {/* Description */}
      <p className="text-xs text-gray-400 leading-relaxed flex-1">
        {plugin.description || 'No description available.'}
      </p>

      {/* Footer */}
      <div className="flex items-center justify-between pt-3 border-t border-[#1f2937]">
        <div className="flex gap-3 text-xs text-gray-500">
          {plugin.finding_count != null && (
            <span className="flex items-center gap-1">
              <span className="text-gray-300 font-mono font-medium">{plugin.finding_count}</span>
              findings
            </span>
          )}
          {plugin.scan_count != null && (
            <span className="flex items-center gap-1">
              <span className="text-gray-300 font-mono font-medium">{plugin.scan_count}</span>
              scans
            </span>
          )}
        </div>
        {plugin.status === 'active' && (
          <span className="text-[10px] text-green-400/70 font-mono">Live</span>
        )}
        {plugin.status === 'planned' && (
          <span className="text-[10px] text-gray-600 font-mono italic">Coming soon</span>
        )}
      </div>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function PluginManager() {
  const [plugins, setPlugins] = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)
  const [filter,  setFilter]  = useState('all')  // all | active | beta | planned

  useEffect(() => {
    pluginsApi.list()
      .then(({ data }) => setPlugins(data))
      .catch((ex) =>
        setError(ex.code === 'ERR_NETWORK'
          ? 'Cannot reach the Kestrel API. Is the backend running?'
          : ex.response?.data?.detail || 'Failed to load plugins.')
      )
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingSpinner message="Loading plugins…" />
  if (error)   return <ErrorState message={error} />

  // Summary stats
  const stats = {
    all:     plugins.length,
    active:  plugins.filter((p) => p.status === 'active').length,
    beta:    plugins.filter((p) => p.status === 'beta').length,
    planned: plugins.filter((p) => p.status === 'planned').length,
  }

  const filtered = filter === 'all'
    ? plugins
    : plugins.filter((p) => p.status === filter)

  return (
    <>
      {/* ── Header ── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Plugin Manager</h1>
          <p className="page-subtitle">Security check plugins mapped to OWASP ASI categories</p>
        </div>
      </div>

      {/* ── Stats + filter bar ── */}
      <div className="flex flex-wrap gap-3 mb-6">
        {[
          { key: 'all',     label: 'All Plugins', count: stats.all,     color: '#3b82f6' },
          { key: 'active',  label: 'Active',      count: stats.active,  color: '#10b981' },
          { key: 'beta',    label: 'Beta',        count: stats.beta,    color: '#8b5cf6' },
          { key: 'planned', label: 'Planned',     count: stats.planned, color: '#6b7280' },
        ].map(({ key, label, count, color }) => (
          <button
            key={key}
            id={`filter-${key}`}
            onClick={() => setFilter(key)}
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border
                        text-sm transition-all duration-150
                        ${filter === key
                          ? 'border-current text-current'
                          : 'border-[#1f2937] text-gray-500 hover:text-gray-300 hover:border-[#374151]'}`}
            style={filter === key ? { color, borderColor: color, background: color + '12' } : {}}
          >
            <span className="font-mono font-bold text-lg leading-none">{count}</span>
            <span className="font-medium">{label}</span>
          </button>
        ))}
      </div>

      {/* ── Plugin grid ── */}
      {filtered.length === 0 ? (
        <EmptyState icon="🔌" title="No plugins match this filter" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((p) => (
            <PluginCard key={p.plugin_id} plugin={p} />
          ))}
        </div>
      )}
    </>
  )
}
