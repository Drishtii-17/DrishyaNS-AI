import { motion } from 'framer-motion'
import {
  ArrowRight,
  BookOpen,
  Brain,
  Database,
  Globe2,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { GlassCard, StatCard } from '../components/GlassCard'
import { MiniSparkChart } from '../components/Charts'
import { formatINR } from '../api'

export function HomePage({ overview, niftyHistory, onNavigate }) {
  const nifty = overview?.nifty
  const best = overview?.best_model
  const macros = overview?.macro_snapshot || []
  const dbStats = overview?.db_stats
  const isUp = (nifty?.day_change_pct ?? 0) >= 0

  return (
    <div className="mx-auto max-w-7xl space-y-16 px-4 pb-6 pt-8 sm:px-6 lg:px-8">
      {/* HERO */}
      <section className="grid items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium text-gold"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Fast Response, Accurate Results, Reliable Predictions</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.55 }}
            className="font-display mt-6 text-4xl font-semibold leading-[1.08] tracking-tight text-sand sm:text-5xl lg:text-[3.75rem]"
          >
            Decoding the <span className="text-gold italic">Nifty 50</span> with Machine Learning &amp; Deep Sequences
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16, duration: 0.55 }}
            className="mt-5 max-w-2xl text-base leading-relaxed text-sand/78 sm:text-lg"
          >
            <strong className="text-sand">DrishyaNS/AI</strong> pairs 5 years of Indian equity data, 32 technical and global macro features, and four predictive architectures — <span className="text-gold">Ridge</span>, <span className="text-sand">Random Forest</span>, <span className="text-clay">XGBoost</span>, and <span className="text-gold">LSTM</span> — persisted in SQLite with strict leak-free time-series validation.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24 }}
            className="mt-8 flex flex-wrap items-center gap-3.5"
          >
            <button
              onClick={() => onNavigate('dashboard')}
              className="group inline-flex items-center gap-2.5 rounded-full bg-gold px-6 py-3.5 text-sm font-semibold text-forest-dark shadow-[0_14px_34px_rgba(244,177,59,0.38)] transition hover:-translate-y-0.5 hover:brightness-105"
            >
              Open Live Dashboard
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>

            <button
              onClick={() => onNavigate('about')}
              className="glass-panel inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium text-sand transition hover:-translate-y-0.5 hover:border-gold/50"
            >
              <BookOpen className="h-4 w-4 text-gold" />
              Understand the Project
            </button>
          </motion.div>

          {/* Compact highlights */}
          <div className="mt-9 flex flex-wrap gap-6 text-xs text-sand/65">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-gold" />
              <span>Chronological 80/20 Split</span>
            </div>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-clay" />
              <span>SQLite Local Persistence</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-sand" />
              <span>India VIX · USD/INR · S&amp;P 500</span>
            </div>
          </div>
        </div>

        {/* Hero Glass Showcase Card */}
        <div className="lg:col-span-5">
          <GlassCard deep className="relative overflow-hidden p-6 sm:p-7" delay={0.14}>
            <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-gold/25 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-10 -left-10 h-36 w-36 rounded-full bg-clay/25 blur-3xl" />

            <div className="relative">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">
                    Benchmark Snapshot
                  </span>
                  <h2 className="font-display mt-1 text-2xl font-semibold text-sand">
                    NIFTY 50 Index
                  </h2>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 font-mono-num text-xs font-semibold ${isUp
                      ? 'border-gold/40 bg-gold/18 text-gold'
                      : 'border-clay/40 bg-clay/18 text-clay'
                    }`}
                >
                  {isUp ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                  {isUp ? '+' : ''}
                  {nifty?.day_change_pct ?? 0}%
                </span>
              </div>

              <div className="mt-4 flex items-baseline gap-3">
                <span className="font-mono-num text-4xl font-semibold tracking-tight text-sand">
                  {formatINR(nifty?.latest_close, '^NSEI')}
                </span>
                <span className="text-xs text-sand/55">
                  {nifty?.latest_date ? `as of ${nifty.latest_date}` : 'Syncing…'}
                </span>
              </div>

              <div className="mt-4 rounded-2xl border border-sand/12 bg-forest-dark/45 p-2">
                <MiniSparkChart data={niftyHistory?.slice(-60) || []} color="#F4B13B" height={150} />
              </div>

              {best && (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-gold/25 bg-gold/10 p-3.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold">
                      Top Model
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold text-sand">
                      {best.model_name.replace(' Neural Network', '')}
                    </p>
                    <p className="font-mono-num mt-0.5 text-xs text-sand/70">
                      MAPE: {best.mape}%
                    </p>
                  </div>
                  <div className="rounded-2xl border border-clay/25 bg-clay/10 p-3.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-clay">
                      Next Session Est.
                    </p>
                    <p className="font-mono-num mt-1 text-sm font-semibold text-sand">
                      {formatINR(best.next_forecast?.predicted_close, '^NSEI')}
                    </p>
                    <p className="font-mono-num mt-0.5 text-xs text-sand/70">
                      Dir. Acc: {best.directional_accuracy}%
                    </p>
                  </div>
                </div>
              )}
            </div>
          </GlassCard>
        </div>
      </section>

      {/* KPI STRIP */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Tracked Equities"
          value={overview?.stocks_count ?? 11}
          sub="Nifty 50 + top sector leaders"
          icon={Layers}
          accent="gold"
          delay={0.05}
        />
        <StatCard
          label="Engineered Features"
          value={overview?.feature_count ?? 32}
          sub="Technical, macro & cyclical"
          icon={Sparkles}
          accent="clay"
          delay={0.1}
        />
        <StatCard
          label="Model Families"
          value="4 + 1"
          sub="Ridge, RF, XGBoost, LSTM + Baseline"
          icon={Brain}
          accent="sand"
          delay={0.15}
        />
        <StatCard
          label="SQLite Cached Rows"
          value={dbStats ? (dbStats.ohlcv_rows + dbStats.macro_rows).toLocaleString('en-IN') : '—'}
          sub={`${dbStats?.model_runs ?? 0} saved training runs`}
          icon={Database}
          accent="gold"
          delay={0.2}
        />
      </section>

      {/* HOW IT WORKS */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
              Pipeline Overview
            </p>
            <h2 className="font-display mt-1.5 text-3xl font-semibold text-sand">
              From raw market ticks to explainable forecasts
            </h2>
          </div>
          <button
            onClick={() => onNavigate('about')}
            className="text-sm font-medium text-gold transition hover:underline"
          >
            Read full methodology →
          </button>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Free Data & SQLite Caching',
              body: 'Pulls 5 years of NSE prices (^NSEI & blue-chips) plus India VIX, USD/INR, S&P 500, Gold & Crude via yfinance and stores everything locally in SQLite so your demo works reliably.',
              accent: 'text-gold border-gold/30 bg-gold/12',
            },
            {
              step: '02',
              title: 'Stationary Feature Engineering',
              body: 'Transforms raw prices into 32 scale-invariant signals — return lags, SMA/EMA distance, RSI-14, MACD, Bollinger Band position, ATR volatility, and timezone-safe global macro changes.',
              accent: 'text-clay border-clay/30 bg-clay/12',
            },
            {
              step: '03',
              title: 'Multi-Model Return Prediction',
              body: 'Predicts next-day percentage returns instead of raw prices to eliminate tree-extrapolation bias, compares 4 AI/ML models against a Naive baseline, and generates 5-day forecasts.',
              accent: 'text-sand border-sand/30 bg-sand/12',
            },
          ].map((card, i) => (
            <GlassCard key={card.step} className="p-6" delay={0.08 * i} hover>
              <span
                className={`font-mono-num inline-flex h-10 w-10 items-center justify-center rounded-2xl border text-sm font-semibold ${card.accent}`}
              >
                {card.step}
              </span>
              <h3 className="font-display mt-5 text-xl font-semibold text-sand">
                {card.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-sand/74">
                {card.body}
              </p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* MACRO SIGNALS BAR */}
      {macros.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-sand">
              Global &amp; Indian Macro Signals
            </h2>
            <span className="text-xs text-sand/60">Auto-aligned without lookahead bias</span>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            {macros.map((m) => {
              const up = (m.change_pct ?? 0) >= 0
              return (
                <GlassCard key={m.macro_key} className="p-4" hover>
                  <p className="truncate text-[11px] font-medium uppercase tracking-[0.12em] text-sand/60">
                    {m.name}
                  </p>
                  <p className="font-mono-num mt-1.5 text-xl font-semibold text-sand">
                    {m.latest_value !== null ? m.latest_value.toLocaleString('en-IN') : '—'}
                  </p>
                  <p
                    className={`font-mono-num mt-1 text-xs font-medium ${up ? 'text-gold' : 'text-clay'
                      }`}
                  >
                    {up ? '+' : ''}
                    {m.change_pct ?? 0}% <span className="text-sand/45">prev close</span>
                  </p>
                </GlassCard>
              )
            })}
          </div>
        </section>
      )}

      {/* WARM SAND CONTRAST CALLOUT */}
      <section>
        <div className="glass-sand flex flex-col items-start justify-between gap-6 rounded-[2rem] p-7 sm:flex-row sm:items-center sm:p-10">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-clay">
              Ready for Presentation &amp; Viva
            </p>
            <h2 className="font-display mt-2 text-2xl font-semibold text-forest sm:text-3xl">
              Explore live predictions, retrain models, or inspect the SQLite schema.
            </h2>
            <p className="mt-2 text-sm text-forest/80">
              Every chart, metric, and database table updates dynamically from your local FastAPI backend.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => onNavigate('lab')}
              className="rounded-full bg-forest px-6 py-3 text-sm font-semibold text-sand shadow-lg transition hover:-translate-y-0.5 hover:bg-forest-dark"
            >
              Open Model Lab
            </button>
            <button
              onClick={() => onNavigate('dashboard')}
              className="rounded-full border border-forest/25 bg-clay px-6 py-3 text-sm font-semibold text-sand shadow-lg transition hover:-translate-y-0.5 hover:brightness-105"
            >
              Explore Stocks
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
