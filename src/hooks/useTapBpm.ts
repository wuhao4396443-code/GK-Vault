import { useCallback, useMemo, useState } from 'react'
import {
  type DisplayMode,
  calculateBpm,
  isUsableTapInterval,
  shouldStartNewSession,
} from '../lib/bpm'

export function useTapBpm() {
  const [taps, setTaps] = useState<number[]>([])
  const [displayMode, setDisplayMode] = useState<DisplayMode>('normal')

  const bpm = useMemo(() => calculateBpm(taps, displayMode), [displayMode, taps])

  const tap = useCallback((timestamp = performance.now()) => {
    setTaps((currentTaps) => {
      const previousTap = currentTaps.at(-1) ?? null
      if (shouldStartNewSession(previousTap, timestamp)) {
        setDisplayMode('normal')
        return [timestamp]
      }

      if (previousTap !== null && !isUsableTapInterval(timestamp - previousTap)) {
        return currentTaps
      }

      return [...currentTaps, timestamp]
    })
  }, [])

  const reset = useCallback(() => {
    setTaps([])
    setDisplayMode('normal')
  }, [])

  const undo = useCallback(() => {
    setTaps((currentTaps) => currentTaps.slice(0, -1))
  }, [])

  return {
    bpm,
    displayMode,
    setDisplayMode,
    tap,
    taps,
    reset,
    undo,
  }
}
