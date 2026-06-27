export const MIN_PIANO_OCTAVE = 2
export const DEFAULT_PIANO_OCTAVE = 4
export const MAX_PIANO_OCTAVE = 6

export const PIANO_PITCH_CLASSES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const
export const WHITE_PIANO_PITCH_CLASSES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const
export const BLACK_PIANO_PITCH_CLASSES = ['C#', 'Eb', 'F#', 'Ab', 'Bb'] as const

export type PianoPitchClass = (typeof PIANO_PITCH_CLASSES)[number]
export type PianoKey = `${PianoPitchClass}${number}`

const SEMITONES_FROM_C: Record<PianoPitchClass, number> = {
  C: 0,
  'C#': 1,
  D: 2,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  G: 7,
  Ab: 8,
  A: 9,
  Bb: 10,
  B: 11,
}

export function clampPianoOctave(octave: number): number {
  return Math.min(MAX_PIANO_OCTAVE, Math.max(MIN_PIANO_OCTAVE, octave))
}

export function getPianoOctaveKeys(octave: number): PianoKey[] {
  const clampedOctave = clampPianoOctave(octave)
  return PIANO_PITCH_CLASSES.map((pitchClass) => `${pitchClass}${clampedOctave}` as PianoKey)
}

export function frequencyForPianoKey(note: PianoKey): number {
  const match = note.match(/^([A-G](?:#|b)?)(\d)$/)
  if (!match) {
    throw new Error(`Unsupported piano key: ${note}`)
  }

  const [, pitchClass, octaveText] = match
  const octave = Number(octaveText)
  const midi = (octave + 1) * 12 + SEMITONES_FROM_C[pitchClass as PianoPitchClass]
  const frequency = 440 * 2 ** ((midi - 69) / 12)

  return Math.round(frequency * 100) / 100
}
