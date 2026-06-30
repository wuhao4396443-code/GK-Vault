const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('audioLibrary', {
  selectFolder: () => ipcRenderer.invoke('audio-library:select-folder'),
  selectFiles: () => ipcRenderer.invoke('audio-library:select-files'),
  scanFolders: (rootPaths) => ipcRenderer.invoke('audio-library:scan-folders', rootPaths),
  locateFile: (filePath) => ipcRenderer.invoke('audio-library:locate-file', filePath),
  readAudioFile: (filePath) => ipcRenderer.invoke('audio-library:read-audio-file', filePath),
  readAudioFileSlice: (filePath, start, length) => ipcRenderer.invoke('audio-library:read-audio-file-slice', filePath, start, length),
})

contextBridge.exposeInMainWorld('appWindow', {
  minimize: () => ipcRenderer.invoke('app-window:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('app-window:toggle-maximize'),
  close: () => ipcRenderer.invoke('app-window:close'),
})

contextBridge.exposeInMainWorld('appState', {
  load: () => ipcRenderer.invoke('app-state:load'),
  save: (state) => ipcRenderer.invoke('app-state:save', state),
  saveSync: (state) => ipcRenderer.sendSync('app-state:save-sync', state),
})
