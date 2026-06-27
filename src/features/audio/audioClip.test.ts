import { describe, expect, it } from 'vitest'
import { encodeSelectionAsWav } from './audioClip'

describe('encodeSelectionAsWav', () => {
  it('encodes only the selected stereo range into a PCM WAV file', () => {
    const buffer = {
      sampleRate: 4,
      numberOfChannels: 2,
      length: 8,
      duration: 2,
      getChannelData: (channel: number) =>
        channel === 0
          ? new Float32Array([0, 0.25, 0.5, 0.75, 1, -0.25, -0.5, -1])
          : new Float32Array([0, -0.25, -0.5, -0.75, -1, 0.25, 0.5, 1]),
    } as AudioBuffer

    const wav = encodeSelectionAsWav(buffer, { start: 0.5, end: 1.5 })
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)

    expect(text(wav, 0, 4)).toBe('RIFF')
    expect(text(wav, 8, 12)).toBe('WAVE')
    expect(view.getUint16(22, true)).toBe(2)
    expect(view.getUint32(24, true)).toBe(4)
    expect(view.getUint32(40, true)).toBe(16)
  })
})

function text(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.slice(start, end))
}
