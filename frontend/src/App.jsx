import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { Navbar } from './components/Navbar'
import { Footer } from './components/Footer'
import { HomePage } from './pages/Home'
import { DashboardPage } from './pages/Dashboard'
import { ModelLabPage } from './pages/ModelLab'
import { AboutPage } from './pages/About'

export default function App() {
  const [activePage, setActivePage] = useState('home')
  const [overview, setOverview] = useState(null)
  const [stocks, setStocks] = useState([])
  const [niftyHistory, setNiftyHistory] = useState([])
  const [selectedSymbol, setSelectedSymbol] = useState('^NSEI')
  const [backendError, setBackendError] = useState('')

  const refreshGlobal = useCallback(async () => {
    try {
      const [ov, st, hist] = await Promise.all([
        api.getOverview(),
        api.getStocks(),
        api.getHistory('^NSEI', 120).catch(() => ({ data: [] })),
      ])
      setOverview(ov)
      setStocks(st.stocks || [])
      setNiftyHistory(hist.data || [])
      setBackendError('')
    } catch (err) {
      setBackendError(err.message || 'Cannot reach FastAPI backend on port 8000.')
    }
  }, [])

  useEffect(() => {
    refreshGlobal()
  }, [refreshGlobal])

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Ambient Deep Forest + Golden Hour + Terracotta Clay glassmorphism backdrop */}
      <div className="ambient-canvas" aria-hidden="true" />
      <div className="ambient-grid" aria-hidden="true" />
      <div className="orb orb-gold" aria-hidden="true" />
      <div className="orb orb-clay" aria-hidden="true" />

      <Navbar
        activePage={activePage}
        onNavigate={setActivePage}
        nifty={overview?.nifty}
      />

      {backendError && (
        <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-clay/45 bg-clay/15 px-4 py-3 text-sm text-sand backdrop-blur-md">
            <strong className="text-clay">Backend connection note:</strong> {backendError}{' '}
            Make sure the FastAPI server is running (`uvicorn backend.main:app --port 8000`).
          </div>
        </div>
      )}

      <main className="flex-1">
        {activePage === 'home' && (
          <HomePage
            overview={overview}
            niftyHistory={niftyHistory}
            onNavigate={setActivePage}
          />
        )}
        {activePage === 'dashboard' && (
          <DashboardPage
            stocks={stocks}
            selectedSymbol={selectedSymbol}
            onSelectSymbol={setSelectedSymbol}
            onGlobalRefresh={refreshGlobal}
          />
        )}
        {activePage === 'lab' && (
          <ModelLabPage
            stocks={stocks}
            selectedSymbol={selectedSymbol}
            onSelectSymbol={setSelectedSymbol}
            onGlobalRefresh={refreshGlobal}
          />
        )}
        {activePage === 'about' && <AboutPage />}
      </main>

      <Footer onNavigate={setActivePage} />
    </div>
  )
}
