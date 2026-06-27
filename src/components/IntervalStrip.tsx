interface IntervalStripProps {
  filteredIntervals: number[]
  intervals: number[]
}

export function IntervalStrip({ filteredIntervals, intervals }: IntervalStripProps) {
  const stableSet = new Set(filteredIntervals)
  const median = getMedian(intervals)

  return (
    <section className="interval-section" aria-label="最近点击间隔">
      <div className="interval-header">
        <span>最近间隔</span>
        <span>{intervals.length}/12</span>
      </div>
      <div className="interval-strip">
        {Array.from({ length: 12 }, (_, index) => {
          const interval = intervals[index]
          const hasInterval = typeof interval === 'number'
          const deviation = hasInterval && median ? Math.abs(interval - median) / median : 0
          const height = hasInterval ? Math.max(16, 38 - deviation * 80) : 12
          const isStable = hasInterval && stableSet.has(interval)

          return (
            <span
              className={hasInterval ? (isStable ? 'interval-bar stable' : 'interval-bar outlier') : 'interval-bar empty'}
              data-testid="interval-bar"
              key={`${interval ?? 'empty'}-${index}`}
              style={{ height }}
            />
          )
        })}
      </div>
    </section>
  )
}

function getMedian(values: number[]): number | null {
  if (values.length === 0) return null

  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2
  }

  return sorted[middle]
}
