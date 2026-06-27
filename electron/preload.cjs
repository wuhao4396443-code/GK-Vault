const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('audioLibrary', {
  selectFolder: () => ipcRenderer.invoke('audio-library:select-folder'),
  readAudioFile: (filePath) => ipcRenderer.invoke('audio-library:read-audio-file', filePath),
  createAudioClip: (clip) => ipcRenderer.invoke('audio-library:create-audio-clip', clip),
  startDragFile: (filePath) => ipcRenderer.send('audio-library:start-drag-file', filePath),
})

contextBridge.exposeInMainWorld('appWindow', {
  minimize: () => ipcRenderer.invoke('app-window:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('app-window:toggle-maximize'),
  close: () => ipcRenderer.invoke('app-window:close'),
})
