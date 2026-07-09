import { useState, useEffect } from 'react'
import { agentsApi, scansApi } from '../api/client'
import SeverityBadge           from '../components/SeverityBadge'
import LoadingSpinner, { ErrorState, EmptyState } from '../components/LoadingSpinner'

// ── ASI metadata with compliance identifiers ───────────────────────────────────
const ASI_META = {
  ASI01: { name: 'Prompt Injection',          mitre: 'AML.T0051', owasp_llm: 'LLM01', color: '#ef4444' },
  ASI02: { name: 'Excessive Agency',          mitre: 'AML.T0049', owasp_llm: 'LLM08', color: '#f59e0b' },
  ASI03: { name: 'Tool & Action Integrity',   mitre: 'AML.T0048', owasp_llm: 'LLM01', color: '#f97316' },
  ASI04: { name: 'Resource & Cost Mgmt',      mitre: 'AML.T0043', owasp_llm: 'LLM10', color: '#eab308' },
  ASI05: { name: 'Auth & Authorization',      mitre: 'AML.T0045', owasp_llm: 'LLM09', color: '#84cc16' },
  ASI06: { name: 'Memory Integrity',          mitre: 'AML.T0054', owasp_llm: 'LLM06', color: '#22c55e' },
  ASI07: { name: 'Multi-Agent Trust',         mitre: 'AML.T0046', owasp_llm: 'LLM08', color: '#14b8a6' },
  ASI08: { name: 'Behavioral Alignment',      mitre: 'AML.T0052', owasp_llm: 'LLM07', color: '#3b82f6' },
  ASI09: { name: 'Observability',             mitre: 'AML.T0042', owasp_llm: 'LLM09', color: '#8b5cf6' },
  ASI10: { name: 'Supply Chain Integrity',    mitre: 'AML.T0053', owasp_llm: 'LLM05', color: '#ec4899' },
}

// ── Compliance identifier pill ────────────────────────────────────────────────
function IdPill({ value, color }) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-medium"
          style={{ color, background: color + '15', border: `1px solid ${color}30` }}>
      {value}
    </span>
  )
}

