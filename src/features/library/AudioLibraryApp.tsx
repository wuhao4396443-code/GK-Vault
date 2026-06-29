import { useCallback, useEffect, useMemo, useState } from 'react'
import { FolderPlus, Search, Tags } from 'lucide-react'
import { createAudioAssetsFromDroppedFiles, importAudioFiles, importAudioFolder } from './importFolder'
import {
  filterAssets,
  getCustomTagOptions,
  getSelectedAsset,
  toggleArrayValue,
  updateAssetMetadata,
} from './libraryModel'
import { buildFolderTree, ROOT_FOLDER } from './sampleLibrary'
import { SCENE_CATEGORY_OPTIONS, STYLE_CATEGORY_OPTIONS } from './types'
import type {
  AssetColumnKey,
  AssetMetadataPatch,
  AudioAsset,
  LibraryView,
  PlaybackState,
  SceneCategory,
  StyleCategory,
} from './types'
import { AppMenu, type AppMenuDefinition } from './components/AppMenu'
import { AssetTable } from './components/AssetTable'
import { InspectorPanel } from './components/InspectorPanel'
import { LibrarySidebar } from './components/LibrarySidebar'
import { WaveformPlayer, type LoopMode } from './components/WaveformPlayer'

interface LibrarySnapshot {
  assets: AudioAsset[]
  customTags: string[]
  libraryView: LibraryView
  pendingMetadataPatches: Record<string, AssetMetadataPatch>
  selectedAssetId: string | null
  selectedFolder: string
}

