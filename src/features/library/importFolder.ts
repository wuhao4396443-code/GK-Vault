import type { AudioAsset } from './types'
import { syncMetadataTags } from './libraryModel'
import { inferComposerFromFileInfo } from '../audio/audioMetadata'

export interface ImportedAudioFile {
  fileUrl?: string
  importRootPath?: string
  name: string
  path: string
  folderPath: string
}

interface ElectronAudioLibraryApi {
  selectFolder: () => Promise<ImportedAudioFile[]>
  selectFiles?: () => Promise<ImportedAudioFile[]>
  scanFolders?: (rootPaths: string[]) => Promise<ImportedAudioFile[]>
}

interface DroppedFile extends File {
  path?: string
}

interface WindowWithDirectoryPicker extends Window {
  showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>
}

type FileSystemEntry = FileSystemDirectoryHandle | FileSystemFileHandle

export const AUDIO_FILE_EXTENSIONS = new Set(['wav', 'aif', 'aiff', 'mp3', 'flac', 'ogg', 'm4a'])

export interface AudioImportResult {
  assets: AudioAsset[]
  folderRoots: string[]
}

export async function importAudioFolder(): Promise<AudioAsset[]> {
  return (await importAudioFolderWithRoots()).assets
}

export async function importAudioFolderWithRoots(): Promise<AudioImportResult> {
  const electronApi = window.audioLibrary as ElectronAudioLibraryApi | undefined
  const directoryPickerWindow = window as WindowWithDirectoryPicker

  if (electronApi) {
    const files = await electronApi.selectFolder()
    return {
      assets: await createAudioAssetsFromImportedFiles(files),
      folderRoots: getImportRootPaths(files),
    }
  }

  if (!directoryPickerWindow.showDirectoryPicker) {
    throw new Error('当前环境不支持文件夹导入')
  }

  const directory = await directoryPickerWindow.showDirectoryPicker()
  const files = await collectFilesFromDirectoryHandle(directory)
  return {
    assets: await createAudioAssetsFromImportedFiles(files),
    folderRoots: [],
  }
}

export async function importAudioFiles(): Promise<AudioAsset[]> {
  const electronApi = window.audioLibrary as ElectronAudioLibraryApi | undefined

  if (!electronApi?.selectFiles) {
    throw new Error('当前环境不支持文件导入')
  }

  return createAudioAssetsFromImportedFiles(await electronApi.selectFiles())
}

export async function scanImportedFolders(rootPaths: string[]): Promise<AudioAsset[]> {
  const electronApi = window.audioLibrary as ElectronAudioLibraryApi | undefined

  if (!electronApi?.scanFolders) {
    throw new Error('当前环境不支持扫描库')
  }

  return createAudioAssetsFromImportedFiles(await electronApi.scanFolders(rootPaths))
}

export async function createAudioAssetsFromDroppedFiles(files: FileList | File[]): Promise<AudioAsset[]> {
  return createAudioAssetsFromImportedFiles(
    Array.from(files).map((file) => {
      const droppedFile = file as DroppedFile
      const nativePath = droppedFile.path || file.webkitRelativePath || file.name
      return {
        name: file.name,
        path: nativePath,
        folderPath: getDroppedFileFolder(nativePath),
      }
    }),
  )
}

export async function createAudioAssetsFromImportedFiles(
  files: ImportedAudioFile[],
): Promise<AudioAsset[]> {
  const audioFiles = files.filter((file) => isAudioFile(file.name))

  return audioFiles.map((file, index) => {
    const composer = inferComposerFromFileInfo(file)
    return makeAudioAsset(file, index, composer ? { composer } : undefined)
  })
}

async function collectFilesFromDirectoryHandle(
  directory: FileSystemDirectoryHandle,
  folderPath = '',
): Promise<ImportedAudioFile[]> {
  const files: ImportedAudioFile[] = []

  for await (const [name, entry] of directory.entries() as AsyncIterable<[string, FileSystemEntry]>) {
    if (entry.kind === 'directory') {
      const childFolderPath = joinPath(folderPath, name)
      files.push(...(await collectFilesFromDirectoryHandle(entry, childFolderPath)))
      continue
    }

    files.push({
      name,
      path: joinPath(directory.name, folderPath, name),
      folderPath: joinPath(directory.name, folderPath),
    })
  }

  return files
}

function makeAudioAsset(file: ImportedAudioFile, index: number, metadata: Partial<AudioAsset> = {}): AudioAsset {
  const folderPath = file.folderPath || '导入文件'
  const seed = hashString(`${file.path}-${index}`)
  const composer = metadata.composer ?? ''
  const tags = syncMetadataTags(metadata.tags ?? [], null, null, null, composer, [], [], 0)

  return {
    id: `imported-${seed}-${index}`,
    fileUrl: file.fileUrl,
    name: file.name,
    path: file.path,
    folderPath,
    durationSeconds: metadata.durationSeconds ?? 0,
    bpm: null,
    keyTonic: null,
    keyMode: null,
    composer,
    tags,
    sceneCategories: [],
    styleCategories: [],
    rating: 0,
    albumArtUrl: metadata.albumArtUrl,
    sampleRate: metadata.sampleRate ?? 48000,
    channels: metadata.channels ?? 2,
    waveformPeaks: metadata.waveformPeaks ?? [],
  }
}

function isAudioFile(fileName: string): boolean {
  const extension = fileName.split('.').pop()?.toLowerCase()
  return extension ? AUDIO_FILE_EXTENSIONS.has(extension) : false
}

function hashString(value: string): number {
  let hash = 0
  for (const character of value) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  }
  return hash
}

function joinPath(...parts: string[]): string {
  return parts.filter(Boolean).join('/')
}

function getDroppedFileFolder(filePath: string): string {
  const normalizedPath = filePath.replaceAll('\\', '/')
  const parts = normalizedPath.split('/').filter(Boolean)
  return parts.length > 1 ? parts.slice(0, -1).pop() ?? '导入文件' : '导入文件'
}

function getImportRootPaths(files: ImportedAudioFile[]): string[] {
  return Array.from(
    new Set(
      files
        .map((file) => file.importRootPath?.trim())
        .filter((rootPath): rootPath is string => Boolean(rootPath)),
    ),
  )
}
