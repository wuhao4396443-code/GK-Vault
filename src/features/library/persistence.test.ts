import { describe, expect, it } from 'vitest'
import { normalizeAudioAssets, serializeAssetForPersistence } from './AudioLibraryApp'
import type { AudioAsset } from './types'

function makeAsset(overrides: Partial<AudioAsset> = {}): AudioAsset {
  return {
    id: 'a',
    name: 'Track.wav',
    path: 'D:/Library/Track.wav',
    folderPath: 'Library',
    durationSeconds: 10,
    bpm: 120,
    keyTonic: 'C',
    keyMode: 'major',
    composer: 'Composer',
    tags: ['loop'],
    sceneCategories: ['exploration-ambient'],
    styleCategories: ['ambient'],
    rating: 3,
    sampleRate: 48000,
    channels: 2,
    waveformPeaks: [0.1, 0.5],
    ...overrides,
  }
}

// Simulates the real persistence path: serialize -> JSON to disk -> read back -> normalize.
function roundTrip(asset: AudioAsset): AudioAsset {
  const serialized = serializeAssetForPersistence(asset)
  const onDisk = JSON.parse(JSON.stringify([serialized]))
  const [restored] = normalizeAudioAssets(onDisk)
  return restored
}

describe('asset persistence round trip', () => {
  it('keeps albumArtUrl across a save/load cycle', () => {
    const restored = roundTrip(makeAsset({ albumArtUrl: 'data:image/png;base64,AAAA' }))
    expect(restored.albumArtUrl).toBe('data:image/png;base64,AAAA')
  })

  it('keeps the metadataScanned flag across a save/load cycle', () => {
    const restored = roundTrip(makeAsset({ metadataScanned: true }))
    expect(restored.metadataScanned).toBe(true)
  })

  it('does not invent optional fields that were absent', () => {
    const restored = roundTrip(makeAsset())
    expect(restored.albumArtUrl).toBeUndefined()
    expect(restored.metadataScanned).toBeUndefined()
  })

  it('drops waveform peaks so persisted state stays small', () => {
    const serialized = serializeAssetForPersistence(makeAsset({ waveformPeaks: [0.1, 0.2, 0.3] }))
    expect(serialized.waveformPeaks).toEqual([])
  })

  it('preserves core metadata fields through the round trip', () => {
    const restored = roundTrip(makeAsset({ bpm: 128, composer: 'Lin', rating: 5 }))
    expect(restored.bpm).toBe(128)
    expect(restored.composer).toBe('Lin')
    expect(restored.rating).toBe(5)
  })
})
