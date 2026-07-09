import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Layout          from './components/Layout'
import Login           from './pages/Login'
import AgentInventory  from './pages/AgentInventory'
import Findings        from './pages/Findings'
import RiskDashboard   from './pages/RiskDashboard'
import PluginManager   from './pages/PluginManager'
import ComplianceMapping from './pages/ComplianceMapping'
import Users           from './pages/Users'

/** Route guard: redirects unauthenticated users to /login.
 *  If requiredRoles is set, non-matching roles are sent to /agents. */
function ProtectedRoute({ children, requiredRoles }) {
  const { user, loading } = useAuth()
  if (loading) return null
  if (!user) return <Navigate to="/login" replace />
  if (requiredRoles && !requiredRoles.includes(user.role)) {
    return <Navigate to="/agents" replace />
  }
  return children
}

function AppRoutes() {
  const { user, loading } = useAuth()
  if (loading) return null

  return (
    <Routes>
      {/* Public */}
      <Route
        path="/login"
        element={user ? <Navigate to="/agents" replace /> : <Login />}
      />

      {/* Protected shell with sidebar */}
      <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/agents" replace />} />
        <Route path="agents" element={<AgentInventory />} />
        <Route path="agents/:agentId/risk" element={<RiskDashboard />} />
        <Route path="findings" element={<Findings />} />
        <Route
          path="plugins"
          element={
            <ProtectedRoute requiredRoles={['admin', 'analyst']}>
              <PluginManager />
            </ProtectedRoute>
          }
        />
        <Route path="compliance" element={<ComplianceMapping />} />
        <Route
          path="users"
          element={
            <ProtectedRoute requiredRoles={['admin']}>
              <Users />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/agents" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