export function AudioLibraryApp() {
  const [assets, setAssets] = useState<AudioAsset[]>([])
  const [selectedFolder, setSelectedFolder] = useState(ROOT_FOLDER)
  const [libraryView, setLibraryView] = useState<LibraryView>({ kind: 'library' })
  const [customTags, setCustomTags] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [sceneFilters, setSceneFilters] = useState<SceneCategory[]>([])
  const [styleFilters, setStyleFilters] = useState<StyleCategory[]>([])
  const minimumRating = 0
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null)
  const [playback, setPlayback] = useState<PlaybackState>({
    assetId: null,
    currentTime: 0,
    isPlaying: false,
  })
  const [isImporting, setIsImporting] = useState(false)
  const [importMessage, setImportMessage] = useState<string | null>(null)
  const [pendingMetadataPatches, setPendingMetadataPatches] = useState<Record<string, AssetMetadataPatch>>({})
  const [visiblePanels, setVisiblePanels] = useState({
    fileTree: true,
    metadata: true,
    waveform: true,
  })
  const [visibleColumns, setVisibleColumns] = useState<AssetColumnKey[]>([
    'cover',
    'name',
    'bpm',
    'key',
    'composer',
    'scene',
    'style',
    'rating',
    'duration',
  ])
  const [sortMode, setSortMode] = useState<'name-asc' | 'name-desc' | 'bpm-asc' | 'bpm-desc' | 'key-asc' | 'key-desc' | 'duration-asc' | 'duration-desc'>('name-asc')
  const [isRatingSortActive, setIsRatingSortActive] = useState(false)
  const [interfaceMode, setInterfaceMode] = useState<'default' | 'compact'>('default')
  const [autoPlayOnSelect, setAutoPlayOnSelect] = useState(false)
  const [loopMode, setLoopMode] = useState<LoopMode>('none')
  const [undoStack, setUndoStack] = useState<LibrarySnapshot[]>([])
  const [redoStack, setRedoStack] = useState<LibrarySnapshot[]>([])

  const folderTree = useMemo(() => buildFolderTree(assets), [assets])
  const customTagOptions = useMemo(() => getCustomTagOptions(assets, customTags), [assets, customTags])
  const albumArtCount = useMemo(() => assets.filter((asset) => Boolean(asset.albumArtUrl)).length, [assets])
  const filteredAssets = useMemo(
    () =>
      filterAssets(assets, {
        selectedFolder,
        libraryView,
        query: searchQuery,
        sceneCategories: sceneFilters,
        styleCategories: styleFilters,
        minimumRating,
      }),
    [assets, libraryView, minimumRating, sceneFilters, searchQuery, selectedFolder, styleFilters],
  )
  const visibleAssets = useMemo(
    () => (isRatingSortActive ? sortAssetsByRating(filteredAssets) : sortAssets(filteredAssets, sortMode)),
    [filteredAssets, isRatingSortActive, sortMode],
  )
  const selectedAsset = getSelectedAsset(visibleAssets, selectedAssetId)
  const selectedDraftAsset = selectedAsset
    ? applyMetadataPatch(selectedAsset, pendingMetadataPatches[selectedAsset.id])
    : null
  const libraryTitle = getActiveLibraryTitle(libraryView, sceneFilters, styleFilters)
  const pendingWriteCount = Object.keys(pendingMetadataPatches).length

  const makeSnapshot = useCallback((): LibrarySnapshot => ({
    assets,
    customTags,
    libraryView,
    pendingMetadataPatches,
    selectedAssetId,
    selectedFolder,
  }), [assets, customTags, libraryView, pendingMetadataPatches, selectedAssetId, selectedFolder])

  const restoreSnapshot = useCallback((snapshot: LibrarySnapshot) => {
    setAssets(snapshot.assets)
    setCustomTags(snapshot.customTags)
    setLibraryView(snapshot.libraryView)
    setPendingMetadataPatches(snapshot.pendingMetadataPatches)
    setSelectedAssetId(snapshot.selectedAssetId)
    setSelectedFolder(snapshot.selectedFolder)
  }, [])

  const recordUndoPoint = useCallback(() => {
    const snapshot = makeSnapshot()
    setUndoStack((currentStack) => [...currentStack, snapshot].slice(-50))
    setRedoStack([])
  }, [makeSnapshot])

  const undo = useCallback(() => {
    setUndoStack((currentStack) => {
      const snapshot = currentStack.at(-1)
      if (!snapshot) return currentStack
      const redoSnapshot = makeSnapshot()
      setRedoStack((currentRedoStack) => [...currentRedoStack, redoSnapshot].slice(-50))
      restoreSnapshot(snapshot)
      setImportMessage('已撤销')
      return currentStack.slice(0, -1)
    })
  }, [makeSnapshot, restoreSnapshot])

  const redo = useCallback(() => {
    setRedoStack((currentStack) => {
      const snapshot = currentStack.at(-1)
      if (!snapshot) return currentStack
      const undoSnapshot = makeSnapshot()
      setUndoStack((currentUndoStack) => [...currentUndoStack, undoSnapshot].slice(-50))
      restoreSnapshot(snapshot)
      setImportMessage('已重做')
      return currentStack.slice(0, -1)
    })
  }, [makeSnapshot, restoreSnapshot])

  const selectFirstVisibleAsset = (nextAssets: typeof assets) => {
    setSelectedAssetId(nextAssets[0]?.id ?? null)
  }

  const applyImportedAssets = (importedAssets: AudioAsset[], successMessage: string) => {
    if (importedAssets.length === 0) {
      setImportMessage('没有找到可导入的音频文件')
      return
    }

    recordUndoPoint()
    setAssets(importedAssets)
    setCustomTags(getCustomTagOptions(importedAssets, customTags))
    setSelectedFolder(ROOT_FOLDER)
    setLibraryView({ kind: 'library' })
    selectFirstVisibleAsset(importedAssets)
    setPlayback({ assetId: null, currentTime: 0, isPlaying: false })
    setPendingMetadataPatches({})
    setImportMessage(successMessage)
  }

  const handleImportFolder = async () => {
    setIsImporting(true)
    setImportMessage(null)

    try {
      const importedAssets = await importAudioFolder()
      applyImportedAssets(importedAssets, `已导入 ${importedAssets.length} 个音频文件`)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setImportMessage('已取消导入')
        return
      }

      setImportMessage(error instanceof Error ? error.message : '导入失败')
    } finally {
      setIsImporting(false)
    }
  }

  const handleImportFiles = async () => {
    setIsImporting(true)
    setImportMessage(null)

    try {
      const importedAssets = await importAudioFiles()
      applyImportedAssets(importedAssets, `已导入 ${importedAssets.length} 个音频文件`)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setImportMessage('已取消导入')
        return
      }

      setImportMessage(error instanceof Error ? error.message : '导入失败')
    } finally {
      setIsImporting(false)
    }
  }

  const handleDroppedFiles = async (files: FileList) => {
    setIsImporting(true)
    setImportMessage(null)

    try {
      const importedAssets = await createAudioAssetsFromDroppedFiles(files)
      applyImportedAssets(importedAssets, `已拖入 ${importedAssets.length} 个音频文件`)
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : '拖入导入失败')
    } finally {
      setIsImporting(false)
    }
  }

  const handleAssetPatch = (assetId: string, patch: AssetMetadataPatch, shouldRecordHistory = false) => {
    if (shouldRecordHistory) recordUndoPoint()
    setAssets((currentAssets) => updateAssetMetadata(currentAssets, assetId, patch))
  }

  const handleDraftAssetPatch = (assetId: string, patch: AssetMetadataPatch) => {
    const baseAsset = assets.find((asset) => asset.id === assetId)
    if (!baseAsset) return

    setPendingMetadataPatches((currentPatches) => {
      const mergedPatch = { ...(currentPatches[assetId] ?? {}), ...patch }
      const draftAsset = applyMetadataPatch(baseAsset, mergedPatch)
      return {
        ...currentPatches,
        [assetId]: extractEditableMetadataPatch(draftAsset),
      }
    })
  }

  const handleWritePendingMetadata = () => {
    if (pendingWriteCount === 0) {
      setImportMessage('没有待写入的标签修改')
      return
    }

    recordUndoPoint()
    setAssets((currentAssets) => {
      const nextAssets = currentAssets.map((asset) =>
        pendingMetadataPatches[asset.id] ? applyMetadataPatch(asset, pendingMetadataPatches[asset.id]) : asset,
      )
      setCustomTags(getCustomTagOptions(nextAssets, customTags))
      return nextAssets
    })
    setPendingMetadataPatches({})
    setImportMessage(`已写入 ${pendingWriteCount} 个素材标签`)
  }

  const handleRemoveSelectedFolder = useCallback(() => {
    if (selectedFolder === ROOT_FOLDER) return

    recordUndoPoint()
    setAssets((currentAssets) => {
      const nextAssets = currentAssets.filter(
        (asset) => asset.folderPath !== selectedFolder && !asset.folderPath.startsWith(`${selectedFolder}/`),
      )
      setSelectedAssetId(nextAssets[0]?.id ?? null)
      setPendingMetadataPatches((currentPatches) => removePatchesForMissingAssets(currentPatches, nextAssets))
      return nextAssets
    })
    setSelectedFolder(ROOT_FOLDER)
    setLibraryView({ kind: 'library' })
  }, [recordUndoPoint, selectedFolder])

  const handleRemoveCustomTag = useCallback((tag: string) => {
    recordUndoPoint()
    setCustomTags((currentTags) => currentTags.filter((currentTag) => currentTag !== tag))
    setAssets((currentAssets) =>
      currentAssets.map((asset) => ({
        ...asset,
        tags: asset.tags.filter((assetTag) => assetTag !== tag),
      })),
    )
    setPendingMetadataPatches((currentPatches) => {
      const nextPatches = { ...currentPatches }
      for (const assetId of Object.keys(nextPatches)) {
        const tags = nextPatches[assetId]?.tags
        if (tags) nextPatches[assetId] = { ...nextPatches[assetId], tags: tags.filter((assetTag) => assetTag !== tag) }
      }
      return nextPatches
    })
    if (libraryView.kind === 'custom-tag' && libraryView.tag === tag) {
      setLibraryView({ kind: 'library' })
    }
  }, [libraryView, recordUndoPoint])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return
      }

      if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && !event.repeat) {
        event.preventDefault()
        if (visibleAssets.length === 0) return
        const currentIndex = Math.max(
          0,
          visibleAssets.findIndex((asset) => asset.id === selectedAsset?.id),
        )
        const nextIndex =
          event.key === 'ArrowUp'
            ? Math.max(0, currentIndex - 1)
            : Math.min(visibleAssets.length - 1, currentIndex + 1)
        const nextAssetId = visibleAssets[nextIndex]?.id
        if (nextAssetId) {
          setSelectedAssetId(nextAssetId)
          if (autoPlayOnSelect) {
            setPlayback({
              assetId: nextAssetId,
              currentTime: 0,
              isPlaying: true,
            })
          }
        }
        return
      }

      if ((event.code !== 'Space' && event.key !== ' ') || event.repeat || !selectedAsset) return

      event.preventDefault()
      setPlayback((currentPlayback) => ({
        assetId: selectedAsset.id,
        currentTime: currentPlayback.assetId === selectedAsset.id ? currentPlayback.currentTime : 0,
        isPlaying: currentPlayback.assetId === selectedAsset.id ? !currentPlayback.isPlaying : true,
      }))
    }

    document.addEventListener('keydown', handleKeyDown, { capture: true })
    return () => document.removeEventListener('keydown', handleKeyDown, { capture: true })
  }, [autoPlayOnSelect, selectedAsset, visibleAssets])

  useEffect(() => {
    const handleBackspace = (event: KeyboardEvent) => {
      if (event.key !== 'Backspace' && event.key !== 'Delete') return

      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return
      }

      if (libraryView.kind === 'custom-tag') {
        event.preventDefault()
        handleRemoveCustomTag(libraryView.tag)
        return
      }

      if (selectedFolder !== ROOT_FOLDER) {
        event.preventDefault()
        handleRemoveSelectedFolder()
      }
    }

    document.addEventListener('keydown', handleBackspace, { capture: true })
    return () => document.removeEventListener('keydown', handleBackspace, { capture: true })
  }, [handleRemoveCustomTag, handleRemoveSelectedFolder, libraryView, selectedFolder])

  useEffect(() => {
    const handleHistoryShortcut = (event: KeyboardEvent) => {
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return
      }

      if (!event.ctrlKey || event.altKey || event.metaKey || event.key.toLowerCase() !== 'z') return
      event.preventDefault()
      if (event.shiftKey) {
        redo()
      } else {
        undo()
      }
    }

    document.addEventListener('keydown', handleHistoryShortcut, { capture: true })
    return () => document.removeEventListener('keydown', handleHistoryShortcut, { capture: true })
  }, [redo, undo])

  const handleCreateCustomTag = (tag: string) => {
    const nextTag = tag.trim()
    if (!nextTag) return
    recordUndoPoint()
    setCustomTags((currentTags) => getCustomTagOptions(assets, [...currentTags, nextTag]))
    setLibraryView({ kind: 'custom-tag', tag: nextTag })
  }

  const togglePanel = (panel: keyof typeof visiblePanels) => {
    setVisiblePanels((currentPanels) => ({ ...currentPanels, [panel]: !currentPanels[panel] }))
  }

  const toggleColumn = (column: AssetColumnKey) => {
    setVisibleColumns((currentColumns) =>
      currentColumns.includes(column)
        ? currentColumns.filter((currentColumn) => currentColumn !== column)
        : [...currentColumns, column],
    )
  }

  const playAsset = (assetId: string, currentTime = 0) => {
    setPlayback({
      assetId,
      currentTime,
      isPlaying: true,
    })
  }

  const toggleSelectedAssetPlayback = () => {
    if (!selectedAsset) return
    setPlayback((currentPlayback) => ({
      assetId: selectedAsset.id,
      currentTime: currentPlayback.assetId === selectedAsset.id ? currentPlayback.currentTime : 0,
      isPlaying: currentPlayback.assetId === selectedAsset.id ? !currentPlayback.isPlaying : true,
    }))
  }

  const selectAsset = (assetId: string) => {
    setSelectedAssetId(assetId)
    if (autoPlayOnSelect) playAsset(assetId)
  }

  const selectAssetByOffset = (offset: number, options: { forcePlay?: boolean; wrap?: boolean } = {}) => {
    if (visibleAssets.length === 0) return
    const currentIndex = Math.max(
      0,
      visibleAssets.findIndex((asset) => asset.id === selectedAsset?.id),
    )
    const rawIndex = currentIndex + offset
    const nextIndex = options.wrap
      ? (rawIndex + visibleAssets.length) % visibleAssets.length
      : Math.max(0, Math.min(visibleAssets.length - 1, rawIndex))
    const nextAssetId = visibleAssets[nextIndex]?.id
    if (!nextAssetId) return
    setSelectedAssetId(nextAssetId)
    if (autoPlayOnSelect || options.forcePlay) playAsset(nextAssetId)
  }

  const locateAssetInExplorer = async (asset: AudioAsset) => {
    const didLocate = await window.audioLibrary?.locateFile?.(asset.path)
    setImportMessage(didLocate ? `已定位：${asset.name}` : '当前环境不支持定位文件')
  }

  const handlePlaybackEnd = (assetId: string) => {
    if (loopMode !== 'list' || visibleAssets.length === 0) return
    const currentIndex = Math.max(
      0,
      visibleAssets.findIndex((asset) => asset.id === assetId),
    )
    const nextAsset = visibleAssets[(currentIndex + 1) % visibleAssets.length]
    if (!nextAsset) return
    setSelectedAssetId(nextAsset.id)
    playAsset(nextAsset.id)
  }

  const stopPlayback = () => {
    setPlayback((currentPlayback) => ({
      ...currentPlayback,
      isPlaying: false,
      currentTime: 0,
    }))
  }

  const exportVisibleMetadata = (format: 'csv' | 'json') => {
    if (format === 'json') {
      downloadTextFile('gk-vault-metadata.json', JSON.stringify(toMetadataRows(visibleAssets), null, 2), 'application/json')
      return
    }

    downloadTextFile('gk-vault-metadata.csv', toDelimitedMetadata(visibleAssets, ','), 'text/csv')
  }

  const backupLibrary = () => {
    downloadTextFile(
      'gk-vault-backup.gkvault',
      JSON.stringify(
        {
          app: 'GK Vault',
          version: 1,
          exportedAt: new Date().toISOString(),
          customTags,
          assets,
        },
        null,
        2,
      ),
      'application/json',
    )
  }

  const menuDefinitions: AppMenuDefinition[] = [
    {
      id: 'file',
      label: '文件',
      sections: [
        {
          id: 'import',
          items: [
            { id: 'import-folder', label: '导入文件夹', onSelect: handleImportFolder },
            { id: 'import-files', label: '导入文件', onSelect: handleImportFiles },
          ],
        },
        {
          id: 'scan',
          label: '扫描资料库',
          items: [
            {
              id: 'quick-scan',
              label: '快速扫描',
              onSelect: () => setImportMessage(`快速扫描完成：当前资料库 ${assets.length} 个文件`),
            },
            {
              id: 'full-scan',
              label: '完整扫描',
              status: '规划中',
              onSelect: () => setImportMessage('完整扫描将在资料库数据库落地后启用'),
            },
          ],
        },
        {
          id: 'export',
          label: '导出元数据',
          items: [
            { id: 'export-csv', label: 'CSV', onSelect: () => exportVisibleMetadata('csv') },
            { id: 'export-json', label: 'JSON', onSelect: () => exportVisibleMetadata('json') },
            { id: 'export-fields', label: '导出字段选择', disabled: true, status: '规划中' },
          ],
        },
        {
          id: 'backup',
          items: [{ id: 'backup-library', label: '备份资料库 .gkvault', onSelect: backupLibrary }],
        },
      ],
    },
    {
      id: 'edit',
      label: '编辑',
      sections: [
        {
          id: 'history',
          items: [
            { id: 'undo', label: '撤销', shortcut: 'Ctrl+Z', disabled: undoStack.length === 0, onSelect: undo },
            { id: 'redo', label: '重做', shortcut: 'Ctrl+Shift+Z', disabled: redoStack.length === 0, onSelect: redo },
          ],
        },
        {
          id: 'batch',
          items: [
            { id: 'batch-tags', label: '批量编辑标签', disabled: true, status: '规划中' },
            { id: 'find-duplicates', label: '查找完全重复素材', disabled: true, status: 'Hash' },
          ],
        },
      ],
    },
    {
      id: 'view',
      label: '视图',
      sections: [
        {
          id: 'areas',
          label: '显示区域',
          items: [
            { id: 'show-file-tree', label: '文件树', checked: visiblePanels.fileTree, onSelect: () => togglePanel('fileTree') },
            { id: 'show-waveform', label: '波形', checked: visiblePanels.waveform, onSelect: () => togglePanel('waveform') },
            { id: 'show-metadata', label: '元数据', checked: visiblePanels.metadata, onSelect: () => togglePanel('metadata') },
          ],
        },
        {
          id: 'columns',
          label: '列管理',
          items: [
            { id: 'column-bpm', label: 'BPM', checked: visibleColumns.includes('bpm'), onSelect: () => toggleColumn('bpm') },
            { id: 'column-key', label: 'Key', checked: visibleColumns.includes('key'), onSelect: () => toggleColumn('key') },
            { id: 'column-duration', label: '时长', checked: visibleColumns.includes('duration'), onSelect: () => toggleColumn('duration') },
            { id: 'column-composer', label: '作者', checked: visibleColumns.includes('composer'), onSelect: () => toggleColumn('composer') },
            { id: 'column-style', label: '风格', checked: visibleColumns.includes('style'), onSelect: () => toggleColumn('style') },
            { id: 'column-rating', label: '推荐', checked: visibleColumns.includes('rating'), onSelect: () => toggleColumn('rating') },
            { id: 'column-reorder', label: '拖拽排序列', disabled: true, status: '规划中' },
          ],
        },
        {
          id: 'sort',
          label: '排序方式',
          items: [
            { id: 'sort-name-asc', label: '名称 ↑', checked: !isRatingSortActive && sortMode === 'name-asc', onSelect: () => { setIsRatingSortActive(false); setSortMode('name-asc') } },
            { id: 'sort-name-desc', label: '名称 ↓', checked: !isRatingSortActive && sortMode === 'name-desc', onSelect: () => { setIsRatingSortActive(false); setSortMode('name-desc') } },
            { id: 'sort-bpm-asc', label: 'BPM ↑', checked: !isRatingSortActive && sortMode === 'bpm-asc', onSelect: () => { setIsRatingSortActive(false); setSortMode('bpm-asc') } },
            { id: 'sort-bpm-desc', label: 'BPM ↓', checked: !isRatingSortActive && sortMode === 'bpm-desc', onSelect: () => { setIsRatingSortActive(false); setSortMode('bpm-desc') } },
            { id: 'sort-key-asc', label: '调性 ↑', checked: !isRatingSortActive && sortMode === 'key-asc', onSelect: () => { setIsRatingSortActive(false); setSortMode('key-asc') } },
            { id: 'sort-key-desc', label: '调性 ↓', checked: !isRatingSortActive && sortMode === 'key-desc', onSelect: () => { setIsRatingSortActive(false); setSortMode('key-desc') } },
            { id: 'sort-duration-asc', label: '时长 ↑', checked: !isRatingSortActive && sortMode === 'duration-asc', onSelect: () => { setIsRatingSortActive(false); setSortMode('duration-asc') } },
            { id: 'sort-duration-desc', label: '时长 ↓', checked: !isRatingSortActive && sortMode === 'duration-desc', onSelect: () => { setIsRatingSortActive(false); setSortMode('duration-desc') } },
            { id: 'sort-rating-desc', label: '推荐 ↓', checked: isRatingSortActive, onSelect: () => setIsRatingSortActive((currentValue) => !currentValue) },
          ],
        },
        {
          id: 'mode',
          label: '界面模式',
          items: [
            { id: 'mode-default', label: '默认', checked: interfaceMode === 'default', onSelect: () => setInterfaceMode('default') },
            { id: 'mode-compact', label: '紧凑', checked: interfaceMode === 'compact', onSelect: () => setInterfaceMode('compact') },
          ],
        },
      ],
    },
    {
      id: 'playback',
      label: '播放',
      sections: [
        {
          id: 'transport',
          items: [
            {
              id: 'play-pause',
              label: playback.isPlaying ? '暂停' : '播放',
              shortcut: 'Space',
              onSelect: toggleSelectedAssetPlayback,
            },
            { id: 'stop', label: '停止', onSelect: stopPlayback },
            { id: 'previous', label: '上一首', shortcut: '↑', onSelect: () => selectAssetByOffset(-1) },
            { id: 'next', label: '下一首', shortcut: '↓', onSelect: () => selectAssetByOffset(1) },
          ],
        },
        {
          id: 'auto',
          items: [
            {
              id: 'auto-play-on-select',
              label: '自动播放',
              checked: autoPlayOnSelect,
              onSelect: () => setAutoPlayOnSelect((currentValue) => !currentValue),
            },
          ],
        },
        {
          id: 'loop',
          label: '循环',
          items: [
            {
              id: 'loop-track',
              label: '单曲',
              checked: loopMode === 'track',
              onSelect: () => setLoopMode((currentMode) => (currentMode === 'track' ? 'none' : 'track')),
            },
            {
              id: 'loop-region',
              label: '区域',
              checked: loopMode === 'region',
              onSelect: () => setLoopMode((currentMode) => (currentMode === 'region' ? 'none' : 'region')),
            },
            {
              id: 'loop-list',
              label: '列表',
              checked: loopMode === 'list',
              onSelect: () => setLoopMode((currentMode) => (currentMode === 'list' ? 'none' : 'list')),
            },
          ],
        },
      ],
    },
    {
      id: 'tools',
      label: '工具',
      sections: [
        {
          id: 'cache',
          items: [{ id: 'wave-cache', label: '波形缓存生成 .wavecache', disabled: true, status: '规划中' }],
        },
      ],
    },
    {
      id: 'help',
      label: '帮助',
      sections: [
        {
          id: 'support',
          items: [
            { id: 'shortcuts', label: '快捷键', onSelect: () => setImportMessage('快捷键：Space 播放/暂停，↑ 上一首，↓ 下一首，Backspace 删除所选文件夹或标签') },
            { id: 'about', label: '关于', onSelect: () => setImportMessage('GK Vault 1.0 · 数据库版本：本地内存 · 许可证：ISC') },
          ],
        },
      ],
    },
  ]

  const shellClassName = [
    'audio-app-shell',
    `mode-${interfaceMode}`,
    !visiblePanels.fileTree ? 'hide-left-column' : '',
    !visiblePanels.metadata ? 'hide-right-column' : '',
    !visiblePanels.waveform ? 'hide-waveform-panel' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <main className={shellClassName}>
      <header className="app-title-menu-bar" aria-label="应用菜单">
        <strong className="app-menu-brand">GK Vault</strong>
        <AppMenu menus={menuDefinitions} />
        <div className="window-controls" aria-label="窗口控制">
          <button aria-label="最小化" onClick={() => window.appWindow?.minimize()} type="button">
            <span aria-hidden="true">-</span>
          </button>
          <button aria-label="最大化或还原" onClick={() => window.appWindow?.toggleMaximize()} type="button">
            <span aria-hidden="true">□</span>
          </button>
          <button aria-label="关闭" onClick={() => window.appWindow?.close()} type="button">
            <span aria-hidden="true">×</span>
          </button>
        </div>
      </header>

      <section className="top-bar" aria-label="库集工具栏">
        <div className="brand-block">
          <Tags aria-hidden="true" size={18} />
          <h1>{libraryTitle}</h1>
        </div>

        <div className="toolbar">
          <label className="search-box">
            <Search aria-hidden="true" size={17} />
            <input
              aria-label="搜索素材"
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="搜索文件名、标签、作曲家、BPM、调性、场景、风格"
              type="search"
              value={searchQuery}
            />
          </label>
          {importMessage ? <span className="import-status">{importMessage}</span> : null}
          <button className="toolbar-button" type="button" onClick={handleImportFolder} disabled={isImporting}>
            <FolderPlus aria-hidden="true" size={17} />
            {isImporting ? '导入中' : '导入文件夹'}
          </button>
          <button className="toolbar-button" type="button">
            扫描封面
          </button>
          <button
            className="toolbar-button primary"
            type="button"
            onClick={handleWritePendingMetadata}
            disabled={pendingWriteCount === 0}
          >
            写入标签
          </button>
        </div>
      </section>

      <section className="view-tab-bar" aria-label="视图切换">
        {['素材', '封面', '波形', '批量'].map((tab, index) => (
          <button className={`view-tab${index === 0 ? ' selected' : ''}`} key={tab} type="button">
            {tab}
          </button>
        ))}
        <div className="scan-progress" aria-label="专辑图识别进度">
          <span>已识别专辑图 {albumArtCount} / {assets.length}</span>
          <div className="progress-track">
            <span style={{ width: assets.length > 0 ? `${(albumArtCount / assets.length) * 100}%` : '0%' }} />
          </div>
          <strong>{assets.length > 0 ? `${Math.round((albumArtCount / assets.length) * 100)}%` : '0%'}</strong>
        </div>
      </section>

      <div className="workstation-grid">
        {visiblePanels.fileTree ? (
          <div className="left-column">
            <LibrarySidebar
              assets={assets}
              customTags={customTagOptions}
              folderTree={folderTree}
              libraryView={libraryView}
              onCreateCustomTag={handleCreateCustomTag}
              onImportFolder={handleImportFolder}
              onRemoveCustomTag={handleRemoveCustomTag}
              onRemoveSelectedFolder={handleRemoveSelectedFolder}
              onSelectFolder={(folder) => {
                setSelectedFolder(folder)
                setLibraryView({ kind: 'library' })
                const nextAssets = filterAssets(assets, {
                  selectedFolder: folder,
                  libraryView: { kind: 'library' },
                  query: searchQuery,
                  sceneCategories: sceneFilters,
                  styleCategories: styleFilters,
                  minimumRating,
                })
                selectFirstVisibleAsset(nextAssets)
              }}
              onSelectLibraryView={setLibraryView}
              onToggleSceneCategory={(category) => setSceneFilters((filters) => toggleArrayValue(filters, category))}
              onToggleStyleCategory={(category) => setStyleFilters((filters) => toggleArrayValue(filters, category))}
              sceneFilters={sceneFilters}
              selectedFolder={selectedFolder}
              styleFilters={styleFilters}
            />
          </div>
        ) : null}

        <div className="main-column">
          <AssetTable
            assets={visibleAssets}
            onDropFiles={handleDroppedFiles}
            onLocateAsset={locateAssetInExplorer}
            onRateAsset={(assetId, rating) => handleAssetPatch(assetId, { rating }, true)}
            onSelectAsset={selectAsset}
            onToggleRatingSort={() => setIsRatingSortActive((currentValue) => !currentValue)}
            ratingSortActive={isRatingSortActive}
            selectedAssetId={selectedAsset?.id ?? null}
            visibleColumns={visibleColumns}
          />
          {visiblePanels.waveform ? (
            <WaveformPlayer
              asset={selectedAsset}
              loopMode={loopMode}
              onAssetAnalysis={(assetId, patch) => handleAssetPatch(assetId, patch)}
              onPlaybackEnd={handlePlaybackEnd}
              onPlaybackChange={setPlayback}
              playback={playback}
            />
          ) : null}
        </div>

        {visiblePanels.metadata ? (
          <div className="right-column">
            <InspectorPanel asset={selectedDraftAsset} hasPendingChanges={Boolean(selectedAsset && pendingMetadataPatches[selectedAsset.id])} onChange={handleDraftAssetPatch} />
          </div>
        ) : null}
      </div>
    </main>
  )
}

