import { describe, expect, it } from 'vitest'
import { extractAlbumArtDataUrl } from './albumArt'

describe('extractAlbumArtDataUrl', () => {
  it('extracts an ID3v2 APIC image as a data URL', () => {
    const imageBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])
    const framePayload = bytes([
      0,
      ...ascii('image/jpeg'),
      0,
      3,
      ...ascii('Cover'),
      0,
      ...imageBytes,
    ])
    const frame = bytes([
      ...ascii('APIC'),
      ...uint32(framePayload.length),
      0,
      0,
      ...framePayload,
    ])
    const tag = bytes([...ascii('ID3'), 3, 0, 0, ...syncSafe(frame.length), ...frame])

    expect(extractAlbumArtDataUrl(toArrayBuffer(tag))).toBe('data:image/jpeg;base64,/9j/2Q==')
  })

  it('extracts an ID3 APIC image embedded in a WAV RIFF chunk', () => {
    const imageBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47])
    const framePayload = bytes([0, ...ascii('image/png'), 0, 3, 0, ...imageBytes])
    const frame = bytes([...ascii('APIC'), ...uint32(framePayload.length), 0, 0, ...framePayload])
    const id3 = bytes([...ascii('ID3'), 3, 0, 0, ...syncSafe(frame.length), ...frame])
    const riff = bytes([
      ...ascii('RIFF'),
      ...uint32le(4 + 8 + id3.length),
      ...ascii('WAVE'),
      ...ascii('id3 '),
      ...uint32le(id3.length),
      ...id3,
    ])

    expect(extractAlbumArtDataUrl(toArrayBuffer(riff))).toBe('data:image/png;base64,iVBORw==')
  })

  it('extracts a FLAC picture block as a data URL', () => {
    const imageBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])
    const pictureBlock = bytes([
      ...uint32(3),
      ...uint32(ascii('image/jpeg').length),
      ...ascii('image/jpeg'),
      ...uint32(0),
      ...uint32(100),
      ...uint32(100),
      ...uint32(24),
      ...uint32(0),
      ...uint32(imageBytes.length),
      ...imageBytes,
    ])
    const flac = bytes([
      ...ascii('fLaC'),
      0x80 | 6,
      ...uint24(pictureBlock.length),
      ...pictureBlock,
    ])

    expect(extractAlbumArtDataUrl(toArrayBuffer(flac))).toBe('data:image/jpeg;base64,/9j/2Q==')
  })

  it('does not throw on malformed FLAC picture metadata', () => {
    const malformedPictureBlock = bytes([
      ...uint32(3),
      ...uint32(0xff_ff_ff_ff),
      ...ascii('image/jpeg'),
    ])
    const flac = bytes([
      ...ascii('fLaC'),
      0x80 | 6,
      ...uint24(malformedPictureBlock.length),
      ...malformedPictureBlock,
    ])

    expect(() => extractAlbumArtDataUrl(toArrayBuffer(flac))).not.toThrow()
    expect(extractAlbumArtDataUrl(toArrayBuffer(flac))).toBeUndefined()
  })
})

function ascii(value: string): number[] {
  return Array.from(value, (character) => character.charCodeAt(0))
}

function bytes(values: number[]): Uint8Array {
  return new Uint8Array(values)
}

function uint32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]
}

function uint32le(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff]
}

function uint24(value: number): number[] {
  return [(value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]
}

function syncSafe(value: number): number[] {
  return [(value >>> 21) & 0x7f, (value >>> 14) & 0x7f, (value >>> 7) & 0x7f, value & 0x7f]
}

function toArrayBuffer(value: Uint8Array): ArrayBuffer {
  return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) as ArrayBuffer
}
