const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('audioLibrary', {
  selectFolder: () => ipcRenderer.invoke('audio-library:select-folder'),
  selectFiles: () => ipcRenderer.invoke('audio-library:select-files'),
  locateFile: (filePath) => ipcRenderer.invoke('audio-library:locate-file', filePath),
  readAudioFile: (filePath) => ipcRenderer.invoke('audio-library:read-audio-file', filePath),
})

contextBridge.exposeInMainWorld('appWindow', {
  minimize: () => ipcRenderer.invoke('app-window:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('app-window:toggle-maximize'),
  close: () => ipcRenderer.invoke('app-window:close'),
})
