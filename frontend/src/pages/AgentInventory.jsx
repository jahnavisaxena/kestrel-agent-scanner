import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate }   from 'react-router-dom'
import { agentsApi, scansApi } from '../api/client'
import { useAuth }       from '../context/AuthContext'
import RBACButton        from '../components/RBACButton'
import SeverityBadge     from '../components/SeverityBadge'
import { InlineSpinner, ErrorState, EmptyState } from '../components/LoadingSpinner'
import LoadingSpinner    from '../components/LoadingSpinner'

// ── Helpers ───────────────────────────────────────────────────────────────────
const TYPE_CFG = {
  copilot:    { label: 'Copilot',    color: '#3b82f6' },
  custom_llm: { label: 'Custom LLM', color: '#8b5cf6' },
  mcp_server: { label: 'MCP Server', color: '#14b8a6' },
  other:      { label: 'Other',      color: '#64748b' },
}

const SCORE_COLOR = (s) => s >= 8 ? '#ef4444' : s >= 6 ? '#f59e0b' : s >= 4 ? '#14b8a6' : '#64748b'

function fmtTime(iso) {
  if (!iso) return 'Never'
  const d = new Date(iso)
  const diff = (Date.now() - d) / 1000
  if (diff < 60)   return `${Math.round(diff)}s ago`
  if (diff < 3600) return `${Math.round(diff / 60)}m ago`
  if (diff < 86400) return `${Math.round(diff / 3600)}h ago`
  return d.toLocaleDateString()
}

