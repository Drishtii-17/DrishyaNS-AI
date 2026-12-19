import { useCallback, useEffect, useState } from 'react'
import { Cpu, Database, Loader2, Play, SlidersHorizontal } from 'lucide-react'
import { api, modelAccent, shortSymbol } from '../api'
import { GlassCard } from '../components/GlassCard'
import { ModelCompareBarChart, ResidualChart } from '../components/Charts'

const ALL_MODEL_OPTIONS = [
  { key: 'ridge', label: 'Ridge Regression' },
  { key: 'random_forest', label: 'Random Forest' },
  { key: 'xgboost', label: 'XGBoost' },
  { key: 'lstm', label: 'LSTM Neural Net' },
]

export function ModelLabPage({ stocks, selectedSymbol, onSelectSymbol, onGlobalRefresh }) {
  const [runs, setRuns] = useState([])
  const [baseline, setBaseline] = useState(null)
  const [historyLog, setHistoryLog] = useState([])
  const [metric, setMetric] = useState('rmse')
  const [selectedModels, setSelectedModels] = useState(['ridge', 'random_forest', 'xgboost', 'lstm'])
  const [testRatio, setTestRatio] = useState(0.2)
  const [forecastDays, setForecastDays] = useState(5)
  const [lstmEpochs, setLstmEpochs] = useState(14)
  const [training, setTraining] = useState(false)
  const [message, setMessage] = useState('')
  const [residualModel, setResidualModel] = useState('')

  const loadLab = useCallback(async () => {
    try {
      const [m, log] = await Promise.all([
        api.getModels(selectedSymbol),
        api.getRuns(30),
      ])
      const loaded = m.runs || []
      setRuns(loaded)
      setBaseline(m.baseline || null)
      setHistoryLog(log.runs || [])
      if (loaded.length) {
        setResidualModel((prev) =>
          loaded.some((r) => r.model_name === prev) ? prev : loaded[0].model_name
        )
      }
    } catch (err) {
      setMessage(err.message)
    }
  }, [selectedSymbol])

  useEffect(() => {
    loadLab()
  }, [loadLab])

  const toggleModel = (key) => {
    setSelectedModels((prev) =>
      prev.includes(key)
        ? prev.length > 1
          ? prev.filter((k) => k !== key)
          : prev
        : [...prev, key]
    )
  }

  const handleCustomTrain = async () => {
    setTraining(true)
    setMessage('')
    try {
      const res = await api.trainModels({
        symbol: selectedSymbol,
        models: selectedModels,
        test_ratio: testRatio,
        forecast_days: forecastDays,
        lstm_epochs: lstmEpochs,
      })
      setMessage(
        `Successfully trained ${res.trained.length} model(s) on ${shortSymbol(selectedSymbol)} and persisted runs in SQLite.`
      )
      await loadLab()
      onGlobalRefresh()
    } catch (err) {
      setMessage(`Error: ${err.message}`)
    } finally {
      setTraining(false)
    }
  }

  const activeResidual = runs.find((r) => r.model_name === residualModel) || runs[0]

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6 lg:px-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
          Experimentation &amp; Benchmarking
        </p>
        <h1 className="font-display mt-1 text-3xl font-semibold text-sand sm:text-4xl">
          AI/ML Model Lab
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-sand/72">
          Configure train/test splits, retrain individual architectures, inspect prediction residuals, and audit every historical training run saved in your local SQLite database.
        </p>
      </div>

      {/* Experiment Control Panel */}
      <GlassCard deep className="p-6">
        <div className="mb-5 flex items-center gap-2.5">
          <SlidersHorizontal className="h-5 w-5 text-gold" />
          <h2 className="font-display text-xl font-semibold text-sand">
            Run a Custom Training Experiment
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sand/65">
              Target Equity
            </label>
            <select
              value={selectedSymbol}
              onChange={(e) => onSelectSymbol(e.target.value)}
              className="mt-2 w-full rounded-2xl border border-sand/22 bg-forest-dark/70 px-3.5 py-2.5 text-sm text-sand focus:border-gold focus:outline-none"
            >
              {stocks.map((s) => (
                <option key={s.symbol} value={s.symbol}>
                  {shortSymbol(s.symbol)} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-sand/65">
              <span>Test Split Ratio</span>
              <span className="font-mono-num text-gold">{Math.round(testRatio * 100)}%</span>
            </label>
            <input
              type="range"
              min="0.1"
              max="0.35"
              step="0.05"
              value={testRatio}
              onChange={(e) => setTestRatio(parseFloat(e.target.value))}
              className="mt-4 w-full accent-gold"
            />
            <p className="mt-1 text-[11px] text-sand/55">
              Chronological split ({Math.round((1 - testRatio) * 100)}% train / {Math.round(testRatio * 100)}% test)
            </p>
          </div>

          <div>
            <label className="flex justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-sand/65">
              <span>Forecast Horizon</span>
              <span className="font-mono-num text-gold">{forecastDays} days</span>
            </label>
            <input
              type="range"
              min="1"
              max="10"
              step="1"
              value={forecastDays}
              onChange={(e) => setForecastDays(parseInt(e.target.value, 10))}
              className="mt-4 w-full accent-clay"
            />
            <p className="mt-1 text-[11px] text-sand/55">Future trading sessions</p>
          </div>

          <div>
            <label className="flex justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-sand/65">
              <span>LSTM Max Epochs</span>
              <span className="font-mono-num text-gold">{lstmEpochs}</span>
            </label>
            <input
              type="range"
              min="6"
              max="35"
              step="2"
              value={lstmEpochs}
              onChange={(e) => setLstmEpochs(parseInt(e.target.value, 10))}
              className="mt-4 w-full accent-gold"
            />
            <p className="mt-1 text-[11px] text-sand/55">Early stopping active (patience=4)</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-sand/12 pt-5">
          <div className="flex flex-wrap gap-2">
            {ALL_MODEL_OPTIONS.map((opt) => {
              const active = selectedModels.includes(opt.key)
              return (
                <button
                  key={opt.key}
                  onClick={() => toggleModel(opt.key)}
                  className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-gold/60 bg-gold/22 text-gold'
                      : 'glass-pill text-sand/65 hover:text-sand'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          <button
            onClick={handleCustomTrain}
            disabled={training}
            className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 text-sm font-semibold text-forest-dark shadow-[0_12px_30px_rgba(244,177,59,0.34)] transition hover:brightness-105 disabled:opacity-60"
          >
            {training ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-current" />}
            {training ? 'Running Experiment…' : 'Execute & Save to SQLite'}
          </button>
        </div>

        {message && (
          <p className="mt-4 rounded-2xl border border-gold/35 bg-gold/12 px-4 py-2.5 text-xs text-sand">
            {message}
          </p>
        )}
      </GlassCard>

      {/* Comparison Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard className="p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-sand">
                Benchmark vs. Naive Baseline
              </h2>
              <p className="text-xs text-sand/60">
                Metric comparison for {shortSymbol(selectedSymbol)}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'rmse', label: 'RMSE' },
                { key: 'mae', label: 'MAE' },
                { key: 'mape', label: 'MAPE %' },
                { key: 'directional_accuracy', label: 'Dir Acc %' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setMetric(tab.key)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                    metric === tab.key
                      ? 'border-gold/60 bg-gold text-forest-dark'
                      : 'glass-pill text-sand/75'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          {runs.length ? (
            <ModelCompareBarChart runs={runs} baseline={baseline} metric={metric} />
          ) : (
            <p className="py-16 text-center text-sm text-sand/60">
              Train at least one model above to populate comparisons.
            </p>
          )}
        </GlassCard>

        <GlassCard className="p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-sand">
                Residual Error Distribution
              </h2>
              <p className="text-xs text-sand/60">
                Predicted minus Actual over last 70 test sessions
              </p>
            </div>
            {runs.length > 0 && (
              <select
                value={residualModel}
                onChange={(e) => setResidualModel(e.target.value)}
                className="rounded-full border border-sand/22 bg-forest-dark/70 px-3 py-1.5 text-xs text-sand focus:border-gold focus:outline-none"
              >
                {runs.map((r) => (
                  <option key={r.id} value={r.model_name}>
                    {r.model_name}
                  </option>
                ))}
              </select>
            )}
          </div>
          {activeResidual ? (
            <ResidualChart testPredictions={activeResidual.test_predictions} />
          ) : (
            <p className="py-16 text-center text-sm text-sand/60">No test residuals yet.</p>
          )}
          <div className="mt-3 flex items-center gap-4 text-[11px] text-sand/60">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-gold" /> Over-predicted (+error)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-clay" /> Under-predicted (-error)
            </span>
          </div>
        </GlassCard>
      </div>

      {/* Hyperparameters cards */}
      {runs.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {runs.map((r) => {
            const acc = modelAccent(r.model_name)
            return (
              <GlassCard key={r.id} className="p-5">
                <div className="flex items-center justify-between">
                  <Cpu className="h-4 w-4 text-gold" />
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${acc.badge}`}>
                    {acc.label}
                  </span>
                </div>
                <h3 className="font-display mt-3 text-lg font-semibold text-sand">
                  {r.model_name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-sand/68">{r.notes}</p>
                <div className="mt-3 space-y-1 border-t border-sand/12 pt-3 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-sand/55">Train rows</span>
                    <span className="font-mono-num text-sand">{r.train_rows}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sand/55">Test rows</span>
                    <span className="font-mono-num text-sand">{r.test_rows}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sand/55">Dir. Accuracy</span>
                    <span className="font-mono-num text-gold">{Number(r.directional_accuracy).toFixed(1)}%</span>
                  </div>
                </div>
              </GlassCard>
            )
          })}
        </div>
      )}

      {/* SQLite Audit Log */}
      <GlassCard deep className="p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <Database className="h-5 w-5 text-clay" />
          <div>
            <h2 className="font-display text-xl font-semibold text-sand">
              SQLite Experiment History
            </h2>
            <p className="text-xs text-sand/60">
              Latest 30 persisted runs across all Nifty 50 stocks (`model_runs` table)
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-sand/15 text-[11px] uppercase tracking-[0.12em] text-sand/60">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 px-3">Stock</th>
                <th className="py-2 px-3">Model</th>
                <th className="py-2 px-3 text-right">RMSE</th>
                <th className="py-2 px-3 text-right">MAPE</th>
                <th className="py-2 px-3 text-right">Dir. Acc</th>
                <th className="py-2 pl-3">Trained At (UTC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand/10">
              {historyLog.map((r) => (
                <tr key={r.id} className="hover:bg-sand/5">
                  <td className="font-mono-num py-2.5 pr-3 text-sand/55">#{r.id}</td>
                  <td className="py-2.5 px-3 font-semibold text-sand">{shortSymbol(r.symbol)}</td>
                  <td className="py-2.5 px-3 text-sand/85">{r.model_name}</td>
                  <td className="font-mono-num py-2.5 px-3 text-right text-sand">
                    {Number(r.rmse).toFixed(2)}
                  </td>
                  <td className="font-mono-num py-2.5 px-3 text-right text-gold">
                    {Number(r.mape).toFixed(2)}%
                  </td>
                  <td className="font-mono-num py-2.5 px-3 text-right text-sand/85">
                    {Number(r.directional_accuracy).toFixed(1)}%
                  </td>
                  <td className="font-mono-num py-2.5 pl-3 text-sand/55">
                    {r.trained_at.replace('T', ' ').replace('+00:00', '')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  )
}
