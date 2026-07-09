import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate }           from 'react-router-dom'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend,
} from 'recharts'
import { agentsApi, scansApi }  from '../api/client'
import RiskGauge                from '../components/RiskGauge'
import SeverityBadge            from '../components/SeverityBadge'
import RBACButton               from '../components/RBACButton'
import LoadingSpinner, { ErrorState, EmptyState, InlineSpinner } from '../components/LoadingSpinner'

// ── ASI category metadata ─────────────────────────────────────────────────────
const ASI_META = {
  ASI01: { name: 'Prompt Injection',           color: '#ef4444' },
  ASI02: { name: 'Excessive Agency',           color: '#f59e0b' },
  ASI03: { name: 'Tool & Action Integrity',    color: '#f97316' },
  ASI04: { name: 'Resource & Cost Mgmt',       color: '#eab308' },
  ASI05: { name: 'Auth & Authorization',       color: '#84cc16' },
  ASI06: { name: 'Memory Integrity',           color: '#22c55e' },
  ASI07: { name: 'Multi-Agent Trust',          color: '#14b8a6' },
  ASI08: { name: 'Behavioral Alignment',       color: '#3b82f6' },
  ASI09: { name: 'Observability',              color: '#8b5cf6' },
  ASI10: { name: 'Supply Chain Integrity',     color: '#ec4899' },
}

// ── Custom tooltip for bar chart ──────────────────────────────────────────────
function BarTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const entry = payload[0]
  return (
    <div className="bg-[#1a2035] border border-[#374151] rounded-lg px-3 py-2 text-xs shadow-xl">
      <p className="text-gray-300 font-medium">{ASI_META[label]?.name || label}</p>
      <p className="font-mono font-bold mt-0.5" style={{ color: entry.fill }}>
        {entry.value.toFixed(2)} / 10
      </p>
    </div>
  )
}

// ── Custom tooltip for line chart ─────────────────────────────────────────────
function LineTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-[#1a2035] border border-[#374151] rounded-lg px-3 py-2 text-xs shadow-xl">
      <p className="text-gray-400">{label}</p>
      <p className="font-mono font-bold text-blue-400">{payload[0].value.toFixed(2)} / 10</p>
    </div>
  )
}

