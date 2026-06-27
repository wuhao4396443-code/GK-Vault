import { describe, expect, it } from 'vitest'
import { clampPianoOctave, frequencyForPianoKey, getPianoOctaveKeys } from './piano'

describe('piano helpers', () => {
  it('uses A4 as 440 Hz', () => {
    expect(frequencyForPianoKey('A4')).toBe(440)
  })

  it('calculates equal-tempered note frequencies', () => {
    expect(frequencyForPianoKey('C4')).toBeCloseTo(261.63, 2)
    expect(frequencyForPianoKey('C5')).toBeCloseTo(523.25, 2)
  })

  it('builds a single real piano octave from C through B', () => {
    expect(getPianoOctaveKeys(4)).toEqual(['C4', 'C#4', 'D4', 'Eb4', 'E4', 'F4', 'F#4', 'G4', 'Ab4', 'A4', 'Bb4', 'B4'])
  })

  it('limits octave shifting to two octaves around C4', () => {
    expect(clampPianoOctave(1)).toBe(2)
    expect(clampPianoOctave(4)).toBe(4)
    expect(clampPianoOctave(7)).toBe(6)
  })
})
