import { describe, expect, it } from 'vitest'
import { SAMPLE_AUDIO_ASSETS, buildFolderTree } from './sampleLibrary'

describe('sample library folder tree', () => {
  it('builds a nested folder hierarchy with descendant counts', () => {
    const tree = buildFolderTree(SAMPLE_AUDIO_ASSETS)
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
