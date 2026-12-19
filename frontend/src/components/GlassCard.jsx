import { motion } from 'framer-motion'

export function GlassCard({ children, className = '', deep = false, delay = 0, hover = false }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={hover ? { y: -3, transition: { duration: 0.2 } } : undefined}
      className={`${deep ? 'glass-panel-deep' : 'glass-panel'} rounded-3xl ${className}`}
    >
      {children}
    </motion.div>
  )
}

export function StatCard({ label, value, sub, icon: Icon, accent = 'gold', delay = 0 }) {
  const accentMap = {
    gold: { bg: 'bg-gold/18 border-gold/35 text-gold', dot: 'bg-gold' },
    clay: { bg: 'bg-clay/18 border-clay/35 text-clay', dot: 'bg-clay' },
    sand: { bg: 'bg-sand/15 border-sand/30 text-sand', dot: 'bg-sand' },
  }
  const st = accentMap[accent] || accentMap.gold

  return (
    <GlassCard className="p-5" delay={delay} hover>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-sand/65">
            {label}
          </p>
          <p className="font-mono-num mt-2 text-2xl font-semibold tracking-tight text-sand">
            {value}
          </p>
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 items-center justify-center rounded-2xl border ${st.bg}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {sub && (
        <div className="mt-3 flex items-center gap-2 text-xs text-sand/72">
          <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
          <span>{sub}</span>
        </div>
      )}
    </GlassCard>
  )
}
