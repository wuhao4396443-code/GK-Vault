import { ROOT_FOLDER } from './sampleLibrary'
import {
  SCENE_CATEGORY_OPTIONS,
  STYLE_CATEGORY_OPTIONS,
  type AssetFilterState,
  type AssetMetadataPatch,
  type AudioAsset,
  type LibraryView,
} from './types'

export function getSelectedAsset(assets: AudioAsset[], selectedAssetId: string | null): AudioAsset | null {
  if (assets.length === 0) return null
  return assets.find((asset) => asset.id === selectedAssetId) ?? assets[0]
}

export function updateAssetMetadata(
  assets: AudioAsset[],
  assetId: string,
  patch: AssetMetadataPatch,
): AudioAsset[] {
  return assets.map((asset) => {
    if (asset.id !== assetId) return asset

    const updatedAsset = { ...asset, ...patch }
    const roundedBpm = updatedAsset.bpm === null ? null : Math.round(updatedAsset.bpm)
    return {
      ...updatedAsset,
      bpm: roundedBpm,
      rating: clampRating(updatedAsset.rating),
      tags: syncMetadataTags(
        updatedAsset.tags,
        roundedBpm,
        updatedAsset.keyTonic,
        updatedAsset.keyMode,
        updatedAsset.composer,
        updatedAsset.sceneCategories,
        updatedAsset.styleCategories,
        updatedAsset.rating,
      ),
    }
  })
}

export function syncMetadataTags(
  tags: string[],
  bpm: AudioAsset['bpm'],
  keyTonic: AudioAsset['keyTonic'],
  keyMode: AudioAsset['keyMode'],
  composer: AudioAsset['composer'] = '',
  sceneCategories: AudioAsset['sceneCategories'] = [],
  styleCategories: AudioAsset['styleCategories'] = [],
  rating: AudioAsset['rating'] = 0,
): string[] {
  const userTags = tags.filter((tag) => !isMetadataTag(tag))
  const metadataTags: string[] = []

  if (bpm !== null && Number.isFinite(bpm)) {
    metadataTags.push(`bpm:${formatTagNumber(bpm)}`)
  }

  if (keyTonic && keyMode) {
    metadataTags.push(`key:${keyTonic} ${keyMode}`)
  }

  const nextComposer = composer.trim()
  if (nextComposer) {
    metadataTags.push(`composer:${nextComposer}`)
  }

  for (const sceneCategory of sceneCategories) {
    metadataTags.push(`scene:${sceneCategory}`)
  }

  for (const styleCategory of styleCategories) {
    metadataTags.push(`style:${styleCategory}`)
  }

  const nextRating = clampRating(rating)
  if (nextRating > 0) {
    metadataTags.push(`rating:${nextRating}`)
  }

  return [...userTags, ...metadataTags]
}

export function getLibraryViewTitle(libraryView: LibraryView): string {
  return libraryView.kind === 'library' ? 'Library' : libraryView.tag
}

export function getCustomTagOptions(assets: AudioAsset[], createdTags: string[] = []): string[] {
  return Array.from(
    new Set([
      ...createdTags.map(normalizeTag).filter(Boolean),
      ...assets.flatMap((asset) => asset.tags).filter((tag) => !isMetadataTag(tag)).map(normalizeTag).filter(Boolean),
    ]),
  ).sort((a, b) => a.localeCompare(b))
}

export function filterAssets(assets: AudioAsset[], filters: AssetFilterState): AudioAsset[] {
  const queryParts = filters.query
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter(Boolean)

  return assets.filter((asset) => {
    if (
      filters.selectedFolder !== ROOT_FOLDER &&
      asset.folderPath !== filters.selectedFolder &&
      !asset.folderPath.startsWith(`${filters.selectedFolder}/`)
    ) {
      return false
    }
    if (filters.libraryView.kind === 'custom-tag') {
      const selectedTag = filters.libraryView.tag.toLowerCase()
      if (!asset.tags.some((tag) => tag.toLowerCase() === selectedTag)) return false
    }
    if (filters.sceneCategories.length > 0 && !filters.sceneCategories.some((category) => asset.sceneCategories.includes(category))) {
      return false
    }
    if (filters.styleCategories.length > 0 && !filters.styleCategories.some((category) => asset.styleCategories.includes(category))) {
      return false
    }
    if (filters.minimumRating > 0 && asset.rating < filters.minimumRating) return false
    if (queryParts.length === 0) return true

    const searchableText = getSearchableText(asset)
    return queryParts.every((part) => searchableText.includes(part))
  })
}

export function toggleArrayValue<TValue extends string>(values: TValue[], value: TValue): TValue[] {
  return values.includes(value) ? values.filter((currentValue) => currentValue !== value) : [...values, value]
}

export function isMetadataTag(tag: string): boolean {
  return (
    /^bpm:/i.test(tag) ||
    /^key:/i.test(tag) ||
    /^composer:/i.test(tag) ||
    /^scene:/i.test(tag) ||
    /^style:/i.test(tag) ||
    /^rating:/i.test(tag)
  )
}

function formatTagNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

const searchableTextCache = new WeakMap<AudioAsset, string>()

function getSearchableText(asset: AudioAsset): string {
  const cached = searchableTextCache.get(asset)
  if (cached !== undefined) return cached

  const sceneText = SCENE_CATEGORY_OPTIONS.filter((option) => asset.sceneCategories.includes(option.value))
    .map((option) => `${option.label} ${option.searchText}`)
    .join(' ')
  const styleText = STYLE_CATEGORY_OPTIONS.filter((option) => asset.styleCategories.includes(option.value))
    .map((option) => `${option.label} ${option.searchText}`)
    .join(' ')

  const searchableText = [
    asset.name,
    asset.path,
    asset.folderPath,
    asset.bpm,
    asset.keyTonic,
    asset.keyMode,
    asset.composer,
    asset.tags.filter((tag) => !/^rating:/i.test(tag)).join(' '),
    sceneText,
    styleText,
  ]
    .filter((value) => value !== null && value !== undefined)
    .join(' ')
    .toLocaleLowerCase()

  searchableTextCache.set(asset, searchableText)
  return searchableText
}

function normalizeTag(tag: string): string {
  return tag.trim()
}

function clampRating(rating: number): number {
  if (!Number.isFinite(rating)) return 0
  return Math.max(0, Math.min(5, Math.round(rating)))
}
