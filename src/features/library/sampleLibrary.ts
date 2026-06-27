import type { AudioAsset, FolderTreeNode, WaveformChannelPeaks } from './types'

function makePeaks(seed: number, count = 96): WaveformChannelPeaks[] {
  const left = Array.from({ length: count }, (_, index) => {
    const slow = Math.sin((index + seed) * 0.32) * 0.28
    const fast = Math.sin((index + seed) * 1.17) * 0.18
    const transient = index % (7 + (seed % 4)) === 0 ? 0.22 : 0
    return Math.min(0.98, Math.max(0.08, 0.42 + slow + fast + transient))
  })
  const right = Array.from({ length: count }, (_, index) => {
    const slow = Math.sin((index + seed + 5) * 0.27) * 0.25
    const fast = Math.sin((index + seed) * 1.04) * 0.16
    const transient = index % (9 + (seed % 3)) === 0 ? 0.2 : 0
    return Math.min(0.98, Math.max(0.08, 0.38 + slow + fast + transient))
  })
  return [
    { positive: left, negative: left.map((peak, index) => Math.max(0.06, peak * (index % 3 === 0 ? 0.82 : 0.58))) },
    { positive: right, negative: right.map((peak, index) => Math.max(0.06, peak * (index % 4 === 0 ? 0.76 : 0.64))) },
  ]
}

export const SAMPLE_AUDIO_ASSETS: AudioAsset[] = [
  {
    id: 'dust-loop',
    name: 'Dust Loop 096.wav',
    path: 'E:/Audio Library/Loops/Dust Loop 096.wav',
    folderPath: 'Loops/Organic',
    durationSeconds: 16,
    bpm: 96,
    keyTonic: 'C',
    keyMode: 'minor',
    composer: 'Lin',
    tags: ['loop', 'dust', 'organic'],
    sceneCategories: ['exploration-ambient'],
    styleCategories: ['ambient'],
    rating: 4,
    sampleRate: 48000,
    channels: 2,
    waveformPeaks: makePeaks(3),
  },
  {
    id: 'neon-bed',
    name: 'Neon Bed 124.wav',
    path: 'E:/Audio Library/Beds/Neon Bed 124.wav',
    folderPath: 'Beds/Synth',
    durationSeconds: 42.7,
    bpm: 124,
    keyTonic: 'F#',
    keyMode: 'minor',
    composer: 'Wu',
    tags: ['bed', 'synth', 'pulse'],
    sceneCategories: ['combat-battle'],
    styleCategories: ['hybrid', 'electronic'],
    rating: 4,
    sampleRate: 48000,
    channels: 2,
    waveformPeaks: makePeaks(11),
  },
  {
    id: 'impact-glass',
    name: 'Glass Impact.wav',
    path: 'E:/Audio Library/Hits/Glass Impact.wav',
    folderPath: 'Hits/Impacts',
    durationSeconds: 3.3,
    bpm: null,
    keyTonic: null,
    keyMode: null,
    composer: '',
    tags: ['hit', 'glass'],
    sceneCategories: ['cinematic-narrative'],
    styleCategories: ['hybrid'],
    rating: 2,
    sampleRate: 96000,
    channels: 2,
    waveformPeaks: makePeaks(21, 64),
  },
  {
    id: 'piano-phrase',
    name: 'Piano Phrase 072.wav',
    path: 'E:/Audio Library/Phrases/Piano Phrase 072.wav',
    folderPath: 'Phrases/Piano',
    durationSeconds: 24.4,
    bpm: 72,
    keyTonic: 'Eb',
    keyMode: 'major',
    composer: 'Chen',
    tags: ['piano', 'phrase', 'warm'],
    sceneCategories: ['exploration-ambient'],
    styleCategories: ['orchestral'],
    rating: 3,
    sampleRate: 48000,
    channels: 2,
    waveformPeaks: makePeaks(37),
  },
]

export const ROOT_FOLDER = '全部文件'

type MutableFolderTreeNode = Omit<FolderTreeNode, 'children'> & {
  children: MutableFolderTreeNode[]
  childIndex: Map<string, MutableFolderTreeNode>
}

export function getSampleFolders(assets: AudioAsset[]): string[] {
  return [
    ROOT_FOLDER,
    ...Array.from(new Set(assets.map((asset) => asset.folderPath))).sort((a, b) => a.localeCompare(b)),
  ]
}

export function buildFolderTree(assets: AudioAsset[]): FolderTreeNode[] {
  const roots: MutableFolderTreeNode[] = []
  const rootIndex = new Map<string, MutableFolderTreeNode>()

  for (const asset of assets) {
    const parts = asset.folderPath
      .split(/[\\/]+/)
      .map((part) => part.trim())
      .filter(Boolean)

    let currentNodes = roots
    let currentIndex = rootIndex
    let currentPath = ''

    for (const part of parts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part
      let node = currentIndex.get(part)

      if (!node) {
        node = {
          id: currentPath,
          name: part,
          path: currentPath,
          count: 0,
          children: [],
          childIndex: new Map(),
        }
        currentIndex.set(part, node)
        currentNodes.push(node)
      }

      node.count += 1
      currentNodes = node.children
      currentIndex = node.childIndex
    }
  }

  return stripFolderIndexes(roots)
}

function stripFolderIndexes(nodes: MutableFolderTreeNode[]): FolderTreeNode[] {
  return nodes
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((node) => ({
      id: node.id,
      name: node.name,
      path: node.path,
      count: node.count,
      children: stripFolderIndexes(node.children),
    }))
}
