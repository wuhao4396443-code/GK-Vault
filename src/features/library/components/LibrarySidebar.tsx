import { ChevronDown, ChevronRight, Folder, FolderOpen, FolderPlus, Library, Plus, Trash2 } from 'lucide-react'
import { ROOT_FOLDER } from '../sampleLibrary'
import type { CSSProperties } from 'react'
import {
  SCENE_CATEGORY_OPTIONS,
  STYLE_CATEGORY_OPTIONS,
  type AudioAsset,
  type FolderTreeNode,
  type LibraryView,
  type SceneCategory,
  type StyleCategory,
} from '../types'
import { useState } from 'react'

interface LibrarySidebarProps {
  assets: AudioAsset[]
  customTags: string[]
  folderTree: FolderTreeNode[]
  libraryView: LibraryView
  selectedFolder: string
  sceneFilters: SceneCategory[]
  styleFilters: StyleCategory[]
  onCreateCustomTag: (tag: string) => void
  onImportFolder: () => void
  onRemoveCustomTag: (tag: string) => void
  onRemoveSelectedFolder: () => void
  onSelectFolder: (folder: string) => void
  onSelectLibraryView: (view: LibraryView) => void
  onToggleSceneCategory: (category: SceneCategory) => void
  onToggleStyleCategory: (category: StyleCategory) => void
}

