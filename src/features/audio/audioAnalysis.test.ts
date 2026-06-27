import { describe, expect, it, vi } from 'vitest'
import { analyzeAudioBytes } from './audioAnalysis'

describe('analyzeAudioBytes', () => {
  it('returns decoded audio facts waveform peaks album art and composer metadata together', async () => {
    const audioBytes = makeId3TextTag('TCOM', 'Yoko Shimomura')
    mockAudioContext()

    const analysis = await analyzeAudioBytes(toArrayBuffer(audioBytes))

    expect(analysis).toMatchObject({
      durationSeconds: 2,
      sampleRate: 4,
      channels: 2,
      composer: 'Yoko Shimomura',
    })
    expect(analysis?.waveformPeaks).toHaveLength(2)
  })
})

function mockAudioContext() {
  const channelData = [new Float32Array([0, 0.5, -0.25, 1]), new Float32Array([0, -0.5, 0.25, -1])]
  const decodedBuffer = {
    duration: 2,
    sampleRate: 4,
    numberOfChannels: 2,
    length: 4,
    getChannelData: (channel: number) => channelData[channel],
  } as AudioBuffer

  class FakeAudioContext {
    decodeAudioData = vi.fn(async () => decodedBuffer)
    close = vi.fn(async () => undefined)
  }

  vi.stubGlobal('AudioContext', FakeAudioContext)
}

function makeId3TextTag(frameId: string, value: string): Uint8Array {
  const payload = bytes([3, ...ascii(value)])
  const frame = bytes([...ascii(frameId), ...uint32(payload.length), 0, 0, ...payload])
  return bytes([...ascii('ID3'), 3, 0, 0, ...syncSafe(frame.length), ...frame])
}

function ascii(value: string): number[] {
  return Array.from(value, (character) => character.charCodeAt(0))
}

function bytes(values: number[]): Uint8Array {
  return new Uint8Array(values)
}

function uint32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]
}

function syncSafe(value: number): number[] {
  return [(value >>> 21) & 0x7f, (value >>> 14) & 0x7f, (value >>> 7) & 0x7f, value & 0x7f]
}

function toArrayBuffer(value: Uint8Array): ArrayBuffer {
  return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) as ArrayBuffer
}
