/// <reference types="vite/client" />

interface Window {
  audioLibrary?: {
    selectFolder: () => Promise<Array<{ fileUrl?: string; importRootPath?: string; name: string; path: string; folderPath: string }>>
    selectFiles?: () => Promise<Array<{ fileUrl?: string; importRootPath?: string; name: string; path: string; folderPath: string }>>
    scanFolders?: (rootPaths: string[]) => Promise<Array<{ fileUrl?: string; importRootPath?: string; name: string; path: string; folderPath: string }>>
    locateFile?: (filePath: string) => Promise<boolean>
    readAudioFile?: (filePath: string) => Promise<ArrayBuffer>
    readAudioFileSlice?: (filePath: string, start: number, length: number) => Promise<ArrayBuffer>
  }
  appWindow?: {
    minimize: () => void
    toggleMaximize: () => void
    close: () => void
  }
  appState?: {
    load: () => Promise<unknown>
    save: (state: unknown) => Promise<boolean>
    saveSync?: (state: unknown) => boolean
  }
}
