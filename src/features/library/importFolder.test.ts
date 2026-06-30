import { describe, expect, it } from 'vitest'
import { createAudioAssetsFromImportedFiles } from './importFolder'

describe('folder import helpers', () => {
  it('creates audio assets from imported folder files with the imported root folder preserved', async () => {
    const assets = await createAudioAssetsFromImportedFiles([
      {
        name: 'Kick 128.wav',
        path: 'D:/Samples/Drums/Kick 128.wav',
        folderPath: 'Samples/Drums',
      },
      {
        name: 'Notes.txt',
        path: 'D:/Samples/Notes.txt',
        folderPath: 'Samples',
      },
      {
        name: 'Pad Loop.mp3',
        path: 'D:/Samples/Synth/Pad Loop.mp3',
        folderPath: 'Samples/Synth',
      },
      {
        name: 'Long Stem.flac',
        path: 'D:/Samples/Stems/Long Stem.flac',
        folderPath: 'Samples/Stems',
      },
    ])

    expect(assets).toHaveLength(3)
    expect(assets[0]).toMatchObject({
      name: 'Kick 128.wav',
      folderPath: 'Samples/Drums',
      bpm: null,
      tags: [],
      sceneCategories: [],
      styleCategories: [],
      rating: 0,
    })
    expect(assets[1]).toMatchObject({
      name: 'Pad Loop.mp3',
      folderPath: 'Samples/Synth',
      bpm: null,
      tags: ['composer:Pad Loop'],
    })
    expect(assets[2]).toMatchObject({
      name: 'Long Stem.flac',
      folderPath: 'Samples/Stems',
      bpm: null,
    })
    expect(assets[0].waveformPeaks).toEqual([])
    expect(assets[0].durationSeconds).toBe(0)
  })
})
