/** Full-page loading spinner with optional message. */
export default function LoadingSpinner({ message = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-32 gap-4 animate-fade-in">
      <div className="w-10 h-10 rounded-full border-2 border-[#1f2937] border-t-blue-500 animate-spin" />
      <p className="text-sm text-gray-500">{message}</p>
    </div>
  )
}

/** Inline / row-level spinner (no padding). */
export function InlineSpinner({ size = 4 }) {
  return (
    <span
      className={`inline-block w-${size} h-${size} rounded-full
                  border-2 border-white/20 border-t-white animate-spin`}
    />
  )
}

/** Generic error state with optional retry button. */
export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4 animate-fade-in">
      <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/25
                      flex items-center justify-center text-red-400 text-xl">
        ✕
      </div>
      <div className="text-center">
        <p className="text-sm font-medium text-red-400">Failed to load</p>
        <p className="text-xs text-gray-500 mt-1 max-w-sm">{message}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="btn-secondary text-xs px-3 py-1.5"
        >
          Try again
        </button>
      )}
    </div>
  )
}

/** Empty-state placeholder. */
export function EmptyState({ icon = '📭', title, subtitle, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-3 animate-fade-in">
      <span className="text-4xl">{icon}</span>
      <div className="text-center">
        <p className="text-sm font-medium text-gray-300">{title}</p>
        {subtitle && <p className="text-xs text-gray-500 mt-1 max-w-sm">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
