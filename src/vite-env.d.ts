/// <reference types="vite/client" />

interface Window {
  audioLibrary?: {
    selectFolder: () => Promise<Array<{ fileUrl?: string; name: string; path: string; folderPath: string }>>
    selectFiles?: () => Promise<Array<{ fileUrl?: string; name: string; path: string; folderPath: string }>>
    locateFile?: (filePath: string) => Promise<boolean>
    readAudioFile?: (filePath: string) => Promise<ArrayBuffer>
  }
  appWindow?: {
    minimize: () => void
    toggleMaximize: () => void
    close: () => void
  }
}