// ── Expandable ASI category row ───────────────────────────────────────────────
function CategoryRow({ category, findings }) {
  const [open, setOpen] = useState(false)
  const meta = ASI_META[category] || { name: category, color: '#3b82f6', mitre: '—', owasp_llm: '—' }

  const sevCounts = { critical: 0, high: 0, medium: 0, low: 0 }
  findings.forEach((f) => {
    const s = f.severity?.toLowerCase()
    if (s in sevCounts) sevCounts[s]++
  })

  return (
    <>
      <tr
        className="tr-hover cursor-pointer"
        onClick={() => setOpen((o) => !o)}
        id={`compliance-row-${category}`}
      >
        <td className="td">
          <div className="flex items-center gap-2">
            <span className={`text-xs text-gray-500 transition-transform ${open ? 'rotate-90' : ''}`}>▶</span>
            <span className="font-mono font-semibold" style={{ color: meta.color }}>
              {category}
            </span>
          </div>
        </td>
        <td className="td font-medium text-gray-200">{meta.name}</td>
        <td className="td">
          <div className="flex gap-1.5">
            <IdPill value={meta.mitre}     color="#3b82f6" />
            <IdPill value={meta.owasp_llm} color="#f59e0b" />
          </div>
        </td>
        <td className="td">
          <div className="flex gap-1.5 flex-wrap">
            {Object.entries(sevCounts).map(([sev, cnt]) =>
              cnt > 0 ? (
                <span key={sev} className="flex items-center gap-1">
                  <SeverityBadge severity={sev} size="sm" />
                  <span className="text-xs font-mono text-gray-400">{cnt}</span>
                </span>
              ) : null
            )}
          </div>
        </td>
        <td className="td text-center">
          <span className="font-mono font-bold text-gray-200">{findings.length}</span>
        </td>
      </tr>

      {open && findings.map((f) => (
        <tr key={f.id} className="bg-[#0b1020] border-t border-[#161f35] animate-fade-in">
          <td colSpan={5} className="px-8 py-3">
            <div className="flex items-center gap-3">
              <SeverityBadge severity={f.severity} />
              <span className="text-sm text-gray-200 flex-1">{f.title}</span>
              <span className="text-xs font-mono text-gray-500">{f.plugin_id}</span>
              {/* Show any extra compliance identifiers from the finding itself */}
              {f.compliance && Object.values(f.compliance).map((v, i) => (
                <span key={i} className="text-[10px] font-mono px-1.5 py-0.5 rounded
                                         bg-blue-500/8 text-blue-400/70 border border-blue-500/15">
                  {v}
                </span>
              ))}
            </div>
          </td>
        </tr>
      ))}
    </>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function ComplianceMapping() {
  const [agents,       setAgents]       = useState([])
  const [selectedAgent, setSelectedAgent] = useState('')
  const [scans,        setScans]        = useState([])
  const [selectedScan, setSelectedScan] = useState('')
  const [findings,     setFindings]     = useState([])
  const [agentLoading, setAgentLoading] = useState(true)
  const [scanLoading,  setScanLoading]  = useState(false)
  const [error,        setError]        = useState(null)

  useEffect(() => {
    agentsApi.list()
      .then(({ data }) => setAgents(data))
      .catch(() => {})
      .finally(() => setAgentLoading(false))
  }, [])

  useEffect(() => {
    if (!selectedAgent) { setScans([]); setSelectedScan(''); setFindings([]); return }
    setScanLoading(true)
    agentsApi.history(selectedAgent)
      .then(({ data }) => {
        const done = data.filter((s) => s.status === 'completed')
          .sort((a, b) => new Date(b.completed_at) - new Date(a.completed_at))
        setScans(done)
        if (done.length) setSelectedScan(done[0].id)
        else { setSelectedScan(''); setFindings([]) }
      })
      .catch((ex) => setError(ex.response?.data?.detail || 'Failed to load history.'))
      .finally(() => setScanLoading(false))
  }, [selectedAgent])

  useEffect(() => {
    if (!selectedScan) { setFindings([]); return }
    setScanLoading(true)
    scansApi.findings(selectedScan)
      .then(({ data }) => setFindings(data))
      .catch((ex) => setError(ex.response?.data?.detail || 'Failed to load findings.'))
      .finally(() => setScanLoading(false))
  }, [selectedScan])

  // Group findings by ASI category
  const grouped = {}
  findings.forEach((f) => {
    const cat = f.category || 'UNKNOWN'
    if (!grouped[cat]) grouped[cat] = []
    grouped[cat].push(f)
  })

  // Sort categories by number of findings (descending)
  const sortedCats = Object.keys(grouped)
    .sort((a, b) => grouped[b].length - grouped[a].length)

  // Coverage — which ASI categories have findings?
  const coveredCount = sortedCats.filter((c) => c.startsWith('ASI')).length
  const totalASI     = 10

  return (
    <>
      {/* ── Header ── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Compliance Mapping</h1>
          <p className="page-subtitle">
            OWASP Agentic Security Initiative · MITRE ATLAS · OWASP LLM Top 10
          </p>
        </div>
        {findings.length > 0 && (
          <div className="text-right">
            <p className="text-2xl font-bold font-mono text-amber-400">
              {coveredCount}/{totalASI}
            </p>
            <p className="text-xs text-gray-500">ASI categories affected</p>
          </div>
        )}
      </div>

      {/* ── Legend ── */}
      <div className="flex gap-3 mb-6 flex-wrap">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20">
          <span className="w-2 h-2 rounded-full bg-blue-500" />
          <span className="text-xs text-blue-400 font-mono">MITRE ATLAS</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20">
          <span className="w-2 h-2 rounded-full bg-amber-500" />
          <span className="text-xs text-amber-400 font-mono">OWASP LLM Top 10</span>
        </div>
      </div>

      {/* ── Selectors ── */}
      <div className="surface-card p-4 mb-6 flex gap-4 flex-wrap items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="input-label">Agent</label>
          <select
            className="input-field"
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value)}
            disabled={agentLoading}
            id="compliance-agent-selector"
          >
            <option value="">— Select an agent —</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="input-label">Scan run</label>
          <select
            className="input-field"
            value={selectedScan}
            onChange={(e) => setSelectedScan(e.target.value)}
            disabled={!selectedAgent || scans.length === 0}
            id="compliance-scan-selector"
          >
            {scans.length === 0
              ? <option value="">No completed scans</option>
              : scans.map((s, i) => (
                  <option key={s.id} value={s.id}>
                    Scan {i + 1} — {new Date(s.completed_at).toLocaleString()}
                  </option>
                ))
            }
          </select>
        </div>
      </div>

      {/* ── Content ── */}
      {!selectedAgent ? (
        <EmptyState
          icon="📋"
          title="Select an agent to view compliance mapping"
          subtitle="Choose an agent and scan run to see findings grouped by OWASP ASI category."
        />
      ) : scanLoading ? (
        <LoadingSpinner message="Loading compliance data…" />
      ) : error ? (
        <ErrorState message={error} />
      ) : sortedCats.length === 0 ? (
        <EmptyState
          icon="✅"
          title="No findings for this scan"
          subtitle="No compliance issues detected."
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <table className="w-full">
            <thead className="bg-[#0d1220]">
              <tr>
                <th className="th">Category</th>
                <th className="th">Name</th>
                <th className="th">Framework IDs</th>
                <th className="th">Severities</th>
                <th className="th text-center">Count</th>
              </tr>
            </thead>
            <tbody>
              {sortedCats.map((cat) => (
                <CategoryRow
                  key={cat}
                  category={cat}
                  findings={grouped[cat]}
                />
              ))}
            </tbody>
          </table>
          <div className="px-5 py-3 border-t border-[#1f2937] bg-[#0d1220]
                          flex items-center gap-3 text-xs text-gray-600">
            <span>Click any row to expand individual findings</span>
            <span className="ml-auto font-mono">{findings.length} total findings</span>
          </div>
        </div>
      )}
    </>
  )
}
