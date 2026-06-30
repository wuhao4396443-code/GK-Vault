import type { AssetColumnKey } from './types'

export type AssetColumnWidths = Record<AssetColumnKey, number>

export const DEFAULT_ASSET_COLUMN_WIDTHS: AssetColumnWidths = {
  bpm: 8,
  composer: 10,
  cover: 5,
  duration: 6,
  key: 8,
  name: 26,
  rating: 7,
  scene: 10,
  style: 10,
  tags: 12,
}
