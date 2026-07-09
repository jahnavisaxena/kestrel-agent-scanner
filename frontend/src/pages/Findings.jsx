import { useState, useEffect, useCallback } from 'react'
import { useSearchParams }  from 'react-router-dom'
import { agentsApi, scansApi } from '../api/client'
import SeverityBadge        from '../components/SeverityBadge'
import LoadingSpinner, { ErrorState, EmptyState } from '../components/LoadingSpinner'

const ALL = 'all'

const SEVERITIES = ['all', 'critical', 'high', 'medium', 'low']
const ASI_CATS   = [
  ALL,'ASI01','ASI02','ASI03','ASI04','ASI05',
  'ASI06','ASI07','ASI08','ASI09','ASI10',
]

// ── Evidence JSON viewer ──────────────────────────────────────────────────────
function EvidenceViewer({ data }) {
  if (!data) return null
  return (
    <pre className="text-xs font-mono text-gray-400 bg-[#0d1220] rounded-lg p-3
                    overflow-x-auto border border-[#1f2937] max-h-48 whitespace-pre-wrap">
      {JSON.stringify(data, null, 2)}
    </pre>
  )
}

// ── Compliance pills ──────────────────────────────────────────────────────────
function CompliancePills({ compliance }) {
  if (!compliance) return null
  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {Object.entries(compliance).map(([k, v]) => (
        <span key={k}
              className="text-[10px] font-mono px-2 py-0.5 rounded-full
                         bg-blue-500/10 text-blue-400 border border-blue-500/20">
          {v}
        </span>
      ))}
    </div>
  )
}

