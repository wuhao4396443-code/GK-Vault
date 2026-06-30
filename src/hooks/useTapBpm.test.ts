import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useTapBpm } from './useTapBpm'

describe('useTapBpm', () => {
  it('records taps and exposes a BPM result', () => {
    const { result } = renderHook(() => useTapBpm())

    act(() => {
      result.current.tap(0)
      result.current.tap(500)
      result.current.tap(1000)
    })

    expect(result.current.bpm.bpm).toBe(120)
    expect(result.current.bpm.tapCount).toBe(3)
  })

  it('starts a fresh session after a long pause', () => {
    const { result } = renderHook(() => useTapBpm())

    act(() => {
      result.current.tap(0)
      result.current.tap(500)
      result.current.tap(1000)
      result.current.tap(3600)
    })

    expect(result.current.taps).toEqual([3600])
    expect(result.current.bpm.bpm).toBeNull()
  })

  it('ignores accidental rapid taps that would create impossible BPM values', () => {
    const { result } = renderHook(() => useTapBpm())

    act(() => {
      result.current.tap(0)
      result.current.tap(2)
      result.current.tap(500)
      result.current.tap(1000)
    })

    expect(result.current.taps).toEqual([0, 500, 1000])
    expect(result.current.bpm.bpm).toBe(120)
  })

  it('can undo and reset taps', () => {
    const { result } = renderHook(() => useTapBpm())

    act(() => {
      result.current.tap(0)
      result.current.tap(500)
      result.current.undo()
    })

    expect(result.current.taps).toEqual([0])

    act(() => {
      result.current.reset()
    })

    expect(result.current.taps).toEqual([])
  })

  it('changes display mode without changing recorded taps', () => {
    const { result } = renderHook(() => useTapBpm())

    act(() => {
      result.current.tap(0)
      result.current.tap(500)
      result.current.tap(1000)
      result.current.setDisplayMode('half')
    })

    expect(result.current.bpm.bpm).toBe(60)
    expect(result.current.taps).toEqual([0, 500, 1000])

    act(() => {
      result.current.setDisplayMode('double')
    })

    expect(result.current.bpm.bpm).toBe(240)
  })
})
