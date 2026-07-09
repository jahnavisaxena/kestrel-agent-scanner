import { useAuth } from '../context/AuthContext'

/**
 * Role-gated button.
 * Always rendered and visible. If the current user lacks the required role:
 *  • A 🔒 prefix is shown
 *  • The button is disabled (no onClick fired)
 *  • A tooltip explains the required role
 *
 * Props:
 *   requiredRole  string | string[]   e.g. 'admin' or ['admin','analyst']
 *   onClick       function
 *   variant       'primary' | 'secondary' | 'danger'
 *   className     extra Tailwind classes
 *   children      button content
 */
export default function RBACButton({
  requiredRole,
  onClick,
  children,
  className = '',
  variant = 'primary',
  disabled = false,
  ...rest
}) {
  const { user } = useAuth()

  const roles = Array.isArray(requiredRole) ? requiredRole : [requiredRole]
  const hasPermission = user && roles.includes(user.role)
  const isDisabled    = disabled || !hasPermission

  const BASE = {
    primary:   'btn-primary',
    secondary: 'btn-secondary',
    danger:    'btn-danger',
  }[variant] ?? 'btn-primary'

  const label = roles[roles.length - 1]   // e.g. 'analyst' for ['admin','analyst']

  return (
    <div className="tooltip-host inline-flex">
      <button
        type="button"
        disabled={isDisabled}
        onClick={isDisabled ? undefined : onClick}
        className={`${BASE} ${className} ${isDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
        aria-disabled={isDisabled}
        {...rest}
      >
        {!hasPermission && <span aria-hidden="true">🔒</span>}
        {children}
      </button>

      {!hasPermission && (
        <div className="tooltip-text !top-full !bottom-auto !mt-2 !mb-0">
          Requires {label} role
        </div>
      )}
    </div>
  )
}
