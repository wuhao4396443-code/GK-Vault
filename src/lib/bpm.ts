export type DisplayMode = 'normal' | 'half' | 'double'

export interface BpmResult {
  bpm: number | null
  rawBpm: number | null
  tapCount: number
  intervals: number[]
  displayIntervals: number[]
  filteredIntervals: number[]
  stability: number
}

export const SESSION_TIMEOUT_MS = 2500
export const MIN_INTERVAL_MS = 200
export const MAX_INTERVAL_MS = SESSION_TIMEOUT_MS
export const MIN_TAPS_FOR_BPM = 3
export const MAX_INTERVALS = 12
export const OUTLIER_THRESHOLD = 0.18

export function getIntervals(taps: number[]): number[] {
  return taps
    .slice(1)
    .map((tap, index) => tap - taps[index])
    .filter((interval) => interval > 0)
}

export function isUsableTapInterval(interval: number): boolean {
  return interval >= MIN_INTERVAL_MS && interval <= MAX_INTERVAL_MS
}

export function shouldStartNewSession(previousTap: number | null, nextTap: number): boolean {
  return previousTap !== null && nextTap - previousTap > SESSION_TIMEOUT_MS
}

export function applyDisplayMode(bpm: number, mode: DisplayMode): number {
  if (mode === 'half') return bpm / 2
  if (mode === 'double') return bpm * 2
  return bpm
}

export function calculateBpm(taps: number[], displayMode: DisplayMode = 'normal'): BpmResult {
  const allIntervals = getIntervals(taps)
  const displayIntervals = allIntervals.slice(-MAX_INTERVALS)
  const base: BpmResult = {
    bpm: null,
    rawBpm: null,
    tapCount: taps.length,
    intervals: allIntervals,
    displayIntervals,
    filteredIntervals: [],
    stability: 0,
  }

  if (taps.length < MIN_TAPS_FOR_BPM || allIntervals.length < 2) {
    return base
  }

  const usableIntervals = allIntervals.filter(isUsableTapInterval)
  const filteredIntervals = filterOutliers(usableIntervals)
  const intervalsForBpm = filteredIntervals.length >= 2 ? filteredIntervals : usableIntervals
  if (intervalsForBpm.length < 2) {
    return base
  }

  const rawBpm = Math.round(60000 / average(intervalsForBpm))
  const displayedBpm = applyDisplayMode(rawBpm, displayMode)

  return {
    ...base,
    bpm: Math.round(displayedBpm),
    rawBpm,
    filteredIntervals: intervalsForBpm,
    stability: calculateStability(intervalsForBpm),
  }
}

function filterOutliers(intervals: number[]): number[] {
  const medianInterval = median(intervals)
  return intervals.filter(
    (interval) => Math.abs(interval - medianInterval) / medianInterval <= OUTLIER_THRESHOLD,
  )
}

function calculateStability(intervals: number[]): number {
  if (intervals.length < 2) return 0

  const medianInterval = median(intervals)
  const averageDeviation = average(
    intervals.map((interval) => Math.abs(interval - medianInterval) / medianInterval),
  )

  return Math.max(0, Math.min(100, Math.round((1 - averageDeviation / OUTLIER_THRESHOLD) * 100)))
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)

  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2
  }

  return sorted[middle]
}
