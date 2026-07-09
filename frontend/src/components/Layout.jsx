import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'

export default function Layout() {
  return (
    <div className="flex h-full min-h-screen bg-[#0a0e1a]">
      <Sidebar />
      {/* Offset main content by the fixed sidebar width (w-60 = 240px) */}
      <main className="flex-1 ml-60 min-h-screen overflow-auto">
        <div className="max-w-7xl mx-auto px-8 py-8 animate-fade-in">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
