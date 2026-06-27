import { useEffect, useMemo, useState } from 'react'
import { FolderPlus, Search, Tags } from 'lucide-react'
import { importAudioFolder } from './importFolder'
import {
  filterAssets,
  getCustomTagOptions,
  getLibraryViewTitle,
  getSelectedAsset,
  toggleArrayValue,
  updateAssetMetadata,
} from './libraryModel'
import { buildFolderTree, ROOT_FOLDER } from './sampleLibrary'
import type { AssetMetadataPatch, AudioAsset, LibraryView, PlaybackState, SceneCategory, StyleCategory } from './types'
import { AssetTable } from './components/AssetTable'
import { InspectorPanel } from './components/InspectorPanel'
import { LibrarySidebar } from './components/LibrarySidebar'
import { WaveformPlayer } from './components/WaveformPlayer'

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

  const folderTree = useMemo(() => buildFolderTree(assets), [assets])
  const customTagOptions = useMemo(() => getCustomTagOptions(assets, customTags), [assets, customTags])
  const albumArtCount = useMemo(() => assets.filter((asset) => Boolean(asset.albumArtUrl)).length, [assets])
  const visibleAssets = useMemo(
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
  const selectedAsset = getSelectedAsset(visibleAssets, selectedAssetId)

  const selectFirstVisibleAsset = (nextAssets: typeof assets) => {
    setSelectedAssetId(nextAssets[0]?.id ?? null)
  }

  const handleImportFolder = async () => {
    setIsImporting(true)
    setImportMessage(null)

    try {
      const importedAssets = await importAudioFolder()

      if (importedAssets.length === 0) {
        setImportMessage('没有找到可导入的音频文件')
        return
      }

      setAssets(importedAssets)
      setCustomTags(getCustomTagOptions(importedAssets, customTags))
      setSelectedFolder(ROOT_FOLDER)
      setLibraryView({ kind: 'library' })
      selectFirstVisibleAsset(importedAssets)
      setPlayback({ assetId: null, currentTime: 0, isPlaying: false })
      setImportMessage(`已导入 ${importedAssets.length} 个音频文件`)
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

  const handleAssetPatch = (assetId: string, patch: AssetMetadataPatch) => {
    setAssets((currentAssets) => updateAssetMetadata(currentAssets, assetId, patch))
  }

  const handleRemoveSelectedFolder = () => {
    if (selectedFolder === ROOT_FOLDER) return

    setAssets((currentAssets) => {
      const nextAssets = currentAssets.filter(
        (asset) => asset.folderPath !== selectedFolder && !asset.folderPath.startsWith(`${selectedFolder}/`),
      )
      setSelectedAssetId(nextAssets[0]?.id ?? null)
      return nextAssets
    })
    setSelectedFolder(ROOT_FOLDER)
    setLibraryView({ kind: 'library' })
  }

  const handleRemoveCustomTag = (tag: string) => {
    setCustomTags((currentTags) => currentTags.filter((currentTag) => currentTag !== tag))
    setAssets((currentAssets) =>
      currentAssets.map((asset) => ({
        ...asset,
        tags: asset.tags.filter((assetTag) => assetTag !== tag),
      })),
    )
    if (libraryView.kind === 'custom-tag' && libraryView.tag === tag) {
      setLibraryView({ kind: 'library' })
    }
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.code !== 'Space' && event.key !== ' ') || event.repeat || !selectedAsset) return

      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return
      }

      event.preventDefault()
      setPlayback((currentPlayback) => ({
        assetId: selectedAsset.id,
        currentTime: currentPlayback.assetId === selectedAsset.id ? currentPlayback.currentTime : 0,
        isPlaying: currentPlayback.assetId === selectedAsset.id ? !currentPlayback.isPlaying : true,
      }))
    }

    document.addEventListener('keydown', handleKeyDown, { capture: true })
    return () => document.removeEventListener('keydown', handleKeyDown, { capture: true })
  }, [selectedAsset])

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
        const tag = libraryView.tag
        setCustomTags((currentTags) => currentTags.filter((currentTag) => currentTag !== tag))
        setAssets((currentAssets) =>
          currentAssets.map((asset) => ({
            ...asset,
            tags: asset.tags.filter((assetTag) => assetTag !== tag),
          })),
        )
        setLibraryView({ kind: 'library' })
        return
      }

      if (selectedFolder !== ROOT_FOLDER) {
        event.preventDefault()
        setAssets((currentAssets) => {
          const nextAssets = currentAssets.filter(
            (asset) => asset.folderPath !== selectedFolder && !asset.folderPath.startsWith(`${selectedFolder}/`),
          )
          setSelectedAssetId(nextAssets[0]?.id ?? null)
          return nextAssets
        })
        setSelectedFolder(ROOT_FOLDER)
        setLibraryView({ kind: 'library' })
      }
    }

    document.addEventListener('keydown', handleBackspace, { capture: true })
    return () => document.removeEventListener('keydown', handleBackspace, { capture: true })
  }, [libraryView, selectedFolder])

  const handleCreateCustomTag = (tag: string) => {
    const nextTag = tag.trim()
    if (!nextTag) return
    setCustomTags((currentTags) => getCustomTagOptions(assets, [...currentTags, nextTag]))
    setLibraryView({ kind: 'custom-tag', tag: nextTag })
  }

  return (
    <main className="audio-app-shell">
      <header className="app-title-menu-bar" aria-label="应用菜单">
        <strong className="app-menu-brand">GK Vault</strong>
        {['文件', '编辑', '视图', '播放', '工具', '窗口', '帮助'].map((menu) => (
          <button className="menu-button" key={menu} type="button">
            {menu}
          </button>
        ))}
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
          <h1>{getLibraryViewTitle(libraryView)}</h1>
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
          <button className="toolbar-button primary" type="button">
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
          <section className="queue-panel" aria-label="播放队列">
            <div className="queue-heading">
              <h2>队列</h2>
              <span>{Math.min(3, assets.length)}</span>
            </div>
            {assets.slice(0, 3).map((asset) => (
              <div className="queue-row" key={asset.id}>
                <span>{asset.name}</span>
                <strong>{asset.durationSeconds > 0 ? `${Math.floor(asset.durationSeconds / 60)}:${String(Math.round(asset.durationSeconds % 60)).padStart(2, '0')}` : '0:00'}</strong>
              </div>
            ))}
          </section>
        </div>

        <div className="main-column">
          <AssetTable
            assets={visibleAssets}
            onRateAsset={(assetId, rating) => handleAssetPatch(assetId, { rating })}
            onSelectAsset={setSelectedAssetId}
            selectedAssetId={selectedAsset?.id ?? null}
          />
          <WaveformPlayer
            asset={selectedAsset}
            onAssetAnalysis={(assetId, patch) => handleAssetPatch(assetId, patch)}
            onPlaybackChange={setPlayback}
            playback={playback}
          />
        </div>

        <div className="right-column">
          <InspectorPanel asset={selectedAsset} onChange={handleAssetPatch} />
          <section className="daw-drop-zone" aria-label="拖拽到 DAW">
            <strong>拖拽到 DAW</strong>
            <span>全曲或波形选区</span>
          </section>
        </div>
      </div>
    </main>
  )
}
