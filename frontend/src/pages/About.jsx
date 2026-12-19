import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Database,
  GitBranch,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { api } from '../api'
import { GlassCard } from '../components/GlassCard'

const MODELS_GUIDE = [
  {
    name: 'Ridge Regression',
    type: 'Linear ML · L2 Regularized',
    color: 'border-sand/30 bg-sand/10 text-sand',
    desc: 'Fits a linear relationship between 32 standardized features and next-day return while applying L2 penalty to shrink noisy weights.',
    strength: 'Fast, interpretable baseline that resists overfitting on correlated technical indicators.',
  },
  {
    name: 'Random Forest',
    type: 'Ensemble ML · Bagging',
    color: 'border-sand/35 bg-sand/12 text-sand',
    desc: 'Trains 220 independent decision trees on random subsets of data and averages their return predictions.',
    strength: 'Handles non-linear interactions (e.g., high RSI + spiking India VIX) without scaling.',
  },
  {
    name: 'XGBoost',
    type: 'Ensemble ML · Gradient Boosting',
    color: 'border-clay/40 bg-clay/15 text-clay',
    desc: 'Builds trees sequentially where each tree corrects errors made by previous trees, regularized with L2 lambda and subsampling.',
    strength: 'Industry favorite for structured tabular financial features with strong feature importance rankings.',
  },
  {
    name: 'LSTM Neural Network',
    type: 'Deep Learning · Recurrent (RNN)',
    color: 'border-gold/45 bg-gold/15 text-gold',
    desc: 'Reads a sliding 30-day multi-feature sequence window using memory cells (forget, input, output gates) trained with Huber loss.',
    strength: 'Captures sequential momentum and multi-week temporal regimes that single-row models cannot see.',
  },
]

