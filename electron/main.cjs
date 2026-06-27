const { app, BrowserWindow, dialog, ipcMain, nativeImage } = require('electron')
const { Buffer } = require('node:buffer')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')

const AUDIO_FILE_EXTENSIONS = new Set(['.wav', '.aif', '.aiff', '.mp3', '.flac', '.ogg', '.m4a'])
const DRAG_ICON_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAIElEQVR4AWP4//8/AyUYTFhYGJgYGBgYqKAgGgYGAB5xAhHNsxMRAAAAAElFTkSuQmCC'

function createMainWindow() {
  const mainWindow = new BrowserWindow({
    width: 1000,
    height: 600,
    minWidth: 1000,
    minHeight: 600,
    frame: false,
    useContentSize: true,
    title: 'GK Vault',
    backgroundColor: '#f5f7fb',
    autoHideMenuBar: true,
    webPreferences: {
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

ipcMain.handle('audio-library:read-audio-file', async (_event, filePath) => {
  const fileBuffer = await fs.readFile(filePath)
  return fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength)
})

ipcMain.handle('audio-library:create-audio-clip', async (_event, clip) => {
  const clipsDirectory = path.join(os.tmpdir(), 'gk-vault-clips')
  await fs.mkdir(clipsDirectory, { recursive: true })

  const safeFileName = sanitizeFileName(clip.fileName || 'selection.wav')
  const filePath = path.join(clipsDirectory, `${Date.now()}-${safeFileName}`)
  await fs.writeFile(filePath, Buffer.from(clip.bytes))
  return filePath
})

ipcMain.on('audio-library:start-drag-file', (event, filePath) => {
  if (!filePath) return
  event.sender.startDrag({
    file: filePath,
    icon: nativeImage.createFromDataURL(DRAG_ICON_DATA_URL),
  })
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
        name: entry.name,
        path: entryPath,
        folderPath: [rootFolderName, relativeDirectory].filter(Boolean).join('/'),
      })
    }
  }

  await walk(rootPath)
  return files
}

function sanitizeFileName(fileName) {
  const safeName = Array.from(fileName)
    .map((character) => {
      const code = character.charCodeAt(0)
      return code < 32 || /[<>:"/\\|?*]/.test(character) ? '_' : character
    })
    .join('')
    .trim()
  return safeName.toLowerCase().endsWith('.wav') ? safeName : `${safeName || 'selection'}.wav`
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