// ── Finding row ───────────────────────────────────────────────────────────────
function FindingRow({ finding }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <tr
        className="tr-hover cursor-pointer"
        onClick={() => setOpen((o) => !o)}
        id={`finding-${finding.id?.slice(0, 8)}`}
      >
        <td className="td w-8 text-center">
          <span className={`text-xs text-gray-500 transition-transform inline-block ${open ? 'rotate-90' : ''}`}>▶</span>
        </td>
        <td className="td"><SeverityBadge severity={finding.severity} /></td>
        <td className="td">
          <span className="text-xs font-mono text-blue-400 bg-blue-500/10
                           px-2 py-0.5 rounded-full border border-blue-500/20">
            {finding.category}
          </span>
        </td>
        <td className="td">
          <span className="text-xs font-mono text-gray-400">{finding.plugin_id}</span>
        </td>
        <td className="td text-gray-200 font-medium text-sm">{finding.title}</td>
      </tr>

      {open && (
        <tr className="bg-[#0d1627] border-t border-[#1a2035] animate-fade-in">
          <td colSpan={5} className="px-6 py-5">
            <div className="space-y-4">
              {/* Description */}
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Description</p>
                <p className="text-sm text-gray-300 leading-relaxed">{finding.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-6">
                {/* Evidence */}
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Evidence</p>
                  <EvidenceViewer data={finding.evidence} />
                </div>
                {/* Remediation */}
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Remediation</p>
                  <p className="text-sm text-gray-300 leading-relaxed">{finding.remediation}</p>
                  <CompliancePills compliance={finding.compliance} />
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function Findings() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initAgent = searchParams.get('agentId') || ''

  const [agents,       setAgents]       = useState([])
  const [selectedAgent, setSelectedAgent] = useState(initAgent)
  const [scans,        setScans]        = useState([])
  const [selectedScan, setSelectedScan] = useState('')
  const [findings,     setFindings]     = useState([])
  const [sevFilter,    setSevFilter]    = useState(ALL)
  const [catFilter,    setCatFilter]    = useState(ALL)
  const [agentLoading, setAgentLoading] = useState(true)
  const [scanLoading,  setScanLoading]  = useState(false)
  const [error,        setError]        = useState(null)

  // Load agent list on mount
  useEffect(() => {
    agentsApi.list()
      .then(({ data }) => setAgents(data))
      .catch(() => {})
      .finally(() => setAgentLoading(false))
  }, [])

  // When agent changes, load its scan history
  useEffect(() => {
    if (!selectedAgent) { setScans([]); setSelectedScan(''); setFindings([]); return }
    setScanLoading(true)
    setError(null)
    agentsApi.history(selectedAgent)
      .then(({ data }) => {
        const completed = data.filter((s) => s.status === 'completed')
          .sort((a, b) => new Date(b.completed_at) - new Date(a.completed_at))
        setScans(completed)
        if (completed.length > 0) {
          setSelectedScan(completed[0].id)
        } else {
          setSelectedScan('')
          setFindings([])
        }
      })
      .catch((ex) => setError(ex.response?.data?.detail || 'Failed to load scan history.'))
      .finally(() => setScanLoading(false))
  }, [selectedAgent])

  // When scan changes, load its findings
  useEffect(() => {
    if (!selectedScan) { setFindings([]); return }
    setScanLoading(true)
    setError(null)
    scansApi.findings(selectedScan)
      .then(({ data }) => setFindings(data))
      .catch((ex) => setError(ex.response?.data?.detail || 'Failed to load findings.'))
      .finally(() => setScanLoading(false))
  }, [selectedScan])

  // Update URL when agent changes
  const handleAgentChange = (e) => {
    const id = e.target.value
    setSelectedAgent(id)
    setSearchParams(id ? { agentId: id } : {})
    setFindings([])
  }

  // Filtered findings
  const filtered = findings.filter((f) => {
    const okSev = sevFilter === ALL || f.severity?.toLowerCase() === sevFilter
    const okCat = catFilter === ALL || f.category === catFilter
    return okSev && okCat
  })

  // Severity count summary
  const counts = { critical: 0, high: 0, medium: 0, low: 0 }
  findings.forEach((f) => {
    const s = f.severity?.toLowerCase()
    if (s in counts) counts[s]++
  })

  return (
    <>
      {/* ── Header ── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Findings</h1>
          <p className="page-subtitle">Vulnerability findings from completed scans</p>
        </div>
        {/* Severity count pills */}
        {findings.length > 0 && (
          <div className="flex gap-2">
            {Object.entries(counts).map(([sev, n]) =>
              n > 0 ? (
                <button key={sev} onClick={() => setSevFilter(sevFilter === sev ? ALL : sev)}>
                  <SeverityBadge severity={sev} />
                  <span className="ml-1 text-xs font-mono text-gray-400">{n}</span>
                </button>
              ) : null
            )}
          </div>
        )}
      </div>

      {/* ── Filter bar ── */}
      <div className="surface-card p-4 mb-6 flex flex-wrap gap-4 items-end">
        {/* Agent selector */}
        <div className="flex-1 min-w-[200px]">
          <label className="input-label">Agent</label>
          <select
            className="input-field"
            value={selectedAgent}
            onChange={handleAgentChange}
            disabled={agentLoading}
            id="agent-selector"
          >
            <option value="">— Select an agent —</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>

        {/* Scan selector */}
        <div className="flex-1 min-w-[200px]">
          <label className="input-label">Scan run</label>
          <select
            className="input-field"
            value={selectedScan}
            onChange={(e) => setSelectedScan(e.target.value)}
            disabled={!selectedAgent || scans.length === 0}
            id="scan-selector"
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

        {/* Severity filter */}
        <div className="min-w-[140px]">
          <label className="input-label">Severity</label>
          <select className="input-field" value={sevFilter}
                  onChange={(e) => setSevFilter(e.target.value)} id="severity-filter">
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>{s === ALL ? 'All severities' : s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>

        {/* Category filter */}
        <div className="min-w-[140px]">
          <label className="input-label">ASI Category</label>
          <select className="input-field" value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)} id="category-filter">
            {ASI_CATS.map((c) => (
              <option key={c} value={c}>{c === ALL ? 'All categories' : c}</option>
            ))}
          </select>
        </div>

        {/* Reset */}
        {(sevFilter !== ALL || catFilter !== ALL) && (
          <button
            className="btn-ghost text-xs self-end mb-0.5"
            onClick={() => { setSevFilter(ALL); setCatFilter(ALL) }}
          >
            Reset filters
          </button>
        )}
      </div>

      {/* ── Content ── */}
      {!selectedAgent ? (
        <EmptyState
          icon="🔍"
          title="Select an agent to view findings"
          subtitle="Choose an agent from the dropdown above, then select a scan run."
        />
      ) : scanLoading ? (
        <LoadingSpinner message="Loading findings…" />
      ) : error ? (
        <ErrorState message={error} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="✅"
          title={findings.length === 0 ? 'No findings for this scan' : 'No findings match current filters'}
          subtitle={findings.length === 0
            ? 'This scan produced no vulnerability findings.'
            : 'Try adjusting the severity or category filters.'}
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-3 border-b border-[#1f2937] flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Showing <span className="text-gray-200 font-medium">{filtered.length}</span> of{' '}
              <span className="text-gray-200 font-medium">{findings.length}</span> findings
            </p>
            <p className="text-xs text-gray-600 font-mono">Click a row to expand evidence</p>
          </div>

          <table className="w-full">
            <thead className="bg-[#0d1220]">
              <tr>
                <th className="th w-8" />
                <th className="th">Severity</th>
                <th className="th">Category</th>
                <th className="th">Plugin</th>
                <th className="th">Finding</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((f) => (
                <FindingRow key={f.id} finding={f} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
