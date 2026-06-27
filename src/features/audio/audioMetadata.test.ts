import { describe, expect, it } from 'vitest'
import { extractEmbeddedMetadata, inferComposerFromFileInfo } from './audioMetadata'

describe('audio metadata helpers', () => {
  it('extracts composer text from an ID3 TCOM frame', () => {
    const tag = makeId3TextTag('TCOM', 'Ryuichi Sakamoto')

    expect(extractEmbeddedMetadata(toArrayBuffer(tag))).toMatchObject({
      composer: 'Ryuichi Sakamoto',
    })
  })

  it('infers a composer-like person name from file naming patterns', () => {
    expect(
      inferComposerFromFileInfo({
        name: 'Austin Wintory - Boss Theme.wav',
        path: 'D:/Vault/Austin Wintory/Boss Theme.wav',
        folderPath: 'Vault/Austin Wintory',
      }),
    ).toBe('Austin Wintory')
  })
})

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
