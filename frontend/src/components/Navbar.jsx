import { useState } from 'react'
import { Activity, BookOpen, Cpu, Home, Menu, TrendingUp, X } from 'lucide-react'

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: Activity },
  { id: 'lab', label: 'Model Lab', icon: Cpu },
  { id: 'about', label: 'About', icon: BookOpen },
]

export function Navbar({ activePage, onNavigate, nifty }) {
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleClick = (id) => {
    onNavigate(id)
    setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <header className="sticky top-0 z-50 px-4 pt-4 sm:px-6 lg:px-8">
      <div className="glass-panel-deep mx-auto flex max-w-7xl items-center justify-between rounded-full px-4 py-2.5 sm:px-6">
        {/* Brand */}
        <button
          onClick={() => handleClick('home')}
          className="group flex items-center gap-3 text-left focus:outline-none"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-gold to-clay text-forest-dark shadow-lg transition-transform group-hover:scale-105">
            <TrendingUp className="h-5 w-5 stroke-[2.5]" />
          </div>
          <div>
            <span className="font-display text-lg font-semibold tracking-tight text-sand">
              DrishyaNS<span className="text-gold">/AI</span>
            </span>
            <p className="hidden text-[10px] font-medium uppercase tracking-[0.18em] text-sand/60 sm:block">
              Nifty 50 Intelligence Lab
            </p>
          </div>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 rounded-full border border-sand/15 bg-forest-dark/45 p-1 md:flex">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activePage === id
            return (
              <button
                key={id}
                onClick={() => handleClick(id)}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all ${
                  active
                    ? 'bg-gold text-forest-dark shadow-[0_6px_20px_rgba(244,177,59,0.38)]'
                    : 'text-sand/80 hover:bg-sand/10 hover:text-sand'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            )
          })}
        </nav>

        {/* Live Nifty pill + Mobile menu */}
        <div className="flex items-center gap-2.5">
          {nifty?.latest_close && (
            <button
              onClick={() => handleClick('dashboard')}
              className="glass-pill hidden items-center gap-2 rounded-full px-3.5 py-1.5 text-xs transition hover:border-gold/50 sm:flex"
            >
              <span className="h-2 w-2 rounded-full bg-gold shadow-[0_0_8px_#F4B13B]" />
              <span className="font-medium text-sand/70">NIFTY 50</span>
              <span className="font-mono-num font-semibold text-sand">
                {Number(nifty.latest_close).toLocaleString('en-IN', { maximumFractionDigits: 1 })}
              </span>
              <span
                className={`font-mono-num font-medium ${
                  nifty.day_change_pct >= 0 ? 'text-gold' : 'text-clay'
                }`}
              >
                {nifty.day_change_pct >= 0 ? '+' : ''}
                {nifty.day_change_pct}%
              </span>
            </button>
          )}

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="glass-pill flex h-10 w-10 items-center justify-center rounded-full text-sand md:hidden"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="glass-panel-deep mx-auto mt-2 max-w-7xl rounded-3xl p-3 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activePage === id
              return (
                <button
                  key={id}
                  onClick={() => handleClick(id)}
                  className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition ${
                    active ? 'bg-gold text-forest-dark' : 'text-sand/85 hover:bg-sand/10'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </header>
  )
}
