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
import { DEFAULT_ASSET_COLUMN_WIDTHS, type AssetColumnWidths } from '../columnSettings'

interface AssetTableProps {
  assets: AudioAsset[]
  selectedAssetId: string | null
  visibleColumns?: AssetColumnKey[]
  columnWidths?: AssetColumnWidths
  ratingSortActive?: boolean
  onColumnWidthsChange?: (widths: AssetColumnWidths) => void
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
  'tags',
  'scene',
  'style',
  'rating',
  'duration',
]

type ResizableColumnKey = AssetColumnKey

const VIRTUAL_ROW_THRESHOLD = 250
const VIRTUAL_ROW_HEIGHT = 34
const VIRTUAL_OVERSCAN_ROWS = 12

export function AssetTable({
  assets,
  columnWidths,
  onColumnWidthsChange,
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
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const [localColumnWidths, setLocalColumnWidths] = useState(DEFAULT_ASSET_COLUMN_WIDTHS)
  const [contextMenu, setContextMenu] = useState<{ asset: AudioAsset; x: number; y: number } | null>(null)
  const [virtualViewport, setVirtualViewport] = useState({ height: 520, scrollTop: 0 })
  const activeColumnWidths = columnWidths ?? localColumnWidths
  const hasColumn = (column: AssetColumnKey) => visibleColumns.includes(column)
  const virtualRowsEnabled = assets.length > VIRTUAL_ROW_THRESHOLD
  const visibleColumnCount = Math.max(1, visibleColumns.length)
  const rawFirstVirtualRow = virtualRowsEnabled
    ? Math.max(0, Math.floor(virtualViewport.scrollTop / VIRTUAL_ROW_HEIGHT) - VIRTUAL_OVERSCAN_ROWS)
    : 0
  const virtualRowCount = virtualRowsEnabled
    ? Math.ceil(virtualViewport.height / VIRTUAL_ROW_HEIGHT) + VIRTUAL_OVERSCAN_ROWS * 2
    : assets.length
  const firstVirtualRow = virtualRowsEnabled
    ? Math.min(rawFirstVirtualRow, Math.max(0, assets.length - virtualRowCount))
    : 0
  const lastVirtualRow = virtualRowsEnabled ? Math.min(assets.length, firstVirtualRow + virtualRowCount) : assets.length
  const renderedAssets = virtualRowsEnabled ? assets.slice(firstVirtualRow, lastVirtualRow) : assets
  const topSpacerHeight = virtualRowsEnabled ? firstVirtualRow * VIRTUAL_ROW_HEIGHT : 0
  const bottomSpacerHeight = virtualRowsEnabled ? Math.max(0, (assets.length - lastVirtualRow) * VIRTUAL_ROW_HEIGHT) : 0
  const columnStyle = {
    '--asset-bpm-column-width': `${activeColumnWidths.bpm}%`,
    '--asset-composer-column-width': `${activeColumnWidths.composer}%`,
    '--asset-cover-column-width': `${activeColumnWidths.cover}%`,
    '--asset-duration-column-width': `${activeColumnWidths.duration}%`,
    '--asset-key-column-width': `${activeColumnWidths.key}%`,
    '--asset-name-column-width': `${activeColumnWidths.name}%`,
    '--asset-rating-column-width': `${activeColumnWidths.rating}%`,
    '--asset-scene-column-width': `${activeColumnWidths.scene}%`,
    '--asset-style-column-width': `${activeColumnWidths.style}%`,
    '--asset-tags-column-width': `${activeColumnWidths.tags}%`,
  } as CSSProperties

  const updateColumnWidths = (updater: (widths: AssetColumnWidths) => AssetColumnWidths) => {
    if (onColumnWidthsChange) {
      onColumnWidthsChange(updater(activeColumnWidths))
      return
    }

    setLocalColumnWidths(updater)
  }

  const startColumnResize = (column: ResizableColumnKey, event: PointerEvent<HTMLSpanElement>) => {
    event.preventDefault()
    event.stopPropagation()

    const startX = event.clientX
    const startWidth = activeColumnWidths[column]
    const tableWidth = tableRef.current?.getBoundingClientRect().width ?? 1

    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      const delta = ((moveEvent.clientX - startX) / tableWidth) * 100
      updateColumnWidths((currentWidths) => ({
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

  useEffect(() => {
    const scrollContainer = scrollContainerRef.current
    if (!scrollContainer) return

    const updateViewportHeight = () => {
      setVirtualViewport((currentViewport) => ({
        ...currentViewport,
        height: scrollContainer.clientHeight || currentViewport.height,
      }))
    }

    updateViewportHeight()

    if (!window.ResizeObserver) return
    const resizeObserver = new ResizeObserver(updateViewportHeight)
    resizeObserver.observe(scrollContainer)
    return () => resizeObserver.disconnect()
  }, [])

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

      <div
        className="table-scroll"
        onScroll={(event) => {
          if (!virtualRowsEnabled) return
          const { clientHeight, scrollTop } = event.currentTarget
          setVirtualViewport((currentViewport) => ({
            height: clientHeight || currentViewport.height,
            scrollTop,
          }))
        }}
        ref={scrollContainerRef}
      >
        <table aria-label="音频列表" className="asset-table" ref={tableRef} style={columnStyle}>
          <colgroup>
            {hasColumn('cover') ? <col className="asset-col-cover" /> : null}
            {hasColumn('name') ? <col className="asset-col-name" /> : null}
            {hasColumn('bpm') ? <col className="asset-col-bpm" /> : null}
            {hasColumn('key') ? <col className="asset-col-key" /> : null}
            {hasColumn('composer') ? <col className="asset-col-composer" /> : null}
            {hasColumn('tags') ? <col className="asset-col-tags" /> : null}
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
              {hasColumn('tags') ? <ResizableHeader column="tags" label="标签" onResizeStart={startColumnResize} /> : null}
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
            {topSpacerHeight > 0 ? (
              <tr aria-hidden="true" className="virtual-spacer-row">
                <td colSpan={visibleColumnCount} style={{ height: topSpacerHeight }} />
              </tr>
            ) : null}
            {renderedAssets.map((asset) => (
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
                {hasColumn('tags') ? (
                  <td>
                    <TagChips tags={getUserTags(asset.tags)} />
                  </td>
                ) : null}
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
            {bottomSpacerHeight > 0 ? (
              <tr aria-hidden="true" className="virtual-spacer-row">
                <td colSpan={visibleColumnCount} style={{ height: bottomSpacerHeight }} />
              </tr>
            ) : null}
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
    tags: 7,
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
    tags: 24,
  }
  const minimumWidth = minimumWidthByColumn[column]
  const maximumWidth = maximumWidthByColumn[column]
  return Math.min(maximumWidth, Math.max(minimumWidth, Math.round(width * 10) / 10))
}

function TagChips({ tags }: { tags: string[] }) {
  return (
    <span className="table-chip-line">
      {tags.length === 0
        ? '未设'
        : tags.slice(0, 3).map((tag) => (
            <span className="table-chip" key={tag}>
              {tag}
            </span>
          ))}
    </span>
  )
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

function getUserTags(tags: string[]): string[] {
  return tags.filter((tag) => !isMetadataTag(tag))
}

function isMetadataTag(tag: string): boolean {
  return (
    /^bpm:/i.test(tag) ||
    /^key:/i.test(tag) ||
    /^composer:/i.test(tag) ||
    /^scene:/i.test(tag) ||
    /^style:/i.test(tag) ||
    /^rating:/i.test(tag)
  )
}
