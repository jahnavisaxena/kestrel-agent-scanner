import { createContext, useContext, useState, useEffect } from 'react'
import { jwtDecode } from 'jwt-decode'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  const [loading, setLoading] = useState(true)

  // Restore session from localStorage on mount
  useEffect(() => {
    const token = localStorage.getItem('kestrel_token')
    if (token) {
      try {
        const decoded = jwtDecode(token)
        // Reject expired tokens
        if (decoded.exp * 1000 > Date.now()) {
          setUser({ email: decoded.sub, role: decoded.role, token })
        } else {
          localStorage.removeItem('kestrel_token')
        }
      } catch {
        localStorage.removeItem('kestrel_token')
      }
    }
    setLoading(false)
  }, [])

  /** Store token and update user state after successful login. */
  const login = (token) => {
    localStorage.setItem('kestrel_token', token)
    const decoded = jwtDecode(token)
    setUser({ email: decoded.sub, role: decoded.role, token })
  }

  /** Clear everything and return to unauthenticated state. */
  const logout = () => {
    localStorage.removeItem('kestrel_token')
    setUser(null)
  }

  /**
   * Returns true if the current user has one of the specified roles.
   * Usage: hasRole('admin', 'analyst')
   */
  const hasRole = (...roles) => Boolean(user && roles.includes(user.role))

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>')
  return ctx
}