export function AboutPage() {
  const [dbInfo, setDbInfo] = useState(null)
  const [features, setFeatures] = useState([])

  useEffect(() => {
    Promise.all([api.getDbInfo(), api.getFeatures()])
      .then(([d, f]) => {
        setDbInfo(d)
        setFeatures(f.features || [])
      })
      .catch(() => {})
  }, [])

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 pt-8 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="grid items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
            About This Project
          </p>
          <h1 className="font-display mt-2 text-4xl font-semibold leading-tight text-sand sm:text-5xl">
            How <span className="text-gold italic">DrishyaNS/AI</span> predicts Nifty 50 movements responsibly
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-sand/78">
            Built as an end-to-end college AI/ML capstone, DrishyaNS/AI combines real Indian equity data, sound quantitative feature engineering, classical machine learning, deep learning (LSTM), SQLite persistence, and a modern glassmorphic React dashboard — powered 100% by free open-source tools with zero paid API keys.
          </p>
        </div>

        <div className="lg:col-span-4">
          <div className="glass-sand rounded-3xl p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-clay">
              Design Palette
            </p>
            <h2 className="font-display mt-1 text-xl font-semibold text-forest">
              Exact Color Tokens
            </h2>
            <div className="mt-4 space-y-2.5">
              {[
                { name: 'Deep Forest', hex: '#0F3D3A', cls: 'bg-forest' },
                { name: 'Golden Hour', hex: '#F4B13B', cls: 'bg-gold' },
                { name: 'Terracotta Clay', hex: '#E0745E', cls: 'bg-clay' },
                { name: 'Warm Sand', hex: '#F2E6D6', cls: 'bg-sand border border-forest/25' },
              ].map((c) => (
                <div key={c.hex} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <span className={`h-6 w-6 rounded-lg shadow-sm ${c.cls}`} />
                    <span className="font-semibold text-forest">{c.name}</span>
                  </div>
                  <span className="font-mono-num text-forest/75">{c.hex}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Why Return Prediction + Leak-Free Validation */}
      <section className="grid gap-6 md:grid-cols-2">
        <GlassCard deep className="p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-gold/40 bg-gold/18 text-gold">
            <Sparkles className="h-5 w-5" />
          </div>
          <h2 className="font-display mt-4 text-2xl font-semibold text-sand">
            Why predict returns instead of raw price?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-sand/76">
            Stock indices like the Nifty 50 are <strong className="text-sand">non-stationary</strong> — they trend to new all-time highs over years. Tree models like Random Forest and XGBoost <strong className="text-gold">cannot extrapolate beyond prices seen in training</strong>, so predicting raw price produces flat, misleading lines.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-sand/76">
            Instead, DrishyaNS/AI predicts <strong className="text-sand">next-day percentage return</strong> (`(Closeₜ₊₁ / Closeₜ) - 1`) and reconstructs price as `Closeₜ × (1 + r̂)`. That makes the problem stationary and statistically honest!
          </p>
        </GlassCard>

        <GlassCard deep className="p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-clay/40 bg-clay/18 text-clay">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h2 className="font-display mt-4 text-2xl font-semibold text-sand">
            Preventing Data Leakage
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm text-sand/78">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <span><strong>Chronological Split:</strong> Oldest 80% trains the model; newest 20% tests it — never shuffled.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <span><strong>Train-Only Scaling:</strong> `StandardScaler` fits strictly on training data before transforming test rows.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <span><strong>Global Timezone Lag:</strong> US/global macro feeds (S&amp;P 500, Gold, Crude) are lagged by 1 trading session and forward-filled only.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <span><strong>Naive Baseline Check:</strong> Every model is compared against the random-walk persistence benchmark (today = tomorrow).</span>
            </li>
          </ul>
        </GlassCard>
      </section>

      {/* Architecture Flow */}
      <section className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
            System Architecture
          </p>
          <h2 className="font-display mt-1 text-3xl font-semibold text-sand">
            Full-Stack Data Flow
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-5">
          {[
            { icon: GitBranch, title: 'Yahoo Finance', desc: 'yfinance (Free, 0 keys) · NSE + 5 macro tickers' },
            { icon: Database, title: 'SQLite Cache', desc: 'Local WAL DB stores OHLCV, runs, forecasts & watchlist' },
            { icon: Layers, title: 'Feature Engine', desc: '32 stationary technical, macro & cyclical features' },
            { icon: Brain, title: 'ML + LSTM Core', desc: 'Ridge, RF, XGBoost & TensorFlow/Keras LSTM' },
            { icon: Sparkles, title: 'React Glass UI', desc: 'FastAPI REST -> Vite + Tailwind + Recharts' },
          ].map((step, i) => (
            <GlassCard key={step.title} className="relative p-5 text-center" delay={0.05 * i}>
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-gold/35 bg-gold/15 text-gold">
                <step.icon className="h-5 w-5" />
              </div>
              <h3 className="font-display mt-3 text-base font-semibold text-sand">{step.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-sand/68">{step.desc}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* 4 Models Explained */}
      <section className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-clay">
            Model Zoo
          </p>
          <h2 className="font-display mt-1 text-3xl font-semibold text-sand">
            Four Architectures Compared Side by Side
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {MODELS_GUIDE.map((m) => (
            <GlassCard key={m.name} className="p-6" hover>
              <span className={`inline-block rounded-full border px-3 py-1 text-[11px] font-semibold ${m.color}`}>
                {m.type}
              </span>
              <h3 className="font-display mt-3 text-2xl font-semibold text-sand">{m.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-sand/76">{m.desc}</p>
              <p className="mt-3 rounded-2xl border border-sand/12 bg-forest-dark/45 px-3.5 py-2.5 text-xs text-sand/85">
                <strong className="text-gold">Why it matters:</strong> {m.strength}
              </p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* Live SQLite Schema Explorer */}
      {dbInfo && (
        <GlassCard deep className="p-6 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                Live Database Overview
              </p>
              <h2 className="font-display mt-1 text-2xl font-semibold text-sand">
                SQLite Schema ({dbInfo.stats?.db_path} · {dbInfo.stats?.db_size_kb} KB)
              </h2>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="glass-pill rounded-full px-3 py-1 text-sand/85">
                OHLCV: <strong className="font-mono-num text-gold">{dbInfo.stats?.ohlcv_rows?.toLocaleString('en-IN')}</strong>
              </span>
              <span className="glass-pill rounded-full px-3 py-1 text-sand/85">
                Macro: <strong className="font-mono-num text-gold">{dbInfo.stats?.macro_rows?.toLocaleString('en-IN')}</strong>
              </span>
              <span className="glass-pill rounded-full px-3 py-1 text-sand/85">
                Runs: <strong className="font-mono-num text-clay">{dbInfo.stats?.model_runs}</strong>
              </span>
            </div>
          </div>

          <div className="mt-6 grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {dbInfo.tables.map((t) => (
              <div
                key={t.name}
                className="rounded-2xl border border-sand/15 bg-forest-dark/50 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-semibold text-gold">{t.name}</span>
                  <span className="text-[10px] text-sand/50">{t.key}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-sand/72">{t.purpose}</p>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* Feature List */}
      {features.length > 0 && (
        <GlassCard className="p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
            Feature Matrix
          </p>
          <h2 className="font-display mt-1 text-2xl font-semibold text-sand">
            All {features.length} Engineered Input Features
          </h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {features.map((f) => (
              <span
                key={f}
                className="font-mono-num glass-pill rounded-full px-3 py-1 text-[11px] text-sand/85"
              >
                {f}
              </span>
            ))}
          </div>
        </GlassCard>
      )}

      {/* Limitations & Academic Disclaimer */}
      <div className="rounded-3xl border border-clay/40 bg-clay/12 p-6 backdrop-blur-md">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-clay" />
          <div>
            <h2 className="font-display text-xl font-semibold text-sand">
              Known Limitations &amp; Academic Honesty
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-sand/80">
              Financial markets are influenced by sudden macro announcements, RBI policy changes, earnings surprises, geopolitical shocks, and investor sentiment not captured in historical prices alone. Consequently, this project is intended strictly for <strong>educational exploration, time-series modeling demonstration, and college evaluation</strong> — never for real-money trading decisions.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
