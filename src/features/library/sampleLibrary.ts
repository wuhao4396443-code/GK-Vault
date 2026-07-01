import type { AudioAsset, FolderTreeNode } from './types'

export const ROOT_FOLDER = '全部文件'

type MutableFolderTreeNode = Omit<FolderTreeNode, 'children'> & {
  children: MutableFolderTreeNode[]
  childIndex: Map<string, MutableFolderTreeNode>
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
