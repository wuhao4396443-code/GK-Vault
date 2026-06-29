import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { formatDuration, formatKeyLabel } from '../../audio/audioMath'
import {
  SCENE_CATEGORY_OPTIONS,
  STYLE_CATEGORY_OPTIONS,
  type AssetColumnKey,
  type AudioAsset,
  type SceneCategory,
  type StyleCategory,
} from '../types'

interface AssetTableProps {
  assets: AudioAsset[]
  selectedAssetId: string | null
  visibleColumns?: AssetColumnKey[]
  ratingSortActive?: boolean
  onDropFiles?: (files: FileList) => void
  onLocateAsset?: (asset: AudioAsset) => void
  onSelectAsset: (assetId: string) => void
  onRateAsset: (assetId: string, rating: number) => void
  onToggleRatingSort?: () => void
}

const DEFAULT_VISIBLE_COLUMNS: AssetColumnKey[] = [
  'cover',
  'name',
  'bpm',
  'key',
  'composer',
  'scene',
  'style',
  'rating',
  'duration',
]

type ResizableColumnKey = AssetColumnKey

const INITIAL_COLUMN_WIDTHS: Record<ResizableColumnKey, number> = {
  bpm: 8,
  composer: 12,
  cover: 5,
  duration: 7,
  key: 9,
  name: 32,
  rating: 8,
  scene: 11,
  style: 11,
}

