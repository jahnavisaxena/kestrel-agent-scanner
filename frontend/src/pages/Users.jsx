import { useState, useEffect } from 'react'
import { usersApi } from '../api/client'
import LoadingSpinner, { ErrorState, EmptyState } from '../components/LoadingSpinner'

const ROLE_CFG = {
  admin:   { label: 'Admin',   color: '#3b82f6' },
  analyst: { label: 'Analyst', color: '#14b8a6' },
  viewer:  { label: 'Viewer',  color: '#64748b' },
}

function RoleBadge({ role }) {
  const cfg = ROLE_CFG[role] || { label: role, color: '#6b7280' }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold"
          style={{ color: cfg.color, background: cfg.color + '15', border: `1px solid ${cfg.color}30` }}>
      {cfg.label}
    </span>
  )
}

export default function Users() {
  const [users,   setUsers]   = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  useEffect(() => {
    usersApi.list()
      .then(({ data }) => setUsers(data))
      .catch((ex) =>
        setError(ex.code === 'ERR_NETWORK'
          ? 'Cannot reach the Kestrel API. Is the backend running?'
          : ex.response?.data?.detail || 'Failed to load users.')
      )
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingSpinner message="Loading users…" />
  if (error)   return <ErrorState message={error} />

  const roleCounts = { admin: 0, analyst: 0, viewer: 0 }
  users.forEach((u) => { if (u.role in roleCounts) roleCounts[u.role]++ })

  return (
    <>
      {/* ── Header ── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Users</h1>
          <p className="page-subtitle">{users.length} user{users.length !== 1 ? 's' : ''} in the system</p>
        </div>
        <div className="flex gap-3">
          {Object.entries(roleCounts).map(([role, count]) =>
            count > 0 ? (
              <div key={role} className="text-center">
                <p className="text-lg font-bold font-mono"
                   style={{ color: ROLE_CFG[role]?.color }}>
                  {count}
                </p>
                <p className="text-[10px] text-gray-500 capitalize">{role}s</p>
              </div>
            ) : null
          )}
        </div>
      </div>

      {/* ── RBAC notice ── */}
      <div className="mb-6 flex items-start gap-2.5 px-4 py-3 rounded-xl
                      bg-blue-500/8 border border-blue-500/20">
        <svg className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
        </svg>
        <div>
          <p className="text-xs font-medium text-blue-300">RBAC Roles</p>
          <p className="text-xs text-blue-400/70 mt-0.5">
            <strong>Admin</strong> — Full access including user management and all plugin controls.{' '}
            <strong>Analyst</strong> — Can trigger scans and use Plugin Manager.{' '}
            <strong>Viewer</strong> — Read-only access to findings and dashboards.
          </p>
        </div>
      </div>

      {/* ── Table ── */}
      {users.length === 0 ? (
        <EmptyState icon="👥" title="No users found" />
      ) : (
        <div className="surface-card overflow-hidden">
          <table className="w-full">
            <thead className="bg-[#0d1220]">
              <tr>
                <th className="th">User</th>
                <th className="th">Role</th>
                <th className="th">User ID</th>
                <th className="th">Permissions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user, idx) => (
                <tr key={user.id || idx} className="tr-hover" id={`user-row-${idx}`}>
                  {/* Email + avatar */}
                  <td className="td">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 font-mono text-xs font-bold"
                           style={{
                             background: (ROLE_CFG[user.role]?.color || '#3b82f6') + '20',
                             color: ROLE_CFG[user.role]?.color || '#3b82f6',
                           }}>
                        {user.email?.substring(0, 2).toUpperCase()}
                      </div>
                      <span className="text-sm text-gray-200 font-medium">{user.email}</span>
                    </div>
                  </td>

                  {/* Role badge */}
                  <td className="td"><RoleBadge role={user.role} /></td>

                  {/* User ID */}
                  <td className="td">
                    <span className="font-mono text-xs text-gray-500">
                      {user.id ? user.id.slice(0, 8) + '…' : '—'}
                    </span>
                  </td>

                  {/* Permission summary */}
                  <td className="td">
                    <div className="flex flex-wrap gap-1">
                      {user.role === 'admin' && (
                        <>
                          <span className="perm-pill bg-blue-500/10 text-blue-400 border-blue-500/20">
                            all scans
                          </span>
                          <span className="perm-pill bg-blue-500/10 text-blue-400 border-blue-500/20">
                            user mgmt
                          </span>
                        </>
                      )}
                      {(user.role === 'admin' || user.role === 'analyst') && (
                        <span className="perm-pill bg-teal-500/10 text-teal-400 border-teal-500/20">
                          trigger scans
                        </span>
                      )}
                      <span className="perm-pill bg-gray-500/10 text-gray-400 border-gray-500/20">
                        view findings
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