type SortMode =
  | 'name-asc'
  | 'name-desc'
  | 'bpm-asc'
  | 'bpm-desc'
  | 'key-asc'
  | 'key-desc'
  | 'duration-asc'
  | 'duration-desc'

function sortAssets(assets: AudioAsset[], sortMode: SortMode): AudioAsset[] {
  const sortedAssets = [...assets]
  const direction = sortMode.endsWith('desc') ? -1 : 1

  sortedAssets.sort((firstAsset, secondAsset) => {
    switch (sortMode) {
      case 'bpm-asc':
      case 'bpm-desc':
        return compareNullableNumber(firstAsset.bpm, secondAsset.bpm) * direction
      case 'duration-asc':
      case 'duration-desc':
        return (firstAsset.durationSeconds - secondAsset.durationSeconds) * direction
      case 'key-asc':
      case 'key-desc':
        return `${firstAsset.keyTonic ?? ''} ${firstAsset.keyMode ?? ''}`.localeCompare(
          `${secondAsset.keyTonic ?? ''} ${secondAsset.keyMode ?? ''}`,
        ) * direction
      case 'name-asc':
      case 'name-desc':
      default:
        return firstAsset.name.localeCompare(secondAsset.name) * direction
    }
  })

  return sortedAssets
}

function sortAssetsByRating(assets: AudioAsset[]): AudioAsset[] {
  return [...assets].sort((firstAsset, secondAsset) => {
    const ratingDifference = secondAsset.rating - firstAsset.rating
    return ratingDifference !== 0 ? ratingDifference : firstAsset.name.localeCompare(secondAsset.name)
  })
}

