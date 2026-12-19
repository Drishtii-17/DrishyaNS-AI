import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCompact } from '../api'

const AXIS_COLOR = 'rgba(242, 230, 214, 0.55)'
const GRID_COLOR = 'rgba(242, 230, 214, 0.1)'

function GlassTooltip({ active, payload, label, unit = '' }) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass-panel-deep rounded-2xl px-3.5 py-2.5 text-xs shadow-xl">
      <p className="font-mono-num mb-1.5 font-semibold text-gold">{label}</p>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-sand/80">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono-num font-semibold text-sand">
              {entry.value !== null && entry.value !== undefined
                ? `${formatCompact(entry.value)}${unit}`
                : '—'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function MiniSparkChart({ data, color = '#F4B13B', height = 140 }) {
  if (!data?.length) return null
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
        <defs>
          <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.42} />
            <stop offset="95%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <XAxis dataKey="date" hide />
        <YAxis domain={['dataMin - 150', 'dataMax + 150']} hide />
        <Tooltip content={<GlassTooltip />} />
        <Area
          type="monotone"
          dataKey="close"
          name="Close"
          stroke={color}
          strokeWidth={2.4}
          fill="url(#sparkFill)"
          dot={false}
          activeDot={{ r: 4, fill: '#F2E6D6', stroke: color, strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function PriceIndicatorChart({ data, showSMA = true, showBB = false }) {
  if (!data?.length) return null
  return (
    <ResponsiveContainer width="100%" height={340}>
      <ComposedChart data={data} margin={{ top: 10, right: 16, left: 6, bottom: 4 }}>
        <defs>
          <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F4B13B" stopOpacity={0.34} />
            <stop offset="90%" stopColor="#F4B13B" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 4" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fill: AXIS_COLOR, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          minTickGap={34}
        />
        <YAxis
          domain={['auto', 'auto']}
          tick={{ fill: AXIS_COLOR, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={68}
          tickFormatter={(v) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
        />
        <Tooltip content={<GlassTooltip />} />
        <Legend wrapperStyle={{ fontSize: 12, color: '#F2E6D6' }} />

        {showBB && (
          <>
            <Line
              type="monotone"
              dataKey="bb_upper"
              name="BB Upper"
              stroke="rgba(224,116,94,0.55)"
              strokeDasharray="4 4"
              dot={false}
              strokeWidth={1.3}
            />
            <Line
              type="monotone"
              dataKey="bb_lower"
              name="BB Lower"
              stroke="rgba(242,230,214,0.45)"
              strokeDasharray="4 4"
              dot={false}
              strokeWidth={1.3}
            />
          </>
        )}

        <Area
          type="monotone"
          dataKey="close"
          name="Close Price"
          stroke="#F4B13B"
          strokeWidth={2.4}
          fill="url(#priceAreaGrad)"
          dot={false}
          activeDot={{ r: 5, fill: '#F4B13B', stroke: '#0F3D3A', strokeWidth: 2 }}
        />

        {showSMA && (
          <>
            <Line
              type="monotone"
              dataKey="sma_20"
              name="SMA 20"
              stroke="#F2E6D6"
              strokeWidth={1.6}
              dot={false}
              opacity={0.9}
            />
            <Line
              type="monotone"
              dataKey="sma_50"
              name="SMA 50"
              stroke="#E0745E"
              strokeWidth={1.8}
              dot={false}
            />
          </>
        )}
      </ComposedChart>
    </ResponsiveContainer>
  )
}

export function RsiMacdChart({ data, mode = 'rsi' }) {
  if (!data?.length) return null
  if (mode === 'macd') {
    return (
      <ResponsiveContainer width="100%" height={190}>
        <ComposedChart data={data} margin={{ top: 8, right: 16, left: 6, bottom: 0 }}>
          <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="date" tick={{ fill: AXIS_COLOR, fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={40} />
          <YAxis tick={{ fill: AXIS_COLOR, fontSize: 10 }} tickLine={false} axisLine={false} width={52} />
          <Tooltip content={<GlassTooltip />} />
          <ReferenceLine y={0} stroke="rgba(242,230,214,0.28)" />
          <Bar dataKey="macd_hist" name="MACD Histogram" barSize={5}>
            {data.map((entry, idx) => (
              <Cell
                key={idx}
                fill={(entry.macd_hist ?? 0) >= 0 ? 'rgba(244,177,59,0.75)' : 'rgba(224,116,94,0.75)'}
              />
            ))}
          </Bar>
          <Line type="monotone" dataKey="macd" name="MACD" stroke="#F2E6D6" strokeWidth={1.6} dot={false} />
          <Line type="monotone" dataKey="macd_signal" name="Signal" stroke="#E0745E" strokeWidth={1.5} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={190}>
      <AreaChart data={data} margin={{ top: 8, right: 16, left: 6, bottom: 0 }}>
        <defs>
          <linearGradient id="rsiGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#F2E6D6" stopOpacity={0.28} />
            <stop offset="95%" stopColor="#F2E6D6" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 4" vertical={false} />
        <XAxis dataKey="date" tick={{ fill: AXIS_COLOR, fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={40} />
        <YAxis domain={[0, 100]} tick={{ fill: AXIS_COLOR, fontSize: 10 }} tickLine={false} axisLine={false} width={40} />
        <Tooltip content={<GlassTooltip />} />
        <ReferenceLine y={70} stroke="#E0745E" strokeDasharray="4 4" label={{ value: '70', fill: '#E0745E', fontSize: 10, position: 'insideTopRight' }} />
        <ReferenceLine y={30} stroke="#F4B13B" strokeDasharray="4 4" label={{ value: '30', fill: '#F4B13B', fontSize: 10, position: 'insideBottomRight' }} />
        <Area type="monotone" dataKey="rsi_14" name="RSI (14)" stroke="#F2E6D6" strokeWidth={2} fill="url(#rsiGrad)" dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function ActualVsPredictedChart({ testPredictions = [], forecasts = [], modelName = 'Model' }) {
  if (!testPredictions?.length) return null
  const recentTest = testPredictions.slice(-90).map((p) => ({
    date: p.date,
    actual: p.actual_close,
    predicted: p.predicted_close,
    forecast: null,
  }))
  if (forecasts?.length) {
    const last = recentTest[recentTest.length - 1]
    if (last) {
      last.forecast = last.predicted
    }
    forecasts.forEach((f) => {
      recentTest.push({
        date: f.date,
        actual: null,
        predicted: null,
        forecast: f.predicted_close,
      })
    })
  }

  return (
    <ResponsiveContainer width="100%" height={330}>
      <LineChart data={recentTest} margin={{ top: 10, right: 16, left: 6, bottom: 4 }}>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 4" vertical={false} />
        <XAxis dataKey="date" tick={{ fill: AXIS_COLOR, fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={28} />
        <YAxis
          domain={['auto', 'auto']}
          tick={{ fill: AXIS_COLOR, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={68}
          tickFormatter={(v) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
        />
        <Tooltip content={<GlassTooltip />} />
        <Legend wrapperStyle={{ fontSize: 12, color: '#F2E6D6' }} />
        <Line type="monotone" dataKey="actual" name="Actual Close" stroke="#F2E6D6" strokeWidth={2.2} dot={false} />
        <Line type="monotone" dataKey="predicted" name={`${modelName} Test Pred`} stroke="#F4B13B" strokeWidth={2.2} strokeDasharray="5 3" dot={false} />
        <Line type="monotone" dataKey="forecast" name="Forward Forecast" stroke="#E0745E" strokeWidth={2.8} dot={{ r: 4, fill: '#E0745E', stroke: '#F2E6D6', strokeWidth: 1.5 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function FeatureImportanceChart({ data = [] }) {
  if (!data?.length) return null
  const formatted = data.slice(0, 10).map((d) => ({
    feature: d.feature.replaceAll('_', ' '),
    importance: Number((d.importance * 100).toFixed(2)),
  }))
  return (
    <ResponsiveContainer width="100%" height={290}>
      <BarChart data={formatted} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 4" horizontal={false} />
        <XAxis type="number" tick={{ fill: AXIS_COLOR, fontSize: 11 }} tickLine={false} axisLine={false} unit="%" />
        <YAxis
          type="category"
          dataKey="feature"
          width={126}
          tick={{ fill: '#F2E6D6', fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip content={<GlassTooltip unit="%" />} />
        <Bar dataKey="importance" name="Relative Weight" radius={[0, 8, 8, 0]} barSize={16}>
          {formatted.map((_, idx) => (
            <Cell
              key={idx}
              fill={idx === 0 ? '#F4B13B' : idx < 3 ? '#E0745E' : 'rgba(242,230,214,0.68)'}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function ModelCompareBarChart({ runs = [], baseline = null, metric = 'rmse' }) {
  const rows = runs.map((r) => ({
    name: r.model_name.replace(' Neural Network', '').replace(' Regression', ''),
    value: Number(r[metric] ?? 0),
    fill: r.model_name.includes('LSTM')
      ? '#F4B13B'
      : r.model_name.includes('XGBoost')
      ? '#E0745E'
      : r.model_name.includes('Random')
      ? '#F2E6D6'
      : '#6BB8A8',
  }))
  if (baseline && baseline[metric] !== undefined) {
    rows.push({
      name: 'Naive Baseline',
      value: Number(baseline[metric]),
      fill: 'rgba(242,230,214,0.34)',
    })
  }
  const labels = {
    rmse: 'RMSE (Lower is Better)',
    mae: 'MAE (Lower is Better)',
    mape: 'MAPE % (Lower is Better)',
    directional_accuracy: 'Directional Acc % (Higher is Better)',
  }
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={rows} margin={{ top: 12, right: 16, left: 6, bottom: 8 }}>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 4" vertical={false} />
        <XAxis dataKey="name" tick={{ fill: '#F2E6D6', fontSize: 11 }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fill: AXIS_COLOR, fontSize: 11 }} tickLine={false} axisLine={false} width={54} />
        <Tooltip content={<GlassTooltip unit={metric.includes('mape') || metric.includes('dir') ? '%' : ''} />} />
        <Bar dataKey="value" name={labels[metric] || metric} radius={[10, 10, 0, 0]} barSize={38}>
          {rows.map((entry, idx) => (
            <Cell key={idx} fill={entry.fill} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function ResidualChart({ testPredictions = [] }) {
  if (!testPredictions?.length) return null
  const rows = testPredictions.slice(-70).map((p) => ({
    date: p.date,
    error: Number((p.predicted_close - p.actual_close).toFixed(2)),
  }))
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={rows} margin={{ top: 8, right: 16, left: 6, bottom: 4 }}>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 4" vertical={false} />
        <XAxis dataKey="date" tick={{ fill: AXIS_COLOR, fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={30} />
        <YAxis tick={{ fill: AXIS_COLOR, fontSize: 10 }} tickLine={false} axisLine={false} width={56} />
        <Tooltip content={<GlassTooltip />} />
        <ReferenceLine y={0} stroke="rgba(242,230,214,0.4)" />
        <Bar dataKey="error" name="Prediction Error (Pred - Actual)" barSize={5}>
          {rows.map((r, idx) => (
            <Cell key={idx} fill={r.error >= 0 ? '#F4B13B' : '#E0745E'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
