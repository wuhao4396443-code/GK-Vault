import type { KeyMode, KeyTonic } from '../library/types'

export function formatDuration(durationSeconds: number): string {
  const rounded = Math.round(durationSeconds)
  const minutes = Math.floor(rounded / 60)
  const seconds = rounded % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

export function timeFromWaveformClick(x: number, width: number, durationSeconds: number): number {
  if (width <= 0 || durationSeconds <= 0) return 0
  const ratio = Math.min(1, Math.max(0, x / width))
  return Math.round(ratio * durationSeconds * 100) / 100
}

export function formatKeyLabel(tonic: KeyTonic | null, mode: KeyMode | null): string {
  if (!tonic || !mode) return '未定调'
  return `${tonic} ${mode === 'major' ? 'Major' : 'Minor'}`
}