function compareNullableNumber(firstValue: number | null, secondValue: number | null): number {
  if (firstValue === null && secondValue === null) return 0
  if (firstValue === null) return 1
  if (secondValue === null) return -1
  return firstValue - secondValue
}

function applyMetadataPatch(asset: AudioAsset, patch?: AssetMetadataPatch): AudioAsset {
  if (!patch) return asset
  return updateAssetMetadata([asset], asset.id, patch)[0] ?? asset
}

function extractEditableMetadataPatch(asset: AudioAsset): AssetMetadataPatch {
  return {
    bpm: asset.bpm,
    composer: asset.composer,
    keyMode: asset.keyMode,
    keyTonic: asset.keyTonic,
    rating: asset.rating,
    sceneCategories: asset.sceneCategories,
    styleCategories: asset.styleCategories,
    tags: asset.tags,
  }
}

function removePatchesForMissingAssets(
  patches: Record<string, AssetMetadataPatch>,
  assets: AudioAsset[],
): Record<string, AssetMetadataPatch> {
  const assetIds = new Set(assets.map((asset) => asset.id))
  return Object.fromEntries(Object.entries(patches).filter(([assetId]) => assetIds.has(assetId)))
}

function getActiveLibraryTitle(
  libraryView: LibraryView,
  sceneFilters: SceneCategory[],
  styleFilters: StyleCategory[],
): string {
  if (libraryView.kind === 'custom-tag') return libraryView.tag

  const sceneLabels = sceneFilters.map(
    (category) => SCENE_CATEGORY_OPTIONS.find((option) => option.value === category)?.label ?? category,
  )
  const styleLabels = styleFilters.map(
    (category) => STYLE_CATEGORY_OPTIONS.find((option) => option.value === category)?.label ?? category,
  )
  const activeLabels = [...sceneLabels, ...styleLabels]
  return activeLabels.length > 0 ? activeLabels.join(' / ') : 'Library'
}

