import { describe, expect, it } from 'vitest'
import {
  applyDisplayMode,
  calculateBpm,
  getIntervals,
  shouldStartNewSession,
} from './bpm'

describe('bpm calculations', () => {
  it('computes BPM from regular tap intervals', () => {
    const result = calculateBpm([0, 500, 1000, 1500])
    expect(result.bpm).toBe(120)
    expect(result.tapCount).toBe(4)
  })

  it('waits for at least 3 taps before displaying BPM', () => {
    expect(calculateBpm([0, 500]).bpm).toBeNull()
  })

  it('ignores a clear outlier interval', () => {
    const result = calculateBpm([0, 500, 1000, 1900, 2400, 2900])
    expect(result.bpm).toBe(120)
  })

  it('calculates from the full continuous session instead of only the recent window', () => {
    const taps = timestampsFromIntervals([
      500,
      500,
      500,
      500,
      500,
      500,
      500,
      500,
      500,
      500,
      500,
      500,
      500,
      500,
      500,
      500,
      430,
      430,
      430,
      430,
    ])

    const result = calculateBpm(taps)

    expect(result.bpm).toBe(123)
    expect(result.intervals).toHaveLength(20)
  })

  it('rounds manual tap BPM to an integer', () => {
    const result = calculateBpm([0, 487, 974, 1461])
    expect(result.bpm).toBe(123)
    expect(Number.isInteger(result.bpm)).toBe(true)
  })

  it('keeps a recent interval window for display', () => {
    const taps = Array.from({ length: 20 }, (_, index) => index * 500)
    const result = calculateBpm(taps)
    expect(result.displayIntervals).toHaveLength(12)
  })

  it('detects when a new session should start', () => {
    expect(shouldStartNewSession(1000, 3600)).toBe(true)
    expect(shouldStartNewSession(1000, 3000)).toBe(false)
  })

  it('applies half and double display modes', () => {
    expect(applyDisplayMode(128, 'normal')).toBe(128)
    expect(applyDisplayMode(128, 'half')).toBe(64)
    expect(applyDisplayMode(128, 'double')).toBe(256)
  })

  it('returns intervals between consecutive taps', () => {
    expect(getIntervals([0, 500, 990])).toEqual([500, 490])
  })
})

function timestampsFromIntervals(intervals: number[]): number[] {
  return intervals.reduce(
    (timestamps, interval) => [...timestamps, timestamps[timestamps.length - 1] + interval],
    [0],
  )
}