export function LibrarySidebar({
  assets,
  customTags,
  folderTree,
  libraryView,
  selectedFolder,
  sceneFilters,
  styleFilters,
  onCreateCustomTag,
  onImportFolder,
  onRemoveCustomTag,
  onRemoveSelectedFolder,
  onSelectFolder,
  onSelectLibraryView,
  onToggleSceneCategory,
  onToggleStyleCategory,
}: LibrarySidebarProps) {
  const [draftTag, setDraftTag] = useState('')
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(() => new Set())
  const countForTag = (tag: string) => assets.filter((asset) => asset.tags.some((assetTag) => assetTag === tag)).length

  const createTag = () => {
    onCreateCustomTag(draftTag)
    setDraftTag('')
  }

  const toggleFolder = (folderPath: string) => {
    setCollapsedFolders((currentFolders) => {
      const nextFolders = new Set(currentFolders)
      if (nextFolders.has(folderPath)) {
        nextFolders.delete(folderPath)
      } else {
        nextFolders.add(folderPath)
      }
      return nextFolders
    })
  }

  return (
    <aside className="library-sidebar" aria-label="素材库导航">
      <div className="panel-heading">
        <div>
          <h2>文件夹</h2>
        </div>
        <div className="panel-actions">
          <button aria-label="导入到文件夹树" className="icon-button" onClick={onImportFolder} title="导入文件夹" type="button">
            <FolderPlus aria-hidden="true" size={14} />
          </button>
          <button
            aria-label="移除所选文件夹"
            className="icon-button"
            disabled={selectedFolder === ROOT_FOLDER}
            onClick={onRemoveSelectedFolder}
            title="仅从素材库移除，不删除磁盘文件"
            type="button"
          >
            <Trash2 aria-hidden="true" size={14} />
          </button>
          <Library aria-hidden="true" size={18} />
        </div>
      </div>

      <nav className="folder-list" aria-label="文件夹" role="tree">
        <FolderTreeButton
          count={assets.length}
          depth={0}
          name={ROOT_FOLDER}
          onSelect={onSelectFolder}
          path={ROOT_FOLDER}
          selectedFolder={selectedFolder}
        />
        {folderTree.map((folder) => (
          <FolderTreeBranch
            collapsedFolders={collapsedFolders}
            folder={folder}
            key={folder.path}
            onSelect={onSelectFolder}
            onToggle={toggleFolder}
            selectedFolder={selectedFolder}
          />
        ))}
      </nav>

      <div className="sidebar-section">
        <div className="sidebar-section-title">自定义标签</div>
        <div className="tag-create-row">
          <input
            aria-label="新建自定义标签"
            onChange={(event) => setDraftTag(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') createTag()
            }}
            placeholder="新建标签"
            type="text"
            value={draftTag}
          />
          <button aria-label="创建标签" className="icon-button" onClick={createTag} type="button">
            <Plus aria-hidden="true" size={14} />
          </button>
        </div>
        <button
          className={`filter-chip wide${libraryView.kind === 'library' ? ' selected' : ''}`}
          onClick={() => onSelectLibraryView({ kind: 'library' })}
          type="button"
        >
          Library <span>{assets.length}</span>
        </button>
        <div className="chip-cloud">
          {customTags.map((tag) => (
            <button
              className={`filter-chip${libraryView.kind === 'custom-tag' && libraryView.tag === tag ? ' selected' : ''}`}
              key={tag}
              onKeyDown={(event) => {
                if (event.key === 'Backspace' || event.key === 'Delete') {
                  event.preventDefault()
                  onRemoveCustomTag(tag)
                }
              }}
              onClick={() => onSelectLibraryView({ kind: 'custom-tag', tag })}
              type="button"
            >
              {tag} <span>{countForTag(tag)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-title">功能</div>
        <div className="chip-cloud">
          {SCENE_CATEGORY_OPTIONS.map((option) => (
            <button
              aria-label={`筛选功能 ${option.label}`}
              className={`filter-chip${sceneFilters.includes(option.value) ? ' selected' : ''}`}
              key={option.value}
              onClick={() => onToggleSceneCategory(option.value)}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-title">风格</div>
        <div className="chip-cloud">
          {STYLE_CATEGORY_OPTIONS.map((option) => (
            <button
              aria-label={`筛选风格 ${option.label}`}
              className={`filter-chip${styleFilters.includes(option.value) ? ' selected' : ''}`}
              key={option.value}
              onClick={() => onToggleStyleCategory(option.value)}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

    </aside>
  )
}

interface FolderTreeBranchProps {
  collapsedFolders: Set<string>
  folder: FolderTreeNode
  selectedFolder: string
  onSelect: (folder: string) => void
  onToggle: (folder: string) => void
}

function FolderTreeBranch({ collapsedFolders, folder, selectedFolder, onSelect, onToggle }: FolderTreeBranchProps) {
  const collapsed = collapsedFolders.has(folder.path)
  return (
    <>
      <FolderTreeButton
        collapsed={collapsed}
        count={folder.count}
        depth={folder.path.split('/').length - 1}
        hasChildren={folder.children.length > 0}
        name={folder.name}
        onSelect={onSelect}
        onToggle={onToggle}
        path={folder.path}
        selectedFolder={selectedFolder}
      />
      {collapsed
        ? null
        : folder.children.map((child) => (
            <FolderTreeBranch
              collapsedFolders={collapsedFolders}
              folder={child}
              key={child.path}
              onSelect={onSelect}
              onToggle={onToggle}
              selectedFolder={selectedFolder}
            />
          ))}
    </>
  )
}

interface FolderTreeButtonProps {
  collapsed?: boolean
  count: number
  depth: number
  hasChildren?: boolean
  name: string
  path: string
  selectedFolder: string
  onSelect: (folder: string) => void
  onToggle?: (folder: string) => void
}

function FolderTreeButton({
  collapsed = false,
  count,
  depth,
  hasChildren = false,
  name,
  path,
  selectedFolder,
  onSelect,
  onToggle,
}: FolderTreeButtonProps) {
  const selected = path === selectedFolder
  const Icon = selected ? FolderOpen : Folder
  const ToggleIcon = collapsed ? ChevronRight : ChevronDown

  return (
    <button
      aria-label={`${name} ${count}`}
      aria-level={depth + 1}
      className={`folder-item depth-${Math.min(depth, 4)}${selected ? ' selected' : ''}`}
      onClick={() => onSelect(path)}
      role="treeitem"
      style={{ '--folder-depth': depth } as CSSProperties}
      type="button"
    >
      <span aria-hidden="true" className="folder-indent" />
      {hasChildren ? (
        <span
          aria-label={`${collapsed ? '展开' : '收起'} ${name}`}
          className="folder-toggle"
          onClick={(event) => {
            event.stopPropagation()
            onToggle?.(path)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              event.stopPropagation()
              onToggle?.(path)
            }
          }}
          role="button"
          tabIndex={0}
          title={`${collapsed ? '展开' : '收起'} ${name}`}
        >
          <ToggleIcon aria-hidden="true" size={13} />
        </span>
      ) : (
        <span aria-hidden="true" className="folder-toggle placeholder" />
      )}
      <Icon aria-hidden="true" size={15} />
      <span className="folder-name">{name}</span>
      <span className="folder-count">{count}</span>
    </button>
  )
}