function toMetadataRows(assets: AudioAsset[]) {
  return assets.map((asset) => ({
    name: asset.name,
    path: asset.path,
    folderPath: asset.folderPath,
    bpm: asset.bpm,
    key: [asset.keyTonic, asset.keyMode].filter(Boolean).join(' '),
    durationSeconds: asset.durationSeconds,
    composer: asset.composer,
    sceneCategories: asset.sceneCategories.join('|'),
    styleCategories: asset.styleCategories.join('|'),
    rating: asset.rating,
    tags: asset.tags.join('|'),
  }))
}

function toDelimitedMetadata(assets: AudioAsset[], delimiter: string): string {
  const rows = toMetadataRows(assets)
  const headers = Object.keys(rows[0] ?? {
    bpm: '',
    composer: '',
    durationSeconds: '',
    folderPath: '',
    key: '',
    name: '',
    path: '',
    rating: '',
    sceneCategories: '',
    styleCategories: '',
    tags: '',
  })

  return [
    headers.join(delimiter),
    ...rows.map((row) => headers.map((header) => escapeDelimitedValue(row[header as keyof typeof row], delimiter)).join(delimiter)),
  ].join('\n')
}

function escapeDelimitedValue(value: string | number | null, delimiter: string): string {
  const text = value === null ? '' : String(value)
  if (!text.includes(delimiter) && !text.includes('"') && !text.includes('\n')) return text
  return `"${text.replaceAll('"', '""')}"`
}

function downloadTextFile(fileName: string, content: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([content], { type: `${mimeType};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}