export function AssetTable({
  assets,
  onDropFiles,
  onLocateAsset,
  onRateAsset,
  onSelectAsset,
  onToggleRatingSort,
  ratingSortActive = false,
  selectedAssetId,
  visibleColumns = DEFAULT_VISIBLE_COLUMNS,
}: AssetTableProps) {
  const tableRef = useRef<HTMLTableElement | null>(null)
  const [columnWidths, setColumnWidths] = useState(INITIAL_COLUMN_WIDTHS)
  const [contextMenu, setContextMenu] = useState<{ asset: AudioAsset; x: number; y: number } | null>(null)
  const hasColumn = (column: AssetColumnKey) => visibleColumns.includes(column)
  const columnStyle = {
    '--asset-bpm-column-width': `${columnWidths.bpm}%`,
    '--asset-composer-column-width': `${columnWidths.composer}%`,
    '--asset-cover-column-width': `${columnWidths.cover}%`,
    '--asset-duration-column-width': `${columnWidths.duration}%`,
    '--asset-key-column-width': `${columnWidths.key}%`,
    '--asset-name-column-width': `${columnWidths.name}%`,
    '--asset-rating-column-width': `${columnWidths.rating}%`,
    '--asset-scene-column-width': `${columnWidths.scene}%`,
    '--asset-style-column-width': `${columnWidths.style}%`,
  } as CSSProperties

  const startColumnResize = (column: ResizableColumnKey, event: PointerEvent<HTMLSpanElement>) => {
    event.preventDefault()
    event.stopPropagation()

    const startX = event.clientX
    const startWidth = columnWidths[column]
    const tableWidth = tableRef.current?.getBoundingClientRect().width ?? 1

    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      const delta = ((moveEvent.clientX - startX) / tableWidth) * 100
      setColumnWidths((currentWidths) => ({
        ...currentWidths,
        [column]: clampColumnWidth(startWidth + delta, column),
      }))
    }

    const handlePointerUp = () => {
      document.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('pointerup', handlePointerUp)
    }

    document.addEventListener('pointermove', handlePointerMove)
    document.addEventListener('pointerup', handlePointerUp)
  }

  useEffect(() => {
    if (!contextMenu) return

    const closeMenu = () => setContextMenu(null)
    document.addEventListener('pointerdown', closeMenu)
    document.addEventListener('scroll', closeMenu, true)
    window.addEventListener('blur', closeMenu)
    return () => {
      document.removeEventListener('pointerdown', closeMenu)
      document.removeEventListener('scroll', closeMenu, true)
      window.removeEventListener('blur', closeMenu)
    }
  }, [contextMenu])

  return (
    <section
      className="asset-table-panel"
      aria-label="音频列表区域"
      onDragOver={(event) => {
        if (!onDropFiles) return
        event.preventDefault()
      }}
      onDrop={(event) => {
        if (!onDropFiles || event.dataTransfer.files.length === 0) return
        event.preventDefault()
        onDropFiles(event.dataTransfer.files)
      }}
    >
      <div className="panel-heading table-heading">
        <div>
          <h2>音频列表</h2>
        </div>
        <span className="asset-count">{assets.length} 个文件</span>
      </div>

      <div className="table-scroll">
        <table aria-label="音频列表" className="asset-table" ref={tableRef} style={columnStyle}>
          <colgroup>
            {hasColumn('cover') ? <col className="asset-col-cover" /> : null}
            {hasColumn('name') ? <col className="asset-col-name" /> : null}
            {hasColumn('bpm') ? <col className="asset-col-bpm" /> : null}
            {hasColumn('key') ? <col className="asset-col-key" /> : null}
            {hasColumn('composer') ? <col className="asset-col-composer" /> : null}
            {hasColumn('scene') ? <col className="asset-col-scene" /> : null}
            {hasColumn('style') ? <col className="asset-col-style" /> : null}
            {hasColumn('rating') ? <col className="asset-col-rating" /> : null}
            {hasColumn('duration') ? <col className="asset-col-duration" /> : null}
          </colgroup>
          <thead>
            <tr>
              {hasColumn('cover') ? <ResizableHeader column="cover" label="封面" onResizeStart={startColumnResize} /> : null}
              {hasColumn('name') ? <ResizableHeader column="name" label="名称" onResizeStart={startColumnResize} /> : null}
              {hasColumn('bpm') ? <ResizableHeader column="bpm" label="BPM" onResizeStart={startColumnResize} /> : null}
              {hasColumn('key') ? <ResizableHeader column="key" label="调性" onResizeStart={startColumnResize} /> : null}
              {hasColumn('composer') ? <ResizableHeader column="composer" label="作曲家" onResizeStart={startColumnResize} /> : null}
              {hasColumn('scene') ? <ResizableHeader column="scene" label="功能" onResizeStart={startColumnResize} /> : null}
              {hasColumn('style') ? <ResizableHeader column="style" label="风格" onResizeStart={startColumnResize} /> : null}
              {hasColumn('rating') ? (
                <th>
                  <button
                    aria-pressed={ratingSortActive}
                    className={`rating-sort-button${ratingSortActive ? ' active' : ''}`}
                    onClick={onToggleRatingSort}
                    type="button"
                  >
                    推荐
                  </button>
                  <span
                    aria-label="调整推荐列宽"
                    className="column-resizer"
                    onPointerDown={(event) => startColumnResize('rating', event)}
                    role="separator"
                  />
                </th>
              ) : null}
              {hasColumn('duration') ? <ResizableHeader column="duration" label="长度" onResizeStart={startColumnResize} /> : null}
            </tr>
          </thead>
          <tbody>
            {assets.map((asset) => (
              <tr
                className={asset.id === selectedAssetId ? 'selected' : ''}
                key={asset.id}
                onContextMenu={(event) => {
                  if (!onLocateAsset) return
                  event.preventDefault()
                  onSelectAsset(asset.id)
                  setContextMenu({ asset, x: event.clientX, y: event.clientY })
                }}
                onClick={() => onSelectAsset(asset.id)}
                tabIndex={0}
              >
                {hasColumn('cover') ? (
                  <td>
                    <span
                      className="album-thumb"
                      aria-hidden="true"
                      style={asset.albumArtUrl ? { backgroundImage: `url(${asset.albumArtUrl})` } : undefined}
                    />
                  </td>
                ) : null}
                {hasColumn('name') ? (
                  <td>
                    <button
                      aria-label={`选择 ${asset.name}`}
                      className="asset-select-button"
                      onClick={() => onSelectAsset(asset.id)}
                      type="button"
                    >
                      <span className="asset-name">{asset.name}</span>
                    </button>
                  </td>
                ) : null}
                {hasColumn('bpm') ? <td>{asset.bpm ?? '未测'}</td> : null}
                {hasColumn('key') ? <td>{formatKeyLabel(asset.keyTonic, asset.keyMode)}</td> : null}
                {hasColumn('composer') ? <td>{asset.composer || '未填写'}</td> : null}
                {hasColumn('scene') ? (
                  <td>
                    <CategoryChips values={asset.sceneCategories} type="scene" />
                  </td>
                ) : null}
                {hasColumn('style') ? (
                  <td>
                    <CategoryChips values={asset.styleCategories} type="style" />
                  </td>
                ) : null}
                {hasColumn('rating') ? (
                  <td>
                    <span aria-label={`${asset.name} 推荐星级`} className="table-rating">
                      {[1, 2, 3, 4, 5].map((rating) => (
                        <button
                          aria-label={`表格设置 ${asset.name} ${rating} 星`}
                          className={asset.rating >= rating ? 'selected' : ''}
                          key={rating}
                          onClick={(event) => {
                            event.stopPropagation()
                            onSelectAsset(asset.id)
                            onRateAsset(asset.id, asset.rating === rating ? 0 : rating)
                          }}
                          type="button"
                        >
                          ★
                        </button>
                      ))}
                    </span>
                  </td>
                ) : null}
                {hasColumn('duration') ? <td>{formatDuration(asset.durationSeconds)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
        {contextMenu ? (
          <div
            aria-label={`${contextMenu.asset.name} 菜单`}
            className="asset-context-menu"
            onPointerDown={(event) => event.stopPropagation()}
            role="menu"
            style={{ left: contextMenu.x, top: contextMenu.y }}
          >
            <button
              onClick={() => {
                onLocateAsset?.(contextMenu.asset)
                setContextMenu(null)
              }}
              role="menuitem"
              type="button"
            >
              定位到文件资源管理器
            </button>
          </div>
        ) : null}
      </div>
    </section>
  )
}

function ResizableHeader({
  column,
  label,
  onResizeStart,
}: {
  column: ResizableColumnKey
  label: string
  onResizeStart: (column: ResizableColumnKey, event: PointerEvent<HTMLSpanElement>) => void
}) {
  return (
    <th>
      {label}
      <span
        aria-label={`调整${label}列宽`}
        className="column-resizer"
        onPointerDown={(event) => onResizeStart(column, event)}
        role="separator"
      />
    </th>
  )
}

function clampColumnWidth(width: number, column: ResizableColumnKey): number {
  const minimumWidthByColumn: Record<ResizableColumnKey, number> = {
    bpm: 5,
    composer: 7,
    cover: 4,
    duration: 5,
    key: 6,
    name: 18,
    rating: 6,
    scene: 7,
    style: 7,
  }
  const maximumWidthByColumn: Record<ResizableColumnKey, number> = {
    bpm: 14,
    composer: 24,
    cover: 8,
    duration: 14,
    key: 16,
    name: 48,
    rating: 16,
    scene: 24,
    style: 24,
  }
  const minimumWidth = minimumWidthByColumn[column]
  const maximumWidth = maximumWidthByColumn[column]
  return Math.min(maximumWidth, Math.max(minimumWidth, Math.round(width * 10) / 10))
}

function CategoryChips({
  values,
  type,
}: {
  values: SceneCategory[] | StyleCategory[]
  type: 'scene' | 'style'
}) {
  const options = type === 'scene' ? SCENE_CATEGORY_OPTIONS : STYLE_CATEGORY_OPTIONS
  return (
    <span className="table-chip-line">
      {values.length === 0
        ? '未设'
        : values.slice(0, 2).map((value) => {
            const option = options.find((currentOption) => currentOption.value === value)
            return (
              <span className="table-chip" key={value}>
                {option?.label ?? value}
              </span>
            )
          })}
    </span>
  )
}