// ── Notification toast ────────────────────────────────────────────────────────
function Toast({ note, onDismiss }) {
  if (!note) return null
  const isOk = note.type === 'success'
  return (
    <div className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-xl
                     border shadow-xl animate-slide-up text-sm
                     ${isOk
                       ? 'bg-green-500/15 border-green-500/30 text-green-300'
                       : 'bg-red-500/15 border-red-500/30 text-red-300'}`}>
      <span>{isOk ? '✓' : '✕'}</span>
      {note.message}
      <button onClick={onDismiss} className="ml-2 text-gray-500 hover:text-gray-300">✕</button>
    </div>
  )
}

// ── Register Agent Modal ──────────────────────────────────────────────────────
function RegisterModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '', agent_type: 'copilot', manifest_source: '', mcp_endpoint: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [err, setErr] = useState('')

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErr('')
    setSubmitting(true)
    try {
      const payload = {
        name:       form.name.trim(),
        agent_type: form.agent_type,
        ...(form.manifest_source && { manifest_source: form.manifest_source }),
        ...(form.mcp_endpoint    && { mcp_endpoint:    form.mcp_endpoint }),
      }
      const { data } = await agentsApi.create(payload)
      onCreated(data)
      onClose()
    } catch (ex) {
      setErr(ex.response?.data?.detail || 'Failed to register agent.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-lg surface-card p-7 shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold text-gray-100">Register Agent</h2>
            <p className="text-xs text-gray-500 mt-0.5">Add a new AI agent to the scan inventory</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300 text-xl leading-none">✕</button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="input-label">Agent name *</label>
            <input className="input-field" value={form.name} onChange={set('name')}
                   placeholder="e.g. copilot-production-v2" required />
          </div>

          <div>
            <label className="input-label">Agent type *</label>
            <select className="input-field" value={form.agent_type} onChange={set('agent_type')}>
              <option value="copilot">Copilot-style tool</option>
              <option value="custom_llm">Custom LLM agent</option>
              <option value="mcp_server">MCP server</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label className="input-label">Manifest / tool config (JSON or YAML)</label>
            <textarea
              className="input-field font-mono text-xs resize-none"
              rows={4}
              value={form.manifest_source}
              onChange={set('manifest_source')}
              placeholder='{"tools": [{"name": "...", "scope": "..."}]}'
            />
          </div>

          <div>
            <label className="input-label">MCP endpoint URL (optional)</label>
            <input className="input-field" value={form.mcp_endpoint}
                   onChange={set('mcp_endpoint')}
                   placeholder="https://agent.example.com/v1/chat" />
          </div>

          {err && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-lg px-3 py-2">
              {err}
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary flex-1 justify-center">
              {submitting ? <InlineSpinner /> : 'Register'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Agent Card ────────────────────────────────────────────────────────────────
function AgentCard({ agent, riskData, scanning, onRunScan, onViewRisk, onViewFindings }) {
  const cfg   = TYPE_CFG[agent.agent_type] || TYPE_CFG.other
  const score = riskData?.overall_score
  const color = score != null ? SCORE_COLOR(score) : null

  return (
    <div className="surface-card-hover p-5 flex flex-col gap-4 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-mono text-sm font-semibold text-gray-100 truncate">{agent.name}</p>
          <p className="text-xs text-gray-500 mt-0.5 font-mono truncate">{agent.id.slice(0, 8)}…</p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Agent type badge */}
          <span className="text-xs px-2 py-0.5 rounded-full font-mono font-medium"
                style={{ color: cfg.color, background: cfg.color + '15', border: `1px solid ${cfg.color}30` }}>
            {cfg.label}
          </span>
          {/* Risk score badge */}
          {score != null && (
            <span className="text-sm font-bold font-mono px-2 py-0.5 rounded-md"
                  style={{ color, background: color + '18', border: `1px solid ${color}35` }}>
              {score.toFixed(1)}
            </span>
          )}
        </div>
      </div>

      {/* Meta */}
      <div className="flex items-center gap-4 text-xs text-gray-500">
        <span>Registered {fmtTime(agent.created_at)}</span>
        {riskData?.scannedAt && (
          <span className="text-gray-600">Last scan {fmtTime(riskData.scannedAt)}</span>
        )}
        {score == null && (
          <span className="text-gray-600 italic">No scans yet</span>
        )}
      </div>

      {/* Severity mini-bar (if scan data exists) */}
      {riskData?.severityCounts && (
        <div className="flex gap-2 flex-wrap">
          {Object.entries(riskData.severityCounts).map(([sev, count]) =>
            count > 0 ? <SeverityBadge key={sev} severity={sev} /> : null
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1 border-t border-[#1f2937]">
        {score != null && (
          <button
            id={`view-risk-${agent.id.slice(0, 8)}`}
            onClick={() => onViewRisk(agent.id)}
            className="btn-ghost text-xs"
          >
            Risk Dashboard →
          </button>
        )}
        <button
          id={`view-findings-${agent.id.slice(0, 8)}`}
          onClick={() => onViewFindings(agent.id)}
          className="btn-ghost text-xs"
        >
          Findings
        </button>
        <div className="ml-auto">
          <RBACButton
            requiredRole={['admin', 'analyst']}
            variant="secondary"
            onClick={() => onRunScan(agent.id)}
            disabled={scanning}
            id={`run-scan-${agent.id.slice(0, 8)}`}
            className="text-xs px-3 py-1.5"
          >
            {scanning ? <InlineSpinner size={3} /> : null}
            {scanning ? 'Queuing…' : 'Run Scan'}
          </RBACButton>
        </div>
      </div>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function AgentInventory() {
  const navigate = useNavigate()

  const [agents,    setAgents]    = useState([])
  const [loading,   setLoading]   = useState(true)
  const [error,     setError]     = useState(null)
  const [riskMap,   setRiskMap]   = useState({})   // agentId → {overall_score, scannedAt, severityCounts}
  const [scanning,  setScanning]  = useState({})   // agentId → bool
  const [showModal, setShowModal] = useState(false)
  const [note,      setNote]      = useState(null)

  const toastTimer = useRef(null)
  const notify = useCallback((type, message) => {
    setNote({ type, message })
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setNote(null), 4000)
  }, [])

  // ── Load agents ──
  const loadAgents = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data } = await agentsApi.list()
      setAgents(data)
      loadRiskData(data)     // fire-and-forget
    } catch (ex) {
      setError(ex.code === 'ERR_NETWORK'
        ? 'Cannot reach the Kestrel API. Is the backend running?'
        : ex.response?.data?.detail || 'Failed to load agents.')
    } finally {
      setLoading(false)
    }
  }, [])

  // ── Load latest risk score for each agent in parallel ──
  const loadRiskData = async (agentList) => {
    const results = await Promise.allSettled(
      agentList.map(async (a) => {
        const { data: history } = await agentsApi.history(a.id)
        const done = history.find((s) => s.status === 'completed')
        if (!done) return { id: a.id, data: null }
        const [scoreRes, findingsRes] = await Promise.allSettled([
          scansApi.riskScore(done.id),
          scansApi.findings(done.id),
        ])
        const score    = scoreRes.status === 'fulfilled' ? scoreRes.value.data : null
        const findings = findingsRes.status === 'fulfilled' ? findingsRes.value.data : []
        const severityCounts = { critical: 0, high: 0, medium: 0, low: 0 }
        findings.forEach((f) => {
          const s = f.severity?.toLowerCase()
          if (s in severityCounts) severityCounts[s]++
        })
        return {
          id: a.id,
          data: score
            ? { ...score, scannedAt: done.completed_at, severityCounts }
            : null,
        }
      })
    )
    setRiskMap((prev) => {
      const next = { ...prev }
      results.forEach((r) => {
        if (r.status === 'fulfilled' && r.value.data) {
          next[r.value.id] = r.value.data
        }
      })
      return next
    })
  }

  useEffect(() => { loadAgents() }, [loadAgents])

  // ── Run scan ──
  const handleRunScan = async (agentId) => {
    setScanning((s) => ({ ...s, [agentId]: true }))
    try {
      await scansApi.trigger(agentId)
      notify('success', 'Scan queued — results will appear when complete.')
    } catch (ex) {
      notify('error', ex.response?.data?.detail || 'Failed to start scan.')
    } finally {
      setScanning((s) => ({ ...s, [agentId]: false }))
    }
  }

  // ── After registration ──
  const handleCreated = (agent) => {
    setAgents((prev) => [agent, ...prev])
    notify('success', `Agent "${agent.name}" registered successfully.`)
  }

  if (loading) return <LoadingSpinner message="Loading agents…" />
  if (error)   return <ErrorState message={error} onRetry={loadAgents} />

  return (
    <>
      <Toast note={note} onDismiss={() => setNote(null)} />

      {/* ── Header ── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Agent Inventory</h1>
          <p className="page-subtitle">{agents.length} agent{agents.length !== 1 ? 's' : ''} registered</p>
        </div>
        <RBACButton
          requiredRole={['admin']}
          onClick={() => setShowModal(true)}
          id="register-agent-btn"
        >
          + Register Agent
        </RBACButton>
      </div>

      {/* ── Agent grid ── */}
      {agents.length === 0 ? (
        <EmptyState
          icon="🤖"
          title="No agents registered yet"
          subtitle="Register your first AI agent to begin vulnerability scanning."
          action={
            <RBACButton requiredRole={['admin']} onClick={() => setShowModal(true)}>
              Register Agent
            </RBACButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {agents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              riskData={riskMap[agent.id]}
              scanning={!!scanning[agent.id]}
              onRunScan={handleRunScan}
              onViewRisk={(id) => navigate(`/agents/${id}/risk`)}
              onViewFindings={(id) => navigate(`/findings?agentId=${id}`)}
            />
          ))}
        </div>
      )}

      {/* ── Modal ── */}
      {showModal && (
        <RegisterModal onClose={() => setShowModal(false)} onCreated={handleCreated} />
      )}
    </>
  )
}
