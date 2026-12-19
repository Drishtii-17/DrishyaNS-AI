import { AlertTriangle, Database, TrendingUp } from 'lucide-react'

export function Footer({ onNavigate }) {
  return (
    <footer className="mt-20 px-4 pb-8 sm:px-6 lg:px-8">
      <div className="glass-panel-deep mx-auto max-w-7xl rounded-3xl p-6 sm:p-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-gold to-clay text-forest-dark">
                <TrendingUp className="h-4 w-4 stroke-[2.5]" />
              </div>
              <span className="font-display text-lg font-semibold text-sand">
                DrishyaNS<span className="text-gold">/AI</span>
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-sand/70">
              An academic AI/ML laboratory forecasting Nifty 50 index and constituent stocks using Ridge Regression, Random Forest, XGBoost, and stacked LSTM neural networks.
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Explore Project
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                { id: 'home', label: 'Home' },
                { id: 'dashboard', label: 'Prediction Dashboard' },
                { id: 'lab', label: 'Model Lab' },
                { id: 'about', label: 'About & Methodology' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    onNavigate(item.id)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className="glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-sand/85 transition hover:border-gold/50 hover:text-gold"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-sand/60">
              <Database className="h-3.5 w-3.5 text-gold" />
              <span>React + Tailwind + FastAPI + SQLite + TensorFlow + XGBoost</span>
            </div>
          </div>

          <div className="rounded-2xl border border-clay/30 bg-clay/10 p-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
              <p className="text-xs leading-relaxed text-sand/80">
                <strong className="text-clay">Educational Disclaimer:</strong> All forecasts, indicators, and model metrics are generated purely for college research and demonstration. They do not constitute financial or investment advice.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-sand/12 pt-5 text-xs text-sand/55">
          <span>DrishyaNS/AI · Nifty 50 AI/ML College Project</span>
          <div className="flex items-center gap-2">
            <span>Palette:</span>
            <span className="h-3.5 w-3.5 rounded-full border border-sand/40 bg-forest" title="Deep Forest #0F3D3A" />
            <span className="h-3.5 w-3.5 rounded-full border border-sand/40 bg-gold" title="Golden Hour #F4B13B" />
            <span className="h-3.5 w-3.5 rounded-full border border-sand/40 bg-clay" title="Terracotta Clay #E0745E" />
            <span className="h-3.5 w-3.5 rounded-full border border-sand/40 bg-sand" title="Warm Sand #F2E6D6" />
          </div>
        </div>
      </div>
    </footer>
  )
}
