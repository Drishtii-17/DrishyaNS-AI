import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  Bookmark,
  BookmarkCheck,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { api, formatINR, modelAccent, shortSymbol } from '../api'
import { GlassCard, StatCard } from '../components/GlassCard'
import {
  ActualVsPredictedChart,
  FeatureImportanceChart,
  PriceIndicatorChart,
  RsiMacdChart,
} from '../components/Charts'

const RANGES = [
  { label: '3M', days: 65 },
  { label: '6M', days: 130 },
  { label: '1Y', days: 250 },
  { label: '2Y', days: 500 },
]

export function DashboardPage({ stocks, selectedSymbol, onSelectSymbol, onGlobalRefresh }) {
  const [rangeDays, setRangeDays] = useState(250)
  const [showSMA, setShowSMA] = useState(true)
  const [showBB, setShowBB] = useState(false)
  const [oscMode, setOscMode] = useState('rsi')

  const [history, setHistory] = useState([])
  const [runs, setRuns] = useState([])
  const [baseline, setBaseline] = useState(null)
  const [activeModelName, setActiveModelName] = useState('')

  const [loading, setLoading] = useState(false)
  const [training, setTraining] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [toast, setToast] = useState('')

  const stockMeta = stocks.find((s) => s.symbol === selectedSymbol)

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 4200)
  }

  const loadStockData = useCallback(async () => {
    setLoading(true)
    try {
      const [h, m] = await Promise.all([
        api.getHistory(selectedSymbol, rangeDays),
        api.getModels(selectedSymbol),
      ])
      setHistory(h.data || [])
      const loadedRuns = m.runs || []
      setRuns(loadedRuns)
      setBaseline(m.baseline || null)
      if (loadedRuns.length) {
        setActiveModelName((prev) =>
          loadedRuns.some((r) => r.model_name === prev) ? prev : loadedRuns[0].model_name
        )
      } else {
        setActiveModelName('')
      }
    } catch (err) {
      showToast(err.message)
    } finally {
      setLoading(false)
    }
  }, [selectedSymbol, rangeDays])

  useEffect(() => {
    loadStockData()
  }, [loadStockData])

  const handleToggleWatchlist = async () => {
    try {
      const res = await api.toggleWatchlist(selectedSymbol, stockMeta?.sector || '')
      showToast(res.in_watchlist ? `${shortSymbol(selectedSymbol)} saved to SQLite watchlist.` : `${shortSymbol(selectedSymbol)} removed from watchlist.`)
      onGlobalRefresh()
    } catch (err) {
      showToast(err.message)
    }
  }

  const handleSync = async () => {
    setSyncing(true)
    try {
      await api.syncData(selectedSymbol, '5y')
      showToast(`Latest ${shortSymbol(selectedSymbol)} & macro data synced to SQLite.`)
      await loadStockData()
      onGlobalRefresh()
    } catch (err) {
      showToast(`Sync failed: ${err.message}`)
    } finally {
      setSyncing(false)
    }
  }

  const handleTrainAll = async () => {
    setTraining(true)
    try {
      await api.trainModels({
        symbol: selectedSymbol,
        models: ['ridge', 'random_forest', 'xgboost', 'lstm'],
        forecast_days: 5,
        lstm_epochs: 14,
      })
      showToast(`Trained all 4 AI/ML models for ${shortSymbol(selectedSymbol)}!`)
      await loadStockData()
      onGlobalRefresh()
    } catch (err) {
      showToast(`Training error: ${err.message}`)
    } finally {
      setTraining(false)
    }
  }

  const activeRun = runs.find((r) => r.model_name === activeModelName) || runs[0]
  const latestPoint = history[history.length - 1]
  const isUp = (stockMeta?.day_change_pct ?? 0) >= 0

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pt-8 sm:px-6 lg:px-8">
      {/* Header + Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
            Interactive Prediction Dashboard
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold text-sand sm:text-4xl">
            {stockMeta?.name || shortSymbol(selectedSymbol)}
          </h1>
          <p className="mt-1 text-sm text-sand/68">
            {stockMeta?.sector} · <span className="font-mono-num text-sand/80">{selectedSymbol}</span>
            {stockMeta?.latest_date ? ` · Latest session: ${stockMeta.latest_date}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleToggleWatchlist}
            className={`glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold transition ${
              stockMeta?.in_watchlist
                ? 'border-gold/50 bg-gold/20 text-gold'
                : 'text-sand/85 hover:border-gold/40'
            }`}
          >
            {stockMeta?.in_watchlist ? (
              <BookmarkCheck className="h-4 w-4" />
            ) : (
              <Bookmark className="h-4 w-4" />
            )}
            {stockMeta?.in_watchlist ? 'Bookmarked' : 'Watchlist'}
          </button>

          <button
            onClick={handleSync}
            disabled={syncing}
            className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-sand transition hover:border-sand/45 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing…' : 'Sync Data'}
          </button>

          <button
            onClick={handleTrainAll}
            disabled={training}
            className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-semibold text-forest-dark shadow-[0_10px_26px_rgba(244,177,59,0.34)] transition hover:brightness-105 disabled:opacity-60"
          >
            {training ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            {training ? 'Training 4 Models…' : 'Train / Retrain Models'}
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl border border-gold/40 bg-gold/15 px-4 py-2.5 text-xs font-medium text-sand backdrop-blur-md">
          {toast}
        </div>
      )}

      {/* Horizontal Stock Picker */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {stocks.map((s) => {
          const active = s.symbol === selectedSymbol
          const pos = (s.day_change_pct ?? 0) >= 0
          return (
            <button
              key={s.symbol}
              onClick={() => onSelectSymbol(s.symbol)}
              className={`shrink-0 rounded-2xl border px-3.5 py-2.5 text-left transition ${
                active
                  ? 'border-gold/60 bg-gold/20 shadow-[0_8px_24px_rgba(244,177,59,0.2)]'
                  : 'glass-pill hover:border-sand/40'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-sand">
                  {shortSymbol(s.symbol)}
                </span>
                {s.in_watchlist === 1 && (
                  <span className="h-1.5 w-1.5 rounded-full bg-gold" title="In Watchlist" />
                )}
              </div>
              <div className="font-mono-num mt-1 flex items-center gap-2 text-[11px]">
                <span className="text-sand/85">
                  {s.latest_close ? s.latest_close.toLocaleString('en-IN', { maximumFractionDigits: 1 }) : '—'}
                </span>
                <span className={pos ? 'text-gold' : 'text-clay'}>
                  {s.day_change_pct !== null ? `${pos ? '+' : ''}${s.day_change_pct}%` : ''}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Latest Close"
          value={formatINR(stockMeta?.latest_close, selectedSymbol)}
          sub={`${isUp ? '+' : ''}${stockMeta?.day_change_pct ?? 0}% vs prior close`}
          icon={isUp ? TrendingUp : TrendingDown}
          accent={isUp ? 'gold' : 'clay'}
        />
        <StatCard
          label="RSI (14)"
          value={latestPoint?.rsi_14 ? Number(latestPoint.rsi_14).toFixed(1) : '—'}
          sub={
            latestPoint?.rsi_14 > 70
              ? 'Overbought zone (>70)'
              : latestPoint?.rsi_14 < 30
              ? 'Oversold zone (<30)'
              : 'Neutral momentum (30–70)'
          }
          icon={Activity}
          accent="sand"
        />
        <StatCard
          label="Best Model RMSE"
          value={activeRun?.rmse ? Number(activeRun.rmse).toFixed(2) : 'Untrained'}
          sub={activeRun ? `${activeRun.model_name.replace(' Neural Network', '')} · MAPE ${activeRun.mape}%` : 'Click Train to generate'}
          icon={Sparkles}
          accent="gold"
        />
        <StatCard
          label="Next Session Forecast"
          value={
            activeRun?.forecasts?.[0]
              ? formatINR(activeRun.forecasts[0].predicted_close, selectedSymbol)
              : '—'
          }
          sub={
            activeRun?.forecasts?.[0]
              ? `${activeRun.forecasts[0].date} · Dir Acc ${activeRun.directional_accuracy}%`
              : 'Train model for forecast'
          }
          icon={TrendingUp}
          accent="clay"
        />
      </div>

      {/* Price & Indicators Chart */}
      <GlassCard deep className="p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-sand">
              Price History &amp; Technical Overlays
            </h2>
            <p className="text-xs text-sand/60">
              Historical daily closes cached in SQLite with SMA &amp; Bollinger Bands
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowSMA((v) => !v)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                showSMA ? 'border-gold/50 bg-gold/20 text-gold' : 'glass-pill text-sand/70'
              }`}
            >
              SMA 20/50
            </button>
            <button
              onClick={() => setShowBB((v) => !v)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                showBB ? 'border-clay/50 bg-clay/20 text-clay' : 'glass-pill text-sand/70'
              }`}
            >
              Bollinger Bands
            </button>
            <div className="flex rounded-full border border-sand/15 bg-forest-dark/50 p-0.5">
              {RANGES.map((r) => (
                <button
                  key={r.label}
                  onClick={() => setRangeDays(r.days)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    rangeDays === r.days
                      ? 'bg-sand text-forest-dark'
                      : 'text-sand/70 hover:text-sand'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex h-[340px] items-center justify-center text-sm text-sand/65">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-gold" /> Loading market series…
          </div>
        ) : (
          <PriceIndicatorChart data={history} showSMA={showSMA} showBB={showBB} />
        )}

        {/* Oscillator sub-panel */}
        <div className="mt-5 border-t border-sand/12 pt-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-sand/70">
              Momentum Oscillator
            </span>
            <div className="flex gap-1.5">
              {['rsi', 'macd'].map((m) => (
                <button
                  key={m}
                  onClick={() => setOscMode(m)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase transition ${
                    oscMode === m
                      ? 'border-gold/50 bg-gold/20 text-gold'
                      : 'glass-pill text-sand/65'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <RsiMacdChart data={history} mode={oscMode} />
        </div>
      </GlassCard>

      {/* Predictions & 5-Day Forecast */}
      {runs.length === 0 ? (
        <GlassCard className="p-8 text-center">
          <Sparkles className="mx-auto h-9 w-9 text-gold" />
          <h3 className="font-display mt-3 text-2xl font-semibold text-sand">
            No trained models yet for {shortSymbol(selectedSymbol)}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-sand/70">
            Click below to train Ridge Regression, Random Forest, XGBoost, and a stacked LSTM neural network directly on real cached Yahoo Finance data.
          </p>
          <button
            onClick={handleTrainAll}
            disabled={training}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 text-sm font-semibold text-forest-dark shadow-lg transition hover:brightness-105 disabled:opacity-60"
          >
            {training ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-current" />}
            {training ? 'Training Models (may take ~25s)…' : `Train Models on ${shortSymbol(selectedSymbol)}`}
          </button>
        </GlassCard>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Actual vs Predicted */}
          <GlassCard deep className="p-5 sm:p-6 lg:col-span-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-sand">
                  Actual vs. Predicted &amp; 5-Day Forecast
                </h2>
                <p className="text-xs text-sand/60">
                  Out-of-sample test window ({activeRun?.test_start} → {activeRun?.test_end})
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {runs.map((r) => {
                  const selected = r.model_name === activeRun?.model_name
                  return (
                    <button
                      key={r.id}
                      onClick={() => setActiveModelName(r.model_name)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        selected
                          ? 'border-gold/60 bg-gold text-forest-dark font-semibold'
                          : 'glass-pill text-sand/80 hover:border-sand/40'
                      }`}
                    >
                      {r.model_name.replace(' Neural Network', '').replace(' Regression', '')}
                    </button>
                  )
                })}
              </div>
            </div>

            <ActualVsPredictedChart
              testPredictions={activeRun?.test_predictions || []}
              forecasts={activeRun?.forecasts || []}
              modelName={activeRun?.model_name?.replace(' Neural Network', '')}
            />

            {/* Metrics comparison mini-table */}
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-sand/15 text-[11px] uppercase tracking-[0.12em] text-sand/60">
                    <th className="py-2 pr-3">Model</th>
                    <th className="py-2 px-3 text-right">RMSE</th>
                    <th className="py-2 px-3 text-right">MAE</th>
                    <th className="py-2 px-3 text-right">MAPE</th>
                    <th className="py-2 px-3 text-right">R²</th>
                    <th className="py-2 pl-3 text-right">Dir. Acc</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand/10">
                  {runs.map((r) => {
                    const accent = modelAccent(r.model_name)
                    const active = r.id === activeRun?.id
                    return (
                      <tr
                        key={r.id}
                        onClick={() => setActiveModelName(r.model_name)}
                        className={`cursor-pointer transition ${
                          active ? 'bg-gold/12' : 'hover:bg-sand/5'
                        }`}
                      >
                        <td className="py-2.5 pr-3">
                          <span className="font-semibold text-sand">{r.model_name}</span>
                          <span className={`ml-2 rounded-full border px-2 py-0.5 text-[10px] ${accent.badge}`}>
                            {accent.label}
                          </span>
                        </td>
                        <td className="font-mono-num py-2.5 px-3 text-right text-sand">
                          {Number(r.rmse).toFixed(2)}
                        </td>
                        <td className="font-mono-num py-2.5 px-3 text-right text-sand/85">
                          {Number(r.mae).toFixed(2)}
                        </td>
                        <td className="font-mono-num py-2.5 px-3 text-right text-gold">
                          {Number(r.mape).toFixed(2)}%
                        </td>
                        <td className="font-mono-num py-2.5 px-3 text-right text-sand/85">
                          {Number(r.r2).toFixed(3)}
                        </td>
                        <td className="font-mono-num py-2.5 pl-3 text-right font-semibold text-sand">
                          {Number(r.directional_accuracy).toFixed(1)}%
                        </td>
                      </tr>
                    )
                  })}
                  {baseline && (
                    <tr className="bg-sand/5 text-sand/65">
                      <td className="py-2.5 pr-3 italic">{baseline.model_name}</td>
                      <td className="font-mono-num py-2.5 px-3 text-right">{Number(baseline.rmse).toFixed(2)}</td>
                      <td className="font-mono-num py-2.5 px-3 text-right">{Number(baseline.mae).toFixed(2)}</td>
                      <td className="font-mono-num py-2.5 px-3 text-right">{Number(baseline.mape).toFixed(2)}%</td>
                      <td className="font-mono-num py-2.5 px-3 text-right">{Number(baseline.r2).toFixed(3)}</td>
                      <td className="font-mono-num py-2.5 pl-3 text-right">50.0%</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </GlassCard>

          {/* Forecast Table + Feature Importance */}
          <div className="space-y-6 lg:col-span-4">
            <GlassCard className="p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-clay">
                Forward Horizon
              </p>
              <h3 className="font-display mt-1 text-lg font-semibold text-sand">
                5-Day Price Forecast
              </h3>
              <p className="mt-1 text-xs text-sand/60">
                Iterative return predictions ({activeRun?.model_name})
              </p>
              <div className="mt-4 space-y-2.5">
                {(activeRun?.forecasts || []).map((f) => {
                  const basePrice = stockMeta?.latest_close || f.predicted_close
                  const diffPct = ((f.predicted_close - basePrice) / basePrice) * 100
                  const up = diffPct >= 0
                  return (
                    <div
                      key={f.date}
                      className="flex items-center justify-between rounded-2xl border border-sand/12 bg-forest-dark/45 px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-xs font-semibold text-sand">Day +{f.horizon_day}</p>
                        <p className="font-mono-num text-[11px] text-sand/55">{f.date}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono-num text-sm font-semibold text-sand">
                          {formatINR(f.predicted_close, selectedSymbol)}
                        </p>
                        <p className={`font-mono-num text-[11px] ${up ? 'text-gold' : 'text-clay'}`}>
                          {up ? '+' : ''}
                          {diffPct.toFixed(2)}%
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">
                Explainability
              </p>
              <h3 className="font-display mt-1 text-lg font-semibold text-sand">
                Top Influential Features
              </h3>
              <div className="mt-3">
                <FeatureImportanceChart data={activeRun?.feature_importances || []} />
              </div>
            </GlassCard>
          </div>
        </div>
      )}
    </div>
  )
}
