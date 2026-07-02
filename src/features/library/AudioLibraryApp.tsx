import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { FolderPlus, Search, Tags } from 'lucide-react'
import { analyzeAudioMetadataBytes } from '../audio/audioAnalysis'
import { createAudioAssetsFromDroppedFiles, importAudioFiles, importAudioFolderWithRoots, scanImportedFolders } from './importFolder'
import {
  filterAssets,
  getCustomTagOptions,
  getSelectedAsset,
  toggleArrayValue,
  updateAssetMetadata,
} from './libraryModel'
import { buildFolderTree, ROOT_FOLDER } from './sampleLibrary'
import { DEFAULT_ASSET_COLUMN_WIDTHS, type AssetColumnWidths } from './columnSettings'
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
  folderRoots: string[]
  libraryView: LibraryView
  pendingMetadataPatches: Record<string, AssetMetadataPatch>
  selectedAssetId: string | null
  selectedFolder: string
}

interface AudioLibraryCollection {
  id: string
  name: string
  assets: AudioAsset[]
  customTags: string[]
  folderRoots: string[]
}

interface MetadataScanState {
  isActive: boolean
  scanned: number
  total: number
}

interface ScannedMetadataPatch {
  assetId: string
  libraryId: string
  patch: AssetMetadataPatch
}

