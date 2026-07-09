import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// ── Heroicons outline paths ───────────────────────────────────────────────────
const IC = {
  agents: 'M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 0v3.75m-16.5-3.75v3.75m16.5 0v3.75C20.25 16.153 16.556 18 12 18s-8.25-1.847-8.25-4.125v-3.75m16.5 0c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125',
  findings: 'M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008z',
  risk: 'M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125z',
  plugins: 'M14.25 6.087c0-.355.186-.676.401-.959.221-.29.349-.634.349-1.003 0-1.036-1.007-1.875-2.25-1.875s-2.25.84-2.25 1.875c0 .369.128.713.349 1.003.215.283.401.604.401.959v0a.64.64 0 0 1-.657.643 48.39 48.39 0 0 1-4.163-.3c.186 1.613.293 3.25.315 4.907a.656.656 0 0 1-.658.663v0c-.355 0-.676-.186-.959-.401a1.647 1.647 0 0 0-1.003-.349c-1.036 0-1.875 1.007-1.875 2.25s.84 2.25 1.875 2.25c.369 0 .713-.128 1.003-.349.283-.215.604-.401.959-.401v0c.31 0 .555.26.532.57a48.039 48.039 0 0 1-.642 5.056c1.518.19 3.058.309 4.616.354a.64.64 0 0 0 .657-.643v0c0-.355-.186-.676-.401-.959a1.647 1.647 0 0 1-.349-1.003c0-1.035 1.008-1.875 2.25-1.875 1.243 0 2.25.84 2.25 1.875 0 .369-.128.713-.349 1.003-.215.283-.4.604-.4.959v0c0 .333.277.599.61.58a48.1 48.1 0 0 0 5.427-.63 48.05 48.05 0 0 0 .582-4.717.532.532 0 0 0-.533-.57v0c-.355 0-.676.186-.959.401-.29.221-.634.349-1.003.349-1.035 0-1.875-1.007-1.875-2.25s.84-2.25 1.875-2.25c.37 0 .713.128 1.003.349.283.215.604.401.959.401v0a.656.656 0 0 0 .658-.663 48.422 48.422 0 0 0-.37-5.36c-1.886.342-3.81.574-5.766.689a.578.578 0 0 1-.61-.58v0z',
  compliance: 'M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25ZM6.75 12h.008v.008H6.75V12Zm0 3h.008v.008H6.75V15Zm0 3h.008v.008H6.75V18z',
  users: 'M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z',
  logout: 'M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15M12 9l-3 3m0 0 3 3m-3-3h12.75',
}

function Icon({ d, size = 'w-5 h-5' }) {
  return (
    <svg className={size} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  )
}

// ── Nav sections ──────────────────────────────────────────────────────────────
const NAV = [
  {
    section: 'MAIN',
    items: [
      { to: '/agents',     label: 'Agent Inventory', icon: 'agents',     roles: null },
      { to: '/findings',   label: 'Findings',        icon: 'findings',   roles: null },
      { to: '/compliance', label: 'Compliance Map',  icon: 'compliance', roles: null },
    ],
  },
  {
    section: 'ANALYSIS',
    items: [
      { to: '/plugins', label: 'Plugin Manager', icon: 'plugins', roles: ['admin', 'analyst'] },
    ],
  },
  {
    section: 'ADMIN',
    items: [
      { to: '/users', label: 'Users', icon: 'users', roles: ['admin'] },
    ],
  },
]

const ROLE_BADGE = {
  admin:   'bg-blue-500/15 text-blue-400 border-blue-500/25',
  analyst: 'bg-teal-500/15 text-teal-400 border-teal-500/25',
  viewer:  'bg-gray-500/15 text-gray-400 border-gray-500/25',
}

export default function Sidebar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const initials = user?.email?.substring(0, 2).toUpperCase() || '??'

  return (
    <aside className="fixed top-0 left-0 h-screen w-60 bg-[#0b0f1d] border-r border-[#1a2035]
                      flex flex-col overflow-y-auto z-40">
      {/* ── Logo ── */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-[#1a2035]">
        <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/30
                        flex items-center justify-center flex-shrink-0">
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-blue-400">
            <path d="M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z" />
          </svg>
        </div>
        <div>
          <p className="text-sm font-bold font-mono text-white tracking-widest">KESTREL</p>
          <p className="text-[10px] text-gray-500 leading-tight">AI Sec Scanner</p>
        </div>
      </div>

      {/* ── Navigation ── */}
      <nav className="flex-1 px-3 py-4 space-y-6">
        {NAV.map(({ section, items }) => (
          <div key={section}>
            <p className="px-3 mb-1.5 text-[10px] font-semibold text-gray-600 uppercase tracking-widest">
              {section}
            </p>
            <ul className="space-y-0.5">
              {items.map((item) => {
                const locked = item.roles && !item.roles.includes(user?.role)
                const requiredRole = item.roles?.[item.roles.length - 1]

                if (locked) {
                  return (
                    <li key={item.to} className="tooltip-host">
                      <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg
                                      text-gray-600 cursor-not-allowed select-none">
                        <Icon d={IC[item.icon]} />
                        <span className="text-sm">{item.label}</span>
                        <span className="ml-auto text-xs">🔒</span>
                      </div>
                      <div className="tooltip-text !bottom-auto !top-full !mt-1 !mb-0">
                        Requires {requiredRole} role
                      </div>
                    </li>
                  )
                }

                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm
                         transition-all duration-150 group
                         ${isActive
                           ? 'bg-blue-500/12 text-blue-400 border border-blue-500/20'
                           : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.04] border border-transparent'
                         }`
                      }
                    >
                      <Icon d={IC[item.icon]} />
                      <span className="font-medium">{item.label}</span>
                    </NavLink>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* ── User info + logout ── */}
      <div className="px-3 py-4 border-t border-[#1a2035]">
        <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg">
          <div className="w-8 h-8 rounded-lg bg-blue-600/30 border border-blue-500/30
                          flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-bold text-blue-300 font-mono">{initials}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-300 truncate">{user?.email}</p>
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border font-mono
                              ${ROLE_BADGE[user?.role] || ROLE_BADGE.viewer}`}>
              {user?.role?.toUpperCase()}
            </span>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="mt-2 w-full flex items-center gap-2 px-3 py-2 rounded-lg
                     text-gray-500 hover:text-gray-300 hover:bg-white/[0.04]
                     text-xs transition-all duration-150"
        >
          <Icon d={IC.logout} size="w-4 h-4" />
          Sign out
        </button>
      </div>
    </aside>
  )
}
