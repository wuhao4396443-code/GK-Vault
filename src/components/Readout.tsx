import type { BpmResult, DisplayMode } from '../lib/bpm'

interface ReadoutProps {
  bpm: BpmResult
  displayMode: DisplayMode
}

export function Readout({ bpm, displayMode }: ReadoutProps) {
  const bpmLabel = bpm.bpm === null ? '--' : formatBpm(bpm.bpm)
  const modeLabel = displayMode === 'normal' ? '标准' : displayMode === 'half' ? '半速' : '双倍'

  return (
    <section className="readout-panel" aria-label="BPM 读数">
      <div className="readout-topline">
        <span>BPM</span>
        <span>{modeLabel}</span>
      </div>
      <div className="bpm-value" aria-live="polite">
        {bpmLabel}
      </div>
      <div className="metric-grid">
        <Metric label="稳定度" value={`${bpm.stability}%`} />
        <Metric label="点击数" value={String(bpm.tapCount)} />
        <Metric label="间隔数" value={String(bpm.intervals.length)} />
      </div>
    </section>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function formatBpm(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}