const DEFAULT_LIBRARY_ID = 'library-default'
const APP_STATE_VERSION = 1
const METADATA_SCAN_BYTES = 8 * 1024 * 1024
const METADATA_SCAN_BATCH_SIZE = 12
const METADATA_SCAN_PROGRESS_INTERVAL = 25
const DEFAULT_VISIBLE_PANELS = {
  fileTree: true,
  metadata: true,
  waveform: true,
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

type VisiblePanelsState = typeof DEFAULT_VISIBLE_PANELS
type InterfaceMode = 'default' | 'compact'
type ThemeMode = 'light' | 'dark'
type SortMode =
  | 'name-asc'
  | 'name-desc'
  | 'bpm-asc'
  | 'bpm-desc'
  | 'key-asc'
  | 'key-desc'
  | 'duration-asc'
  | 'duration-desc'

interface PersistedAppState {
  version: typeof APP_STATE_VERSION
  activeLibraryId: string
  autoPlayOnSelect: boolean
  columnWidths: AssetColumnWidths
  interfaceMode: InterfaceMode
  isRatingSortActive: boolean
  libraries: AudioLibraryCollection[]
  loopMode: LoopMode
  pendingMetadataPatches: Record<string, AssetMetadataPatch>
  sortMode: SortMode
  themeMode: ThemeMode
  visibleColumns: AssetColumnKey[]
  visiblePanels: VisiblePanelsState
  volumeDb: number
}

type PersistedAppStateInputs = Parameters<typeof createPersistedAppState>[0]

export function AudioLibraryApp() {
  const [libraries, setLibraries] = useState<AudioLibraryCollection[]>([
    { id: DEFAULT_LIBRARY_ID, name: 'Library', assets: [], customTags: [], folderRoots: [] },
  ])
  const [activeLibraryId, setActiveLibraryId] = useState(DEFAULT_LIBRARY_ID)
  const [assets, setAssets] = useState<AudioAsset[]>([])
  const [selectedFolder, setSelectedFolder] = useState(ROOT_FOLDER)
  const [libraryView, setLibraryView] = useState<LibraryView>({ kind: 'library' })
  const [customTags, setCustomTags] = useState<string[]>([])
  const [folderRoots, setFolderRoots] = useState<string[]>([])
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
  const [metadataScan, setMetadataScan] = useState<MetadataScanState>({ isActive: false, scanned: 0, total: 0 })
  const [pendingMetadataPatches, setPendingMetadataPatches] = useState<Record<string, AssetMetadataPatch>>({})
  const [visiblePanels, setVisiblePanels] = useState<VisiblePanelsState>(DEFAULT_VISIBLE_PANELS)
  const [visibleColumns, setVisibleColumns] = useState<AssetColumnKey[]>(DEFAULT_VISIBLE_COLUMNS)
  const [columnWidths, setColumnWidths] = useState<AssetColumnWidths>(DEFAULT_ASSET_COLUMN_WIDTHS)
  const [sortMode, setSortMode] = useState<SortMode>('name-asc')
  const [isRatingSortActive, setIsRatingSortActive] = useState(false)
  const [interfaceMode, setInterfaceMode] = useState<InterfaceMode>('default')
  const [themeMode, setThemeMode] = useState<ThemeMode>('light')
  const [autoPlayOnSelect, setAutoPlayOnSelect] = useState(false)
  const [loopMode, setLoopMode] = useState<LoopMode>('none')
  const [volumeDb, setVolumeDb] = useState(0)
  const [undoStack, setUndoStack] = useState<LibrarySnapshot[]>([])
  const [redoStack, setRedoStack] = useState<LibrarySnapshot[]>([])
  const [libraryManagerOpen, setLibraryManagerOpen] = useState(false)
  const [libraryDraftName, setLibraryDraftName] = useState('')
  const metadataScanTokenRef = useRef(0)
  const didRestoreAppStateRef = useRef(false)
  const assetsRef = useRef(assets)
  const customTagsRef = useRef(customTags)
  const loopModeRef = useRef(loopMode)
  const visibleAssetsRef = useRef<AudioAsset[]>([])
  const snapshotInputsRef = useRef<LibrarySnapshot | null>(null)
  const persistedAppStateInputsRef = useRef<PersistedAppStateInputs | null>(null)
  const startMetadataScanRef = useRef<((scanLibraries: AudioLibraryCollection[]) => void) | null>(null)

  const activeLibrary = libraries.find((library) => library.id === activeLibraryId) ?? libraries[0]
  const activeLibraryName = activeLibrary?.name ?? 'Library'
  const folderTree = useMemo(() => buildFolderTree(assets), [assets])
  const customTagOptions = useMemo(() => getCustomTagOptions(assets, customTags), [assets, customTags])
  const albumArtCount = useMemo(() => assets.filter((asset) => Boolean(asset.albumArtUrl)).length, [assets])
  const deferredSearchQuery = useDeferredValue(searchQuery)
  const filteredAssets = useMemo(
    () =>
      filterAssets(assets, {
        selectedFolder,
        libraryView,
        query: deferredSearchQuery,
        sceneCategories: sceneFilters,
        styleCategories: styleFilters,
        minimumRating,
      }),
    [assets, deferredSearchQuery, libraryView, minimumRating, sceneFilters, selectedFolder, styleFilters],
  )
  const visibleAssets = useMemo(
    () => (isRatingSortActive ? sortAssetsByRating(filteredAssets) : sortAssets(filteredAssets, sortMode)),
    [filteredAssets, isRatingSortActive, sortMode],
  )

  useEffect(() => {
    assetsRef.current = assets
    customTagsRef.current = customTags
    loopModeRef.current = loopMode
    visibleAssetsRef.current = visibleAssets
    snapshotInputsRef.current = {
      assets,
      customTags,
      folderRoots,
      libraryView,
      pendingMetadataPatches,
      selectedAssetId,
      selectedFolder,
    }
  })
  const selectedAsset = selectedAssetId
    ? assets.find((asset) => asset.id === selectedAssetId) ?? getSelectedAsset(visibleAssets, selectedAssetId)
    : getSelectedAsset(visibleAssets, selectedAssetId)
  const selectedDraftAsset = selectedAsset
    ? applyMetadataPatch(selectedAsset, pendingMetadataPatches[selectedAsset.id])
    : null
  const activeFilterLabels = useMemo(
    () => getActiveFilterLabels(libraryView, sceneFilters, styleFilters),
    [libraryView, sceneFilters, styleFilters],
  )
  const pendingWriteCount = Object.keys(pendingMetadataPatches).length

  useEffect(() => {
    let cancelled = false

    async function restoreAppState() {
      const savedState = await window.appState?.load?.()
      if (cancelled) return

      const restoredState = normalizePersistedAppState(savedState)
      if (restoredState) {
        const activeLibrary =
          restoredState.libraries.find((library) => library.id === restoredState.activeLibraryId) ??
          restoredState.libraries[0]

        setLibraries(restoredState.libraries)
        setActiveLibraryId(activeLibrary.id)
        setAssets(activeLibrary.assets)
        setCustomTags(activeLibrary.customTags)
        setFolderRoots(activeLibrary.folderRoots)
        setSelectedFolder(ROOT_FOLDER)
        setLibraryView({ kind: 'library' })
        setSearchQuery('')
        setSceneFilters([])
        setStyleFilters([])
        setSelectedAssetId(activeLibrary.assets[0]?.id ?? null)
        setPendingMetadataPatches(restoredState.pendingMetadataPatches)
        setVisiblePanels(restoredState.visiblePanels)
        setVisibleColumns(restoredState.visibleColumns)
        setColumnWidths(restoredState.columnWidths)
        setSortMode(restoredState.sortMode)
        setIsRatingSortActive(restoredState.isRatingSortActive)
        setInterfaceMode(restoredState.interfaceMode)
        setThemeMode(restoredState.themeMode)
        setAutoPlayOnSelect(restoredState.autoPlayOnSelect)
        setLoopMode(restoredState.loopMode)
        setVolumeDb(restoredState.volumeDb)
        setPlayback({ assetId: null, currentTime: 0, isPlaying: false })

        if (restoredState.libraries.some((library) => library.assets.length > 0)) {
          startMetadataScanRef.current?.(restoredState.libraries)
        }
      }

      didRestoreAppStateRef.current = true
    }

    if (!window.appState?.load) {
      didRestoreAppStateRef.current = true
      return () => {
        cancelled = true
      }
    }

    restoreAppState().catch(() => {
      didRestoreAppStateRef.current = true
    })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!didRestoreAppStateRef.current || !window.appState?.save) return

    const stateInputs: PersistedAppStateInputs = {
      activeLibraryId,
      assets,
      autoPlayOnSelect,
      columnWidths,
      customTags,
      folderRoots,
      interfaceMode,
      isRatingSortActive,
      libraries,
      loopMode,
      pendingMetadataPatches,
      sortMode,
      themeMode,
      visibleColumns,
      visiblePanels,
      volumeDb,
    }
    persistedAppStateInputsRef.current = stateInputs
    const saveTimer = window.setTimeout(() => {
      void window.appState?.save(createPersistedAppState(stateInputs)).catch(() => undefined)
    }, 700)

    return () => window.clearTimeout(saveTimer)
  }, [
    activeLibraryId,
    assets,
    autoPlayOnSelect,
    columnWidths,
    customTags,
    folderRoots,
    interfaceMode,
    isRatingSortActive,
    libraries,
    loopMode,
    pendingMetadataPatches,
    sortMode,
    themeMode,
    visibleColumns,
    visiblePanels,
    volumeDb,
  ])

  useEffect(() => {
    const saveCurrentState = () => {
      if (!didRestoreAppStateRef.current || !persistedAppStateInputsRef.current) return
      window.appState?.saveSync?.(createPersistedAppState(persistedAppStateInputsRef.current))
    }

    window.addEventListener('beforeunload', saveCurrentState)
    window.addEventListener('pagehide', saveCurrentState)
    return () => {
      window.removeEventListener('beforeunload', saveCurrentState)
      window.removeEventListener('pagehide', saveCurrentState)
    }
  }, [])

  const updateActiveLibraryRecord = useCallback((patch: Partial<Pick<AudioLibraryCollection, 'assets' | 'customTags' | 'folderRoots'>>) => {
    setLibraries((currentLibraries) =>
      currentLibraries.map((library) =>
        library.id === activeLibraryId ? { ...library, ...patch } : library,
      ),
    )
  }, [activeLibraryId])

  const mergeScannedMetadata = useCallback((patches: ScannedMetadataPatch[]) => {
    if (patches.length === 0) return

    setLibraries((currentLibraries) =>
      currentLibraries.map((library) => {
        const libraryPatches = patches.filter((patch) => patch.libraryId === library.id)
        return libraryPatches.length > 0
          ? { ...library, assets: applyScannedMetadataPatches(library.assets, libraryPatches) }
          : library
      }),
    )

    setAssets((currentAssets) => {
      const activePatches = patches.filter((patch) => patch.libraryId === activeLibraryId)
      return activePatches.length > 0 ? applyScannedMetadataPatches(currentAssets, activePatches) : currentAssets
    })
  }, [activeLibraryId])

  const startMetadataScan = useCallback(async (scanLibraries: AudioLibraryCollection[], force = false) => {
    const api = window.audioLibrary
    const targets = scanLibraries
      .flatMap((library) => library.assets.map((asset) => ({ asset, libraryId: library.id })))
      .filter(({ asset }) => (!asset.albumArtUrl || !asset.composer) && (force || !asset.metadataScanned))
    const total = targets.length
    const token = metadataScanTokenRef.current + 1
    metadataScanTokenRef.current = token

    if (total === 0) {
      setMetadataScan({ isActive: false, scanned: 0, total: 0 })
      setImportMessage('扫描库完成：没有需要更新的封面或作曲家信息')
      return
    }

    const readAudioBytes = api?.readAudioFileSlice
      ? (filePath: string) => api.readAudioFileSlice!(filePath, 0, METADATA_SCAN_BYTES)
      : api?.readAudioFile

    if (!readAudioBytes) {
      setMetadataScan({ isActive: false, scanned: 0, total: 0 })
      setImportMessage('扫描库完成：当前环境不支持后台读取音频')
      return
    }

    setMetadataScan({ isActive: true, scanned: 0, total })
    setImportMessage(`后台扫描库：0 / ${total}`)

    let scanned = 0
    let pendingPatches: ScannedMetadataPatch[] = []

    for (const target of targets) {
      if (metadataScanTokenRef.current !== token) return

      try {
        const audioBytes = await readAudioBytes(target.asset.path)
        const metadata = analyzeAudioMetadataBytes(audioBytes)
        const patch: AssetMetadataPatch = {}

        if (metadata.albumArtUrl && metadata.albumArtUrl !== target.asset.albumArtUrl) {
          patch.albumArtUrl = metadata.albumArtUrl
        }

        if (metadata.composer && metadata.composer !== target.asset.composer) {
          patch.composer = metadata.composer
        }

        pendingPatches.push({ assetId: target.asset.id, libraryId: target.libraryId, patch })
      } catch {
        // Individual files can fail to read or parse; keep the rest of the scan moving.
      }

      scanned += 1

      if (pendingPatches.length >= METADATA_SCAN_BATCH_SIZE) {
        mergeScannedMetadata(pendingPatches)
        pendingPatches = []
      }

      if (scanned % METADATA_SCAN_PROGRESS_INTERVAL === 0 || scanned === total) {
        setMetadataScan({ isActive: true, scanned, total })
        setImportMessage(`后台扫描库：${scanned} / ${total}`)
        await waitForIdleFrame()
      }
    }

    if (pendingPatches.length > 0) {
      mergeScannedMetadata(pendingPatches)
    }

    if (metadataScanTokenRef.current === token) {
      setMetadataScan({ isActive: false, scanned: total, total })
      setImportMessage(`扫描库完成：${total} 个文件`)
    }
  }, [mergeScannedMetadata])

  useEffect(() => {
    startMetadataScanRef.current = (scanLibraries) => void startMetadataScan(scanLibraries)
  }, [startMetadataScan])

  const makeSnapshot = useCallback((): LibrarySnapshot => {
    const inputs = snapshotInputsRef.current!
    return {
      assets: inputs.assets,
      customTags: inputs.customTags,
      folderRoots: inputs.folderRoots,
      libraryView: inputs.libraryView,
      pendingMetadataPatches: inputs.pendingMetadataPatches,
      selectedAssetId: inputs.selectedAssetId,
      selectedFolder: inputs.selectedFolder,
    }
  }, [])

  const restoreSnapshot = useCallback((snapshot: LibrarySnapshot) => {
    setAssets(snapshot.assets)
    setCustomTags(snapshot.customTags)
    setFolderRoots(snapshot.folderRoots)
    setLibraryView(snapshot.libraryView)
    setPendingMetadataPatches(snapshot.pendingMetadataPatches)
    setSelectedAssetId(snapshot.selectedAssetId)
    setSelectedFolder(snapshot.selectedFolder)
    updateActiveLibraryRecord({ assets: snapshot.assets, customTags: snapshot.customTags, folderRoots: snapshot.folderRoots })
  }, [updateActiveLibraryRecord])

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

  const applyImportedAssets = (importedAssets: AudioAsset[], successMessage: string, nextFolderRoots: string[] = []) => {
    if (importedAssets.length === 0) {
      setImportMessage('没有找到可导入的音频文件')
      return
    }

    recordUndoPoint()
    const nextCustomTags = getCustomTagOptions(importedAssets, customTags)
    setAssets(importedAssets)
    setCustomTags(nextCustomTags)
    setFolderRoots(nextFolderRoots)
    updateActiveLibraryRecord({ assets: importedAssets, customTags: nextCustomTags, folderRoots: nextFolderRoots })
    setSelectedFolder(ROOT_FOLDER)
    setLibraryView({ kind: 'library' })
    selectFirstVisibleAsset(importedAssets)
    setPlayback({ assetId: null, currentTime: 0, isPlaying: false })
    setPendingMetadataPatches({})
    setImportMessage(successMessage)
    if (window.audioLibrary?.readAudioFileSlice || window.audioLibrary?.readAudioFile) {
      void startMetadataScan([
        {
          id: activeLibraryId,
        name: activeLibraryName,
        assets: importedAssets,
        customTags: nextCustomTags,
        folderRoots: nextFolderRoots,
      },
      ])
    }
  }
  const applyImportedAssetsRef = useRef(applyImportedAssets)
  useEffect(() => {
    applyImportedAssetsRef.current = applyImportedAssets
  })

  const handleImportFolder = useCallback(async () => {
    setIsImporting(true)
    setImportMessage(null)

    try {
      const importResult = await importAudioFolderWithRoots()
      applyImportedAssetsRef.current(importResult.assets, `已导入 ${importResult.assets.length} 个音频文件`, importResult.folderRoots)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setImportMessage('已取消导入')
        return
      }

      setImportMessage(error instanceof Error ? error.message : '导入失败')
    } finally {
      setIsImporting(false)
    }
  }, [])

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

  const handleDroppedFiles = useCallback(async (files: FileList) => {
    setIsImporting(true)
    setImportMessage(null)

    try {
      const importedAssets = await createAudioAssetsFromDroppedFiles(files)
      applyImportedAssetsRef.current(importedAssets, `已拖入 ${importedAssets.length} 个音频文件`)
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : '拖入导入失败')
    } finally {
      setIsImporting(false)
    }
  }, [])

  const handleAssetPatch = useCallback((assetId: string, patch: AssetMetadataPatch, shouldRecordHistory = false) => {
    if (shouldRecordHistory) recordUndoPoint()
    const nextAssets = updateAssetMetadata(assetsRef.current, assetId, patch)
    setAssets(nextAssets)
    updateActiveLibraryRecord({ assets: nextAssets })
  }, [recordUndoPoint, updateActiveLibraryRecord])

  const handleDraftAssetPatch = useCallback((assetId: string, patch: AssetMetadataPatch) => {
    setPendingMetadataPatches((currentPatches) => {
      const baseAsset = assetsRef.current.find((asset) => asset.id === assetId)
      if (!baseAsset) return currentPatches
      const mergedPatch = { ...(currentPatches[assetId] ?? {}), ...patch }
      const draftAsset = applyMetadataPatch(baseAsset, mergedPatch)
      return {
        ...currentPatches,
        [assetId]: extractEditableMetadataPatch(draftAsset),
      }
    })
  }, [])

  const handleWritePendingMetadata = () => {
    if (pendingWriteCount === 0) {
      setImportMessage('没有待写入的标签修改')
      return
    }

    recordUndoPoint()
    const nextAssets = assets.map((asset) =>
      pendingMetadataPatches[asset.id] ? applyMetadataPatch(asset, pendingMetadataPatches[asset.id]) : asset,
    )
    const nextCustomTags = getCustomTagOptions(nextAssets, customTags)
    setAssets(nextAssets)
    setCustomTags(nextCustomTags)
    updateActiveLibraryRecord({ assets: nextAssets, customTags: nextCustomTags })
    setPendingMetadataPatches({})
    setImportMessage(`已写入 ${pendingWriteCount} 个素材标签`)
  }

  const handleRemoveSelectedFolder = useCallback(() => {
    if (selectedFolder === ROOT_FOLDER) return

    recordUndoPoint()
    const nextAssets = assets.filter(
      (asset) => asset.folderPath !== selectedFolder && !asset.folderPath.startsWith(`${selectedFolder}/`),
    )
    setAssets(nextAssets)
    updateActiveLibraryRecord({ assets: nextAssets })
    setSelectedAssetId(nextAssets[0]?.id ?? null)
    setPendingMetadataPatches((currentPatches) => removePatchesForMissingAssets(currentPatches, nextAssets))
    setSelectedFolder(ROOT_FOLDER)
    setLibraryView({ kind: 'library' })
  }, [assets, recordUndoPoint, selectedFolder, updateActiveLibraryRecord])

  const handleSelectFolder = useCallback((folder: string) => {
    setSelectedFolder(folder)
    setLibraryView({ kind: 'library' })
  }, [])

  const handleToggleSceneCategory = useCallback((category: SceneCategory) => {
    setSceneFilters((filters) => toggleArrayValue(filters, category))
  }, [])

  const handleToggleStyleCategory = useCallback((category: StyleCategory) => {
    setStyleFilters((filters) => toggleArrayValue(filters, category))
  }, [])

  const handleRemoveCustomTag = useCallback((tag: string) => {
    recordUndoPoint()
    const nextCustomTags = customTags.filter((currentTag) => currentTag !== tag)
    const nextAssets = assets.map((asset) => ({
      ...asset,
      tags: asset.tags.filter((assetTag) => assetTag !== tag),
    }))
    setCustomTags(nextCustomTags)
    setAssets(nextAssets)
    updateActiveLibraryRecord({ assets: nextAssets, customTags: nextCustomTags })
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
  }, [assets, customTags, libraryView, recordUndoPoint, updateActiveLibraryRecord])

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

  const handleCreateCustomTag = useCallback((tag: string) => {
    const nextTag = tag.trim()
    if (!nextTag) return
    recordUndoPoint()
    const nextCustomTags = getCustomTagOptions(assetsRef.current, [...customTagsRef.current, nextTag])
    setCustomTags(nextCustomTags)
    updateActiveLibraryRecord({ customTags: nextCustomTags })
  }, [recordUndoPoint, updateActiveLibraryRecord])

  const loadLibrary = (library: AudioLibraryCollection) => {
    metadataScanTokenRef.current += 1
    setMetadataScan({ isActive: false, scanned: 0, total: 0 })
    setActiveLibraryId(library.id)
    setAssets(library.assets)
    setCustomTags(library.customTags)
    setFolderRoots(library.folderRoots)
    setSelectedFolder(ROOT_FOLDER)
    setLibraryView({ kind: 'library' })
    setSceneFilters([])
    setStyleFilters([])
    setSearchQuery('')
    setSelectedAssetId(library.assets[0]?.id ?? null)
    setPlayback({ assetId: null, currentTime: 0, isPlaying: false })
    setPendingMetadataPatches({})
  }

  const createLibrary = () => {
    const name = libraryDraftName.trim()
    if (!name) return

    const nextLibrary: AudioLibraryCollection = {
      id: `library-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name,
      assets: [],
      customTags: [],
      folderRoots: [],
    }
    setLibraries((currentLibraries) => [...currentLibraries, nextLibrary])
    setLibraryDraftName('')
    loadLibrary(nextLibrary)
    setImportMessage(`已创建库：${name}`)
  }

  const deleteLibrary = (libraryId: string) => {
    if (libraries.length <= 1) {
      setImportMessage('至少需要保留一个库')
      return
    }

    const targetLibrary = libraries.find((library) => library.id === libraryId)
    if (!targetLibrary) return

    const confirmed = window.confirm(`删除库「${targetLibrary.name}」？该操作会从当前应用移除这个库的素材列表和标签。`)
    if (!confirmed) return

    const remainingLibraries = libraries.filter((library) => library.id !== libraryId)
    setLibraries(remainingLibraries)
    if (libraryId === activeLibraryId) {
      loadLibrary(remainingLibraries[0])
    }
    setImportMessage(`已删除库：${targetLibrary.name}`)
  }

  const selectLibrary = (libraryId: string) => {
    const library = libraries.find((currentLibrary) => currentLibrary.id === libraryId)
    if (!library) return
    loadLibrary(library)
    setImportMessage(`已切换库：${library.name}`)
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

  const playAsset = useCallback((assetId: string, currentTime = 0) => {
    setPlayback({
      assetId,
      currentTime,
      isPlaying: true,
    })
  }, [])

  const toggleSelectedAssetPlayback = () => {
    if (!selectedAsset) return
    setPlayback((currentPlayback) => ({
      assetId: selectedAsset.id,
      currentTime: currentPlayback.assetId === selectedAsset.id ? currentPlayback.currentTime : 0,
      isPlaying: currentPlayback.assetId === selectedAsset.id ? !currentPlayback.isPlaying : true,
    }))
  }

  const selectAsset = useCallback((assetId: string) => {
    setSelectedAssetId(assetId)
    if (autoPlayOnSelect) playAsset(assetId)
  }, [autoPlayOnSelect, playAsset])

  const handleRateAsset = useCallback((assetId: string, rating: number) => {
    handleAssetPatch(assetId, { rating }, true)
  }, [handleAssetPatch])

  const toggleRatingSort = useCallback(() => {
    setIsRatingSortActive((currentValue) => !currentValue)
  }, [])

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

  const locateAssetInExplorer = useCallback(async (asset: AudioAsset) => {
    const didLocate = await window.audioLibrary?.locateFile?.(asset.path)
    setImportMessage(didLocate ? `已定位：${asset.name}` : '当前环境不支持定位文件')
  }, [])

  const handlePlaybackEnd = useCallback((assetId: string) => {
    const currentVisibleAssets = visibleAssetsRef.current
    if (loopModeRef.current !== 'list' || currentVisibleAssets.length === 0) return
    const currentIndex = Math.max(
      0,
      currentVisibleAssets.findIndex((asset) => asset.id === assetId),
    )
    const nextAsset = currentVisibleAssets[(currentIndex + 1) % currentVisibleAssets.length]
    if (!nextAsset) return
    setSelectedAssetId(nextAsset.id)
    playAsset(nextAsset.id)
  }, [playAsset])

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
          folderRoots,
          assets,
        },
        null,
        2,
      ),
      'application/json',
    )
  }

  const scanLibrariesForFiles = async (scanLibraries: AudioLibraryCollection[]) => {
    const rescannableLibraries = scanLibraries.filter((library) => library.folderRoots.length > 0)

    if (rescannableLibraries.length === 0) {
      setImportMessage('当前库没有可扫描的文件夹路径')
      void startMetadataScan(scanLibraries, true)
      return
    }

    setImportMessage('扫描库中...')

    let addedCount = 0
    let removedCount = 0
    const updatedLibraries: AudioLibraryCollection[] = []

    for (const library of scanLibraries) {
      if (library.folderRoots.length === 0) {
        updatedLibraries.push(library)
        continue
      }

      try {
        const scannedAssets = await scanImportedFolders(library.folderRoots)
        const mergeResult = mergeRescannedAssets(library.assets, scannedAssets)
        addedCount += mergeResult.addedCount
        removedCount += mergeResult.removedCount
        updatedLibraries.push({ ...library, assets: mergeResult.assets })
      } catch (error) {
        updatedLibraries.push(library)
        setImportMessage(error instanceof Error ? error.message : '扫描库失败')
      }
    }

    setLibraries((currentLibraries) =>
      currentLibraries.map((library) => updatedLibraries.find((updatedLibrary) => updatedLibrary.id === library.id) ?? library),
    )

    const updatedActiveLibrary = updatedLibraries.find((library) => library.id === activeLibraryId)
    if (updatedActiveLibrary) {
      setAssets(updatedActiveLibrary.assets)
      setCustomTags(updatedActiveLibrary.customTags)
      setFolderRoots(updatedActiveLibrary.folderRoots)
      setSelectedAssetId((currentAssetId) =>
        updatedActiveLibrary.assets.some((asset) => asset.id === currentAssetId)
          ? currentAssetId
          : updatedActiveLibrary.assets[0]?.id ?? null,
      )
      setPendingMetadataPatches((currentPatches) => removePatchesForMissingAssets(currentPatches, updatedActiveLibrary.assets))
    }

    setImportMessage(`扫描库完成：新增 ${addedCount} 个，移除 ${removedCount} 个`)
    void startMetadataScan(updatedLibraries, true)
  }

  const scanCurrentLibrary = () => {
    void scanLibrariesForFiles([
      {
        id: activeLibraryId,
        name: activeLibraryName,
        assets,
        customTags,
        folderRoots,
      },
    ])
  }

  const scanAllLibraries = () => {
    const currentLibraries = libraries.map((library) =>
      library.id === activeLibraryId ? { ...library, assets, customTags, folderRoots } : library,
    )
    void scanLibrariesForFiles(currentLibraries)
  }

  const menuDefinitions: AppMenuDefinition[] = [
    {
      id: 'file',
      label: '文件',
      sections: [
        {
          id: 'import',
          items: [
            { id: 'manage-libraries', label: '库', onSelect: () => setLibraryManagerOpen(true) },
            { id: 'import-folder', label: '导入文件夹', onSelect: handleImportFolder },
            { id: 'import-files', label: '导入文件', onSelect: handleImportFiles },
          ],
        },
        {
          id: 'scan-library',
          items: [
            {
              id: 'scan-current-library',
              label: '扫描当前库',
              onSelect: scanCurrentLibrary,
            },
            {
              id: 'scan-all-libraries',
              label: '扫描所有库',
              onSelect: scanAllLibraries,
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
            { id: 'column-tags', label: '标签', checked: visibleColumns.includes('tags'), onSelect: () => toggleColumn('tags') },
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
        {
          id: 'theme',
          label: '主题',
          items: [
            { id: 'theme-light', label: '浅色', checked: themeMode === 'light', onSelect: () => setThemeMode('light') },
            { id: 'theme-dark', label: '深色', checked: themeMode === 'dark', onSelect: () => setThemeMode('dark') },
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
            { id: 'about', label: '关于', onSelect: () => setImportMessage('GK Vault v1.0 · 作者：Gokou · 数据库版本：本地状态 1 · 许可证：ISC') },
          ],
        },
      ],
    },
  ]

  const shellClassName = [
    'audio-app-shell',
    `mode-${interfaceMode}`,
    `theme-${themeMode}`,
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
          <h1>{activeLibraryName}</h1>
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
          <button className="toolbar-button" type="button" onClick={scanCurrentLibrary}>
            扫描库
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

      <section className="view-tab-bar filter-status-bar" aria-label="已选筛选标签">
        <span className="filter-status-title">筛选标签</span>
        {activeFilterLabels.length > 0 ? (
          activeFilterLabels.map((label) => (
            <span className="active-filter-chip" key={label}>
              {label}
            </span>
          ))
        ) : (
          <span className="active-filter-empty">未选择筛选标签</span>
        )}
        <div className="scan-progress" aria-label="专辑图识别进度">
          <span>
            {metadataScan.isActive
              ? `扫描库 ${metadataScan.scanned} / ${metadataScan.total}`
              : `已识别专辑图 ${albumArtCount} / ${assets.length}`}
          </span>
          <div className="progress-track">
            <span
              style={{
                width: metadataScan.isActive && metadataScan.total > 0
                  ? `${(metadataScan.scanned / metadataScan.total) * 100}%`
                  : assets.length > 0
                    ? `${(albumArtCount / assets.length) * 100}%`
                    : '0%',
              }}
            />
          </div>
          <strong>
            {metadataScan.isActive && metadataScan.total > 0
              ? `${Math.round((metadataScan.scanned / metadataScan.total) * 100)}%`
              : assets.length > 0
                ? `${Math.round((albumArtCount / assets.length) * 100)}%`
                : '0%'}
          </strong>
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
              onSelectFolder={handleSelectFolder}
              onSelectLibraryView={setLibraryView}
              onToggleSceneCategory={handleToggleSceneCategory}
              onToggleStyleCategory={handleToggleStyleCategory}
              sceneFilters={sceneFilters}
              selectedFolder={selectedFolder}
              styleFilters={styleFilters}
            />
          </div>
        ) : null}

        <div className="main-column">
          <AssetTable
            assets={visibleAssets}
            columnWidths={columnWidths}
            onColumnWidthsChange={setColumnWidths}
            onDropFiles={handleDroppedFiles}
            onLocateAsset={locateAssetInExplorer}
            onRateAsset={handleRateAsset}
            onSelectAsset={selectAsset}
            onToggleRatingSort={toggleRatingSort}
            ratingSortActive={isRatingSortActive}
            selectedAssetId={selectedAsset?.id ?? null}
            visibleColumns={visibleColumns}
          />
          {visiblePanels.waveform ? (
            <WaveformPlayer
              asset={selectedAsset}
              loopMode={loopMode}
              onAssetAnalysis={handleAssetPatch}
              onPlaybackEnd={handlePlaybackEnd}
              onPlaybackChange={setPlayback}
              onVolumeDbChange={setVolumeDb}
              playback={playback}
              volumeDb={volumeDb}
            />
          ) : null}
        </div>

        {visiblePanels.metadata ? (
          <div className="right-column">
            <InspectorPanel
              asset={selectedDraftAsset}
              customTags={customTagOptions}
              hasPendingChanges={Boolean(selectedAsset && pendingMetadataPatches[selectedAsset.id])}
              onChange={handleDraftAssetPatch}
            />
          </div>
        ) : null}
      </div>

      {libraryManagerOpen ? (
        <LibraryManagerWindow
          activeLibraryId={activeLibraryId}
          draftName={libraryDraftName}
          libraries={libraries}
          onChangeDraftName={setLibraryDraftName}
          onClose={() => setLibraryManagerOpen(false)}
          onCreateLibrary={createLibrary}
          onDeleteLibrary={deleteLibrary}
          onSelectLibrary={selectLibrary}
        />
      ) : null}
    </main>
  )
}

function createPersistedAppState({
  activeLibraryId,
  assets,
  autoPlayOnSelect,
  columnWidths,
  customTags,
  folderRoots,
  interfaceMode,
  isRatingSortActive,
  libraries,
  loopMode,
  pendingMetadataPatches,
  sortMode,
  themeMode,
  visibleColumns,
  visiblePanels,
  volumeDb,
}: Omit<PersistedAppState, 'version' | 'libraries'> & {
  assets: AudioAsset[]
  customTags: string[]
  folderRoots: string[]
  libraries: AudioLibraryCollection[]
}): PersistedAppState {
  const persistedLibraries = libraries.map((library) =>
    serializeLibraryForPersistence(
      library.id === activeLibraryId ? { ...library, assets, customTags, folderRoots } : library,
    ),
  )

  return {
    version: APP_STATE_VERSION,
    activeLibraryId,
    autoPlayOnSelect,
    columnWidths,
    interfaceMode,
    isRatingSortActive,
    libraries: persistedLibraries.length > 0
      ? persistedLibraries
      : [serializeLibraryForPersistence({ id: DEFAULT_LIBRARY_ID, name: 'Library', assets, customTags, folderRoots })],
    loopMode,
    pendingMetadataPatches,
    sortMode,
    themeMode,
    visibleColumns,
    visiblePanels,
    volumeDb,
  }
}

function serializeLibraryForPersistence(library: AudioLibraryCollection): AudioLibraryCollection {
  return {
    ...library,
    assets: library.assets.map(serializeAssetForPersistence),
  }
}

// eslint-disable-next-line react-refresh/only-export-components -- pure persistence helper exported for unit tests
export function serializeAssetForPersistence(asset: AudioAsset): AudioAsset {
  const serializedAsset: AudioAsset = {
    id: asset.id,
    fileUrl: asset.fileUrl,
    name: asset.name,
    path: asset.path,
    folderPath: asset.folderPath,
    durationSeconds: asset.durationSeconds,
    bpm: asset.bpm,
    keyTonic: asset.keyTonic,
    keyMode: asset.keyMode,
    composer: asset.composer,
    tags: asset.tags,
    sceneCategories: asset.sceneCategories,
    styleCategories: asset.styleCategories,
    rating: asset.rating,
    sampleRate: asset.sampleRate,
    channels: asset.channels,
    waveformPeaks: [],
  }

  if (asset.albumArtUrl) serializedAsset.albumArtUrl = asset.albumArtUrl
  if (asset.metadataScanned) serializedAsset.metadataScanned = true
  return serializedAsset
}

function normalizePersistedAppState(value: unknown): PersistedAppState | null {
  if (!isRecord(value) || value.version !== APP_STATE_VERSION) return null

  const libraries = normalizeLibraries(value.libraries)
  if (libraries.length === 0) return null

  const activeLibraryId =
    typeof value.activeLibraryId === 'string' && libraries.some((library) => library.id === value.activeLibraryId)
      ? value.activeLibraryId
      : libraries[0].id
  const activeLibrary = libraries.find((library) => library.id === activeLibraryId) ?? libraries[0]

  return {
    version: APP_STATE_VERSION,
    activeLibraryId,
    autoPlayOnSelect: value.autoPlayOnSelect === true,
    columnWidths: normalizeColumnWidths(value.columnWidths),
    interfaceMode: normalizeInterfaceMode(value.interfaceMode),
    isRatingSortActive: value.isRatingSortActive === true,
    libraries,
    loopMode: normalizeLoopMode(value.loopMode),
    pendingMetadataPatches: normalizePendingMetadataPatches(value.pendingMetadataPatches, activeLibrary.assets),
    sortMode: normalizeSortMode(value.sortMode),
    themeMode: normalizeThemeMode(value.themeMode),
    visibleColumns: normalizeVisibleColumns(value.visibleColumns),
    visiblePanels: normalizeVisiblePanels(value.visiblePanels),
    volumeDb: clampNumber(value.volumeDb, -20, 6, 0),
  }
}

function normalizeLibraries(value: unknown): AudioLibraryCollection[] {
  if (!Array.isArray(value)) return []

  return value
    .map((library) => {
      if (!isRecord(library) || typeof library.id !== 'string' || typeof library.name !== 'string') return null

      return {
        id: library.id,
        name: library.name.trim() || 'Library',
        assets: normalizeAudioAssets(library.assets),
        customTags: normalizeStringArray(library.customTags),
        folderRoots: normalizeStringArray(library.folderRoots),
      }
    })
    .filter((library): library is AudioLibraryCollection => Boolean(library))
}

// eslint-disable-next-line react-refresh/only-export-components -- pure persistence helper exported for unit tests
export function normalizeAudioAssets(value: unknown): AudioAsset[] {
  if (!Array.isArray(value)) return []

  return value
    .map((asset): AudioAsset | null => {
      if (
        !isRecord(asset) ||
        typeof asset.id !== 'string' ||
        typeof asset.name !== 'string' ||
        typeof asset.path !== 'string' ||
        typeof asset.folderPath !== 'string'
      ) {
        return null
      }

      const normalizedAsset: AudioAsset = {
        id: asset.id,
        name: asset.name,
        path: asset.path,
        folderPath: asset.folderPath,
        durationSeconds: typeof asset.durationSeconds === 'number' && Number.isFinite(asset.durationSeconds) ? asset.durationSeconds : 0,
        bpm: typeof asset.bpm === 'number' && Number.isFinite(asset.bpm) ? Math.round(asset.bpm) : null,
        keyTonic: isKeyTonic(asset.keyTonic) ? asset.keyTonic : null,
        keyMode: isKeyMode(asset.keyMode) ? asset.keyMode : null,
        composer: typeof asset.composer === 'string' ? asset.composer : '',
        tags: normalizeStringArray(asset.tags),
        sceneCategories: normalizeSceneFilters(asset.sceneCategories),
        styleCategories: normalizeStyleFilters(asset.styleCategories),
        rating: clampNumber(asset.rating, 0, 5, 0),
        sampleRate: typeof asset.sampleRate === 'number' && Number.isFinite(asset.sampleRate) ? asset.sampleRate : 0,
        channels: typeof asset.channels === 'number' && Number.isFinite(asset.channels) ? asset.channels : 0,
        waveformPeaks: Array.isArray(asset.waveformPeaks) ? asset.waveformPeaks as AudioAsset['waveformPeaks'] : [],
      }

      if (typeof asset.fileUrl === 'string') normalizedAsset.fileUrl = asset.fileUrl
      if (typeof asset.albumArtUrl === 'string') normalizedAsset.albumArtUrl = asset.albumArtUrl
      if (asset.metadataScanned === true) normalizedAsset.metadataScanned = true
      return normalizedAsset
    })
    .filter((asset): asset is AudioAsset => Boolean(asset))
}

function normalizePendingMetadataPatches(
  value: unknown,
  assets: AudioAsset[],
): Record<string, AssetMetadataPatch> {
  if (!isRecord(value)) return {}

  const assetIds = new Set(assets.map((asset) => asset.id))
  return Object.fromEntries(
    Object.entries(value).filter(([assetId, patch]) => assetIds.has(assetId) && isRecord(patch)),
  ) as Record<string, AssetMetadataPatch>
}

function normalizeVisiblePanels(value: unknown): VisiblePanelsState {
  if (!isRecord(value)) return DEFAULT_VISIBLE_PANELS

  return {
    fileTree: value.fileTree !== false,
    metadata: value.metadata !== false,
    waveform: value.waveform !== false,
  }
}

function normalizeVisibleColumns(value: unknown): AssetColumnKey[] {
  if (!Array.isArray(value)) return DEFAULT_VISIBLE_COLUMNS
  const columns = value.filter((column): column is AssetColumnKey => isAssetColumnKey(column))
  return columns.length > 0 ? columns : DEFAULT_VISIBLE_COLUMNS
}

function normalizeColumnWidths(value: unknown): AssetColumnWidths {
  const widths = { ...DEFAULT_ASSET_COLUMN_WIDTHS }
  if (!isRecord(value)) return widths

  for (const column of Object.keys(widths) as AssetColumnKey[]) {
    widths[column] = clampNumber(value[column], 3, 45, widths[column])
  }
  return widths
}

function normalizeSceneFilters(value: unknown): SceneCategory[] {
  if (!Array.isArray(value)) return []
  return value.filter((category): category is SceneCategory => isSceneCategory(category))
}

function normalizeStyleFilters(value: unknown): StyleCategory[] {
  if (!Array.isArray(value)) return []
  return value.filter((category): category is StyleCategory => isStyleCategory(category))
}

function normalizeSortMode(value: unknown): SortMode {
  return SORT_MODES.includes(value as SortMode) ? (value as SortMode) : 'name-asc'
}

function normalizeLoopMode(value: unknown): LoopMode {
  return LOOP_MODES.includes(value as LoopMode) ? (value as LoopMode) : 'none'
}

function normalizeInterfaceMode(value: unknown): InterfaceMode {
  return value === 'compact' ? 'compact' : 'default'
}

function normalizeThemeMode(value: unknown): ThemeMode {
  return value === 'dark' ? 'dark' : 'light'
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return Array.from(new Set(value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean)))
}

function isKeyTonic(value: unknown): value is AudioAsset['keyTonic'] {
  return KEY_TONICS.includes(value as NonNullable<AudioAsset['keyTonic']>)
}

function isKeyMode(value: unknown): value is AudioAsset['keyMode'] {
  return KEY_MODES.includes(value as NonNullable<AudioAsset['keyMode']>)
}

function isSceneCategory(value: unknown): value is SceneCategory {
  return SCENE_CATEGORY_VALUES.includes(value as SceneCategory)
}

function isStyleCategory(value: unknown): value is StyleCategory {
  return STYLE_CATEGORY_VALUES.includes(value as StyleCategory)
}

function isAssetColumnKey(value: unknown): value is AssetColumnKey {
  return ASSET_COLUMN_KEYS.includes(value as AssetColumnKey)
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value * 10) / 10))
    : fallback
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

const KEY_TONICS: NonNullable<AudioAsset['keyTonic']>[] = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const KEY_MODES: NonNullable<AudioAsset['keyMode']>[] = ['major', 'minor']
const SCENE_CATEGORY_VALUES = SCENE_CATEGORY_OPTIONS.map((option) => option.value)
const STYLE_CATEGORY_VALUES = STYLE_CATEGORY_OPTIONS.map((option) => option.value)
const ASSET_COLUMN_KEYS: AssetColumnKey[] = ['cover', 'name', 'bpm', 'key', 'duration', 'composer', 'tags', 'scene', 'style', 'rating']
const SORT_MODES: SortMode[] = ['name-asc', 'name-desc', 'bpm-asc', 'bpm-desc', 'key-asc', 'key-desc', 'duration-asc', 'duration-desc']
const LOOP_MODES: LoopMode[] = ['none', 'track', 'region', 'list']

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

function mergeRescannedAssets(currentAssets: AudioAsset[], scannedAssets: AudioAsset[]) {
  const currentAssetByPath = new Map(currentAssets.map((asset) => [asset.path, asset]))
  const scannedPathSet = new Set(scannedAssets.map((asset) => asset.path))
  let addedCount = 0

  const assets = scannedAssets.map((scannedAsset) => {
    const existingAsset = currentAssetByPath.get(scannedAsset.path)
    if (!existingAsset) {
      addedCount += 1
      return scannedAsset
    }

    return {
      ...existingAsset,
      fileUrl: scannedAsset.fileUrl,
      folderPath: scannedAsset.folderPath,
      name: scannedAsset.name,
      path: scannedAsset.path,
    }
  })

  return {
    addedCount,
    assets,
    removedCount: currentAssets.filter((asset) => !scannedPathSet.has(asset.path)).length,
  }
}

function applyScannedMetadataPatches(assets: AudioAsset[], patches: ScannedMetadataPatch[]): AudioAsset[] {
  const patchByAssetId = new Map(patches.map((patch) => [patch.assetId, patch.patch]))
  return assets.map((asset) => {
    const patch = patchByAssetId.get(asset.id)
    if (!patch) return asset
    const patchedAsset =
      Object.keys(patch).length > 0 ? updateAssetMetadata([asset], asset.id, patch)[0] ?? asset : asset
    return patchedAsset.metadataScanned ? patchedAsset : { ...patchedAsset, metadataScanned: true }
  })
}

function waitForIdleFrame(): Promise<void> {
  return new Promise((resolve) => {
    const idleCallback = window.requestIdleCallback
    if (idleCallback) {
      idleCallback(() => resolve(), { timeout: 120 })
      return
    }

    window.setTimeout(resolve, 0)
  })
}

function LibraryManagerWindow({
  activeLibraryId,
  draftName,
  libraries,
  onChangeDraftName,
  onClose,
  onCreateLibrary,
  onDeleteLibrary,
  onSelectLibrary,
}: {
  activeLibraryId: string
  draftName: string
  libraries: AudioLibraryCollection[]
  onChangeDraftName: (name: string) => void
  onClose: () => void
  onCreateLibrary: () => void
  onDeleteLibrary: (libraryId: string) => void
  onSelectLibrary: (libraryId: string) => void
}) {
  return (
    <div className="library-manager-backdrop" role="presentation">
      <section aria-label="库管理" aria-modal="true" className="library-manager-window" role="dialog">
        <div className="library-manager-header">
          <h2>库管理</h2>
          <button aria-label="关闭库管理" className="icon-button" onClick={onClose} type="button">
            ×
          </button>
        </div>

        <div className="library-create-row">
          <input
            aria-label="新建库名称"
            onChange={(event) => onChangeDraftName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onCreateLibrary()
            }}
            placeholder="新建库名称"
            type="text"
            value={draftName}
          />
          <button className="toolbar-button primary" disabled={!draftName.trim()} onClick={onCreateLibrary} type="button">
            新建库
          </button>
        </div>

        <div className="library-manager-list" role="list">
          {libraries.map((library) => (
            <div className={`library-manager-item${library.id === activeLibraryId ? ' active' : ''}`} key={library.id} role="listitem">
              <div>
                <strong>{library.name}</strong>
                <span>{library.assets.length} 个文件 / {library.customTags.length} 个标签</span>
              </div>
              <button
                className="toolbar-button"
                disabled={library.id === activeLibraryId}
                onClick={() => onSelectLibrary(library.id)}
                type="button"
              >
                {library.id === activeLibraryId ? '当前库' : '选择'}
              </button>
              <button
                className="toolbar-button danger"
                disabled={libraries.length <= 1}
                onClick={() => onDeleteLibrary(library.id)}
                type="button"
              >
                删除
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function getActiveFilterLabels(
  libraryView: LibraryView,
  sceneFilters: SceneCategory[],
  styleFilters: StyleCategory[],
): string[] {
  const customTagLabels = libraryView.kind === 'custom-tag' ? [libraryView.tag] : []

  const sceneLabels = sceneFilters.map(
    (category) => SCENE_CATEGORY_OPTIONS.find((option) => option.value === category)?.label ?? category,
  )
  const styleLabels = styleFilters.map(
    (category) => STYLE_CATEGORY_OPTIONS.find((option) => option.value === category)?.label ?? category,
  )
  return [...customTagLabels, ...sceneLabels, ...styleLabels]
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
