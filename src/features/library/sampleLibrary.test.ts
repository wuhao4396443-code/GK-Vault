import { describe, expect, it } from 'vitest'
import { buildFolderTree } from './sampleLibrary'
import type { AudioAsset } from './types'

function asset(folderPath: string): AudioAsset {
  return {
    id: folderPath,
    name: `${folderPath}.wav`,
    path: `E:/Audio Library/${folderPath}.wav`,
    folderPath,
    durationSeconds: 1,
    bpm: null,
    keyTonic: null,
    keyMode: null,
    composer: '',
    tags: [],
    sceneCategories: [],
    styleCategories: [],
    rating: 0,
    sampleRate: 48000,
    channels: 2,
    waveformPeaks: [],
  }
}

describe('sample library folder tree', () => {
  it('builds a nested folder hierarchy with descendant counts', () => {
    const tree = buildFolderTree([
      asset('Loops/Organic'),
      asset('Beds/Synth'),
      asset('Hits/Impacts'),
      asset('Phrases/Piano'),
    ])
    const beds = tree.find((node) => node.path === 'Beds')

    expect(beds).toMatchObject({
      name: 'Beds',
      path: 'Beds',
      count: 1,
    })
    expect(beds?.children).toEqual([
      expect.objectContaining({
        name: 'Synth',
        path: 'Beds/Synth',
        count: 1,
        children: [],
      }),
    ])
    expect(tree.map((node) => node.path)).toEqual(['Beds', 'Hits', 'Loops', 'Phrases'])
  })
})
