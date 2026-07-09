import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { authApi } from '../api/client'

const DEMO = [
  { email: 'admin@kestrel.local',   password: 'kestrel-admin',   role: 'Admin',   color: 'text-blue-400' },
  { email: 'analyst@kestrel.local', password: 'kestrel-analyst', role: 'Analyst', color: 'text-teal-400' },
  { email: 'viewer@kestrel.local',  password: 'kestrel-viewer',  role: 'Viewer',  color: 'text-gray-400' },
]

export default function Login() {
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)
  const { login } = useAuth()
  const navigate  = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await authApi.login(email, password)
      login(data.access_token)
      navigate('/agents', { replace: true })
    } catch (err) {
      if (err.code === 'ERR_NETWORK') {
        setError('Cannot reach Kestrel API — ensure the backend is running on port 8000.')
      } else {
        setError(err.response?.data?.detail || 'Invalid credentials. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0e1a] flex items-center justify-center p-4 relative overflow-hidden">
      {/* ── Dot-grid background ── */}
      <div
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(59,130,246,0.08) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />
      {/* ── Glow orbs ── */}
      <div className="absolute -top-48 -right-48 w-96 h-96 bg-blue-600/8 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-48 -left-48 w-96 h-96 bg-blue-900/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md animate-slide-up">
        {/* ── Logo ── */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl
                          bg-blue-600/20 border border-blue-500/30 mb-4
                          shadow-[0_0_40px_rgba(59,130,246,0.15)]">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8 text-blue-400">
              <path d="M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold font-mono text-white tracking-[0.2em]">KESTREL</h1>
          <p className="text-xs text-gray-500 mt-2 tracking-wider uppercase">
            AI Agent Vulnerability Scanner
          </p>
        </div>

        {/* ── Card ── */}
        <div className="bg-[#111827]/90 backdrop-blur-md border border-[#1f2937] rounded-2xl p-8
                        shadow-[0_0_80px_rgba(0,0,0,0.5)]">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="input-label">Email address</label>
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@kestrel.local"
                className="input-field"
                required
                autoFocus
                autoComplete="email"
              />
            </div>

            <div>
              <label className="input-label">Password</label>
              <input
                type="password"
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="input-field"
                required
                autoComplete="current-password"
              />
            </div>

            {/* Error banner */}
            {error && (
              <div className="flex items-start gap-2.5 px-3 py-2.5
                              bg-red-500/10 border border-red-500/25 rounded-lg
                              animate-fade-in">
                <svg className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <p className="text-sm text-red-400 leading-snug">{error}</p>
              </div>
            )}

            <button
              type="submit"
              id="sign-in-btn"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500
                         text-white font-semibold text-sm tracking-wide
                         transition-all duration-200 disabled:opacity-50
                         flex items-center justify-center gap-2
                         shadow-[0_0_20px_rgba(59,130,246,0.25)]
                         hover:shadow-[0_0_30px_rgba(59,130,246,0.35)]"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Authenticating…
                </>
              ) : (
                'Sign in →'
              )}
            </button>
          </form>

          {/* ── Demo credentials ── */}
          <div className="mt-6 pt-5 border-t border-[#1f2937]">
            <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-widest text-center mb-3">
              Demo credentials
            </p>
            <div className="space-y-1.5">
              {DEMO.map((d) => (
                <button
                  key={d.role}
                  type="button"
                  id={`demo-${d.role.toLowerCase()}`}
                  onClick={() => { setEmail(d.email); setPassword(d.password) }}
                  className="w-full text-left px-3 py-2 rounded-lg
                             bg-[#0d1220] border border-[#1f2937]
                             hover:border-[#374151] transition-colors duration-150"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-gray-400">{d.email}</span>
                    <span className={`text-xs font-semibold ${d.color}`}>{d.role}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-[10px] text-gray-700 mt-6 tracking-wide">
          OWASP ASI · MITRE ATLAS · OWASP LLM Top 10 · Kestrel v0.1.0
        </p>
      </div>
    </div>
  )
}
