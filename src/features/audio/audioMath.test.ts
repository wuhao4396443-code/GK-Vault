import { describe, expect, it } from 'vitest'
import { formatDuration, formatKeyLabel, timeFromWaveformClick } from './audioMath'

describe('audio math', () => {
  it('formats duration as minutes and seconds', () => {
    expect(formatDuration(75.2)).toBe('1:15')
    expect(formatDuration(3.9)).toBe('0:04')
  })

  it('maps waveform click position to playback time', () => {
    expect(timeFromWaveformClick(250, 500, 120)).toBe(60)
    expect(timeFromWaveformClick(-20, 500, 120)).toBe(0)
    expect(timeFromWaveformClick(900, 500, 120)).toBe(120)
  })

  it('formats manual key labels', () => {
    expect(formatKeyLabel('C', 'major')).toBe('C Major')
    expect(formatKeyLabel('A', 'minor')).toBe('A Minor')
    expect(formatKeyLabel(null, null)).toBe('未定调')
  })
})