// ── Severity count pill ───────────────────────────────────────────────────────
function SevCount({ severity, count }) {
  const C = { critical: '#ef4444', high: '#f59e0b', medium: '#14b8a6', low: '#64748b' }
  const c = C[severity]
  return (
    <div className="flex flex-col items-center gap-1 px-4 py-3 rounded-xl"
         style={{ background: c + '12', border: `1px solid ${c}28` }}>
      <span className="text-2xl font-bold font-mono" style={{ color: c }}>{count}</span>
      <span className="text-[10px] font-medium uppercase tracking-wider" style={{ color: c }}>
        {severity}
      </span>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function RiskDashboard() {
  const { agentId }  = useParams()
  const navigate     = useNavigate()

  const [agent,      setAgent]      = useState(null)
  const [latestScan, setLatestScan] = useState(null)
  const [riskScore,  setRiskScore]  = useState(null)
  const [findings,   setFindings]   = useState([])
  const [trendData,  setTrendData]  = useState([])
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState(null)
  const [scanning,   setScanning]   = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // 1. Find the agent
      const { data: allAgents } = await agentsApi.list()
      const found = allAgents.find((a) => a.id === agentId)
      if (!found) { setError('Agent not found.'); return }
      setAgent(found)

      // 2. Load scan history
      const { data: history } = await agentsApi.history(agentId)
      const completed = history
        .filter((s) => s.status === 'completed')
        .sort((a, b) => new Date(b.completed_at) - new Date(a.completed_at))

      if (completed.length === 0) {
        setLoading(false)
        return
      }

      const latest = completed[0]
      setLatestScan(latest)

      // 3. Load risk score + findings for latest scan
      const [scoreRes, findingsRes] = await Promise.allSettled([
        scansApi.riskScore(latest.id),
        scansApi.findings(latest.id),
      ])
      if (scoreRes.status === 'fulfilled')   setRiskScore(scoreRes.value.data)
      if (findingsRes.status === 'fulfilled') setFindings(findingsRes.value.data)

      // 4. Build trend from last 5 completed scans
      const last5 = completed.slice(0, 5).reverse()
      const trendResults = await Promise.allSettled(
        last5.map((s) => scansApi.riskScore(s.id))
      )
      const trend = last5.map((s, i) => ({
        label: `Scan ${completed.length - (last5.length - 1 - i)}`,
        score: trendResults[i].status === 'fulfilled'
          ? Number(trendResults[i].value.data.overall_score.toFixed(2))
          : 0,
        date: s.completed_at,
      }))
      setTrendData(trend)
    } catch (ex) {
      setError(ex.code === 'ERR_NETWORK'
        ? 'Cannot reach the Kestrel API. Is the backend running?'
        : ex.response?.data?.detail || 'Failed to load risk data.')
    } finally {
      setLoading(false)
    }
  }, [agentId])

  useEffect(() => { loadAll() }, [loadAll])

  const handleRescan = async () => {
    setScanning(true)
    try {
      await scansApi.trigger(agentId)
      // Show brief confirmation then reload after a delay
      setTimeout(loadAll, 2000)
    } catch { /* ignore */ } finally {
      setScanning(false)
    }
  }

  if (loading) return <LoadingSpinner message="Loading risk dashboard…" />
  if (error)   return <ErrorState message={error} onRetry={loadAll} />

  // ── Derived data ──
  const score      = riskScore?.overall_score ?? 0
  const sevCounts  = { critical: 0, high: 0, medium: 0, low: 0 }
  findings.forEach((f) => {
    const s = f.severity?.toLowerCase()
    if (s in sevCounts) sevCounts[s]++
  })

  const categoryData = riskScore?.category_scores
    ? Object.entries(riskScore.category_scores)
        .map(([cat, val]) => ({
          cat,
          name: ASI_META[cat]?.name || cat,
          score: Number(val.toFixed(2)),
          fill: ASI_META[cat]?.color || '#3b82f6',
        }))
        .filter((d) => d.score > 0)
        .sort((a, b) => b.score - a.score)
    : []

  return (
    <>
      {/* ── Header ── */}
      <div className="page-header">
        <div>
          <button
            onClick={() => navigate('/agents')}
            className="text-xs text-gray-500 hover:text-gray-300 mb-2 flex items-center gap-1"
          >
            ← Agent Inventory
          </button>
          <h1 className="page-title flex items-center gap-3">
            Risk Dashboard
            {agent && (
              <span className="text-base font-mono text-blue-400 font-normal">
                {agent.name}
              </span>
            )}
          </h1>
          <p className="page-subtitle">
            {latestScan
              ? `Latest scan: ${new Date(latestScan.completed_at).toLocaleString()}`
              : 'No completed scans yet'}
          </p>
        </div>
        <RBACButton
          requiredRole={['admin', 'analyst']}
          variant="secondary"
          onClick={handleRescan}
          disabled={scanning}
          id="rescan-btn"
        >
          {scanning ? <><InlineSpinner size={4} /> Queuing…</> : '↻ Re-scan'}
        </RBACButton>
      </div>

      {!latestScan ? (
        <EmptyState
          icon="📊"
          title="No scan data available"
          subtitle="Run a scan on this agent from the Agent Inventory to see risk data."
          action={
            <button onClick={() => navigate('/agents')} className="btn-secondary">
              ← Back to Agents
            </button>
          }
        />
      ) : (
        <div className="space-y-6 animate-fade-in">

          {/* ── Row 1: Gauge + Severity counts ── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Gauge */}
            <div className="surface-card p-6 flex flex-col items-center justify-center">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">
                Overall Risk Score
              </p>
              <RiskGauge score={score} />
            </div>

            {/* Severity counts */}
            <div className="lg:col-span-2 surface-card p-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">
                Finding Summary
              </p>
              <div className="flex gap-4 flex-wrap mb-4">
                {Object.entries(sevCounts).map(([sev, cnt]) => (
                  <SevCount key={sev} severity={sev} count={cnt} />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-4 mt-4 text-xs text-gray-500">
                <div className="bg-[#0d1220] rounded-lg p-3 border border-[#1f2937]">
                  <p className="text-gray-400 font-medium mb-1">Scan ID</p>
                  <p className="font-mono text-gray-300 truncate">{latestScan.id}</p>
                </div>
                <div className="bg-[#0d1220] rounded-lg p-3 border border-[#1f2937]">
                  <p className="text-gray-400 font-medium mb-1">Total Findings</p>
                  <p className="font-mono text-gray-300 text-lg font-bold">{findings.length}</p>
                </div>
              </div>
            </div>
          </div>

          {/* ── Row 2: ASI Category bar chart ── */}
          {categoryData.length > 0 && (
            <div className="surface-card p-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">
                Risk Score by ASI Category
              </p>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={categoryData}
                  layout="vertical"
                  margin={{ top: 0, right: 30, left: 90, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 10]}
                    tick={{ fill: '#6b7280', fontSize: 11 }}
                    axisLine={{ stroke: '#1f2937' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={85}
                    tick={{ fill: '#9ca3af', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<BarTooltip />} cursor={{ fill: 'rgba(59,130,246,0.05)' }} />
                  <Bar dataKey="score" radius={[0, 4, 4, 0]}>
                    {categoryData.map((entry) => (
                      <rect key={entry.cat} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* ── Row 3: Score trend ── */}
          {trendData.length > 1 && (
            <div className="surface-card p-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">
                Overall Risk Score — Trend ({trendData.length} scans)
              </p>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={trendData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#6b7280', fontSize: 11 }}
                    axisLine={{ stroke: '#1f2937' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 10]}
                    tick={{ fill: '#6b7280', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={28}
                  />
                  <Tooltip content={<LineTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#3b82f6"
                    strokeWidth={2.5}
                    dot={{ r: 5, fill: '#3b82f6', strokeWidth: 0 }}
                    activeDot={{ r: 7, fill: '#60a5fa' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* ── Row 4: Recent findings table ── */}
          {findings.length > 0 && (
            <div className="surface-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[#1f2937]">
                <p className="text-sm font-semibold text-gray-200">
                  Recent Findings
                  <span className="ml-2 text-xs text-gray-500 font-normal">(top 10 by severity)</span>
                </p>
              </div>
              <table className="w-full">
                <thead className="bg-[#0d1220]">
                  <tr>
                    <th className="th">Severity</th>
                    <th className="th">Category</th>
                    <th className="th">Title</th>
                    <th className="th">Plugin</th>
                  </tr>
                </thead>
                <tbody>
                  {[...findings]
                    .sort((a, b) => {
                      const order = { critical: 0, high: 1, medium: 2, low: 3 }
                      return (order[a.severity] ?? 4) - (order[b.severity] ?? 4)
                    })
                    .slice(0, 10)
                    .map((f) => (
                      <tr key={f.id} className="tr-hover">
                        <td className="td"><SeverityBadge severity={f.severity} /></td>
                        <td className="td">
                          <span className="text-xs font-mono text-blue-400">{f.category}</span>
                        </td>
                        <td className="td text-sm text-gray-200">{f.title}</td>
                        <td className="td">
                          <span className="text-xs font-mono text-gray-400">{f.plugin_id}</span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  )
}
