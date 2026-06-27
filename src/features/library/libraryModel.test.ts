import { describe, expect, it } from 'vitest'
import type { AudioAsset } from './types'
import {
  filterAssets,
  getCustomTagOptions,
  getLibraryViewTitle,
  getSelectedAsset,
  updateAssetMetadata,
} from './libraryModel'

const assets: AudioAsset[] = [
  {
    id: 'a',
    name: 'Dust Loop.wav',
    path: 'D:/Library/Loops/Dust Loop.wav',
    folderPath: 'Loops',
    durationSeconds: 12.4,
    bpm: 96,
    keyTonic: 'C',
    keyMode: 'minor',
    composer: 'Lin',
    tags: ['loop', 'dust'],
    sceneCategories: ['exploration-ambient'],
    styleCategories: ['ambient'],
    rating: 4,
    sampleRate: 48000,
    channels: 2,
    waveformPeaks: [0.1, 0.4, 0.2],
  },
  {
    id: 'b',
    name: 'Impact.wav',
    path: 'D:/Library/Hits/Impact.wav',
    folderPath: 'Hits',
    durationSeconds: 3.1,
    bpm: null,
    keyTonic: null,
    keyMode: null,
    composer: '',
    tags: ['hit'],
    sceneCategories: ['combat-battle'],
    styleCategories: ['hybrid'],
    rating: 2,
    sampleRate: 96000,
    channels: 1,
    waveformPeaks: [0.9, 0.2],
  },
]

describe('library model', () => {
  it('gets the selected asset by id', () => {
    expect(getSelectedAsset(assets, 'b')?.name).toBe('Impact.wav')
  })

  it('falls back to the first asset when selected id is missing', () => {
    expect(getSelectedAsset(assets, 'missing')?.id).toBe('a')
  })

  it('updates metadata immutably', () => {
    const updated = updateAssetMetadata(assets, 'a', {
      bpm: 100,
      keyTonic: 'D',
      keyMode: 'major',
      composer: 'Chen',
      tags: ['loop', 'warm', 'bpm:100', 'key:D major', 'composer:Chen', 'scene:exploration-ambient', 'style:ambient', 'rating:4'],
    })

    expect(updated[0]).toMatchObject({
      bpm: 100,
      keyTonic: 'D',
      keyMode: 'major',
      composer: 'Chen',
      tags: ['loop', 'warm', 'bpm:100', 'key:D major', 'composer:Chen', 'scene:exploration-ambient', 'style:ambient', 'rating:4'],
    })
    expect(assets[0].bpm).toBe(96)
  })

  it('keeps BPM and key metadata tags synchronized', () => {
    const updated = updateAssetMetadata(assets, 'a', {
      bpm: 128,
      keyTonic: 'D',
      keyMode: 'minor',
      tags: ['loop', 'bpm:96', 'key:C minor'],
    })

    expect(updated[0].tags).toEqual([
      'loop',
      'bpm:128',
      'key:D minor',
      'composer:Lin',
      'scene:exploration-ambient',
      'style:ambient',
      'rating:4',
    ])
  })

  it('keeps composer metadata tags synchronized', () => {
    const updated = updateAssetMetadata(assets, 'a', {
      composer: 'Yoko Shimomura',
      tags: ['loop', 'composer:Old Name'],
    })

    expect(updated[0].tags).toContain('composer:Yoko Shimomura')
    expect(updated[0].tags).not.toContain('composer:Old Name')
  })

  it('rounds manually edited BPM before storing and syncing tags', () => {
    const updated = updateAssetMetadata(assets, 'a', {
      bpm: 123.6,
      tags: ['loop'],
    })

    expect(updated[0].bpm).toBe(124)
    expect(updated[0].tags).toContain('bpm:124')
  })

  it('keeps scene style and rating metadata tags synchronized', () => {
    const updated = updateAssetMetadata(assets, 'a', {
      sceneCategories: ['combat-battle', 'boss-theme'],
      styleCategories: ['orchestral'],
      rating: 5,
      tags: ['loop', 'scene:exploration-ambient', 'style:ambient', 'rating:4'],
    })

    expect(updated[0].tags).toEqual([
      'loop',
      'bpm:96',
      'key:C minor',
      'composer:Lin',
      'scene:combat-battle',
      'scene:boss-theme',
      'style:orchestral',
      'rating:5',
    ])
  })

  it('derives custom tag options without metadata tags', () => {
    expect(getCustomTagOptions(assets)).toEqual(['dust', 'hit', 'loop'])
  })

  it('returns Library by default and selected custom tag text for tag collections', () => {
    expect(getLibraryViewTitle({ kind: 'library' })).toBe('Library')
    expect(getLibraryViewTitle({ kind: 'custom-tag', tag: 'combat' })).toBe('combat')
  })

  it('filters assets by folder custom tag query classification and rating', () => {
    const filtered = filterAssets(assets, {
      selectedFolder: 'Loops',
      libraryView: { kind: 'custom-tag', tag: 'dust' },
      query: 'D:/Library 96 ambient',
      sceneCategories: ['exploration-ambient'],
      styleCategories: ['ambient'],
      minimumRating: 4,
    })

    expect(filtered.map((asset) => asset.id)).toEqual(['a'])
  })

  it('does not match search queries by rating text', () => {
    const filtered = filterAssets(assets, {
      selectedFolder: 'Loops',
      libraryView: { kind: 'library' },
      query: 'rating:4',
      sceneCategories: [],
      styleCategories: [],
      minimumRating: 0,
    })

    expect(filtered).toEqual([])
  })

  it('includes descendant folders when filtering by a parent folder', () => {
    const filtered = filterAssets(
      [
        ...assets,
        {
          ...assets[0],
          id: 'nested-loop',
          folderPath: 'Loops/Organic',
        },
      ],
      {
        selectedFolder: 'Loops',
        libraryView: { kind: 'library' },
        query: '',
        sceneCategories: [],
        styleCategories: [],
        minimumRating: 0,
      },
    )

    expect(filtered.map((asset) => asset.id)).toEqual(['a', 'nested-loop'])
  })
})
