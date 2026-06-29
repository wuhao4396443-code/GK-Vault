const { app, BrowserWindow, dialog, ipcMain, screen, shell } = require('electron')
const fs = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const AUDIO_FILE_EXTENSIONS = new Set(['.wav', '.aif', '.aiff', '.mp3', '.flac', '.ogg', '.m4a'])

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

function createMainWindow() {
  const defaultBounds = getWindowBoundsForPhysicalSize(2200, 1050)
  const mainWindow = new BrowserWindow({
    width: defaultBounds.width,
    height: defaultBounds.height,
    minWidth: 1000,
    minHeight: 600,
    frame: false,
    useContentSize: true,
    title: 'GK Vault',
    backgroundColor: '#f5f7fb',
    autoHideMenuBar: true,
    webPreferences: {
      autoplayPolicy: 'no-user-gesture-required',
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true,
    },
  })

  const devServerUrl = process.env.VITE_DEV_SERVER_URL
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl)
    return
  }

  mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
}

function getWindowBoundsForPhysicalSize(physicalWidth, physicalHeight) {
  const display = screen.getPrimaryDisplay()
  const scaleFactor = display.scaleFactor || 1
  return {
    width: Math.round(physicalWidth / scaleFactor),
    height: Math.round(physicalHeight / scaleFactor),
  }
}

ipcMain.handle('audio-library:select-folder', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory'],
    title: '导入音频文件夹',
  })

  if (result.canceled || result.filePaths.length === 0) {
    return []
  }

  return scanAudioFolder(result.filePaths[0])
})

ipcMain.handle('audio-library:select-files', async () => {
  const result = await dialog.showOpenDialog({
    filters: [{ name: 'Audio', extensions: Array.from(AUDIO_FILE_EXTENSIONS).map((extension) => extension.slice(1)) }],
    properties: ['openFile', 'multiSelections'],
    title: '导入音频文件',
  })

  if (result.canceled || result.filePaths.length === 0) {
    return []
  }

  return result.filePaths
    .filter((filePath) => AUDIO_FILE_EXTENSIONS.has(path.extname(filePath).toLowerCase()))
    .map((filePath) => ({
      fileUrl: pathToFileURL(filePath).toString(),
      name: path.basename(filePath),
      path: filePath,
      folderPath: path.basename(path.dirname(filePath)) || '导入文件',
    }))
})

ipcMain.handle('audio-library:read-audio-file', async (_event, filePath) => {
  const fileBuffer = await fs.readFile(filePath)
  return fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength)
})

ipcMain.handle('audio-library:locate-file', (_event, filePath) => {
  if (!filePath || !path.isAbsolute(filePath)) return false
  shell.showItemInFolder(filePath)
  return true
})

ipcMain.handle('app-window:minimize', (event) => {
  BrowserWindow.fromWebContents(event.sender)?.minimize()
})

ipcMain.handle('app-window:toggle-maximize', (event) => {
  const window = BrowserWindow.fromWebContents(event.sender)
  if (!window) return
  if (window.isMaximized()) {
    window.unmaximize()
  } else {
    window.maximize()
  }
})

ipcMain.handle('app-window:close', (event) => {
  BrowserWindow.fromWebContents(event.sender)?.close()
})

async function scanAudioFolder(rootPath) {
  const files = []

  async function walk(currentPath) {
    const entries = await fs.readdir(currentPath, { withFileTypes: true })

    for (const entry of entries) {
      const entryPath = path.join(currentPath, entry.name)

      if (entry.isDirectory()) {
        await walk(entryPath)
        continue
      }

      if (!entry.isFile() || !AUDIO_FILE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        continue
      }

      const relativeDirectory = path.relative(rootPath, path.dirname(entryPath)).replaceAll(path.sep, '/')
      const rootFolderName = path.basename(rootPath)
      files.push({
        fileUrl: pathToFileURL(entryPath).toString(),
        name: entry.name,
        path: entryPath,
        folderPath: [rootFolderName, relativeDirectory].filter(Boolean).join('/'),
      })
    }
  }

  await walk(rootPath)
  return files
}

app.whenReady().then(() => {
  createMainWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
