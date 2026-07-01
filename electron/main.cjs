const { app, BrowserWindow, dialog, ipcMain, screen, session, shell } = require('electron')
const { Buffer } = require('node:buffer')
const fsSync = require('node:fs')
const fs = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const AUDIO_FILE_EXTENSIONS = new Set(['.wav', '.aif', '.aiff', '.mp3', '.flac', '.ogg', '.m4a'])

function isReadableAudioPath(filePath) {
  return (
    typeof filePath === 'string' &&
    path.isAbsolute(filePath) &&
    AUDIO_FILE_EXTENSIONS.has(path.extname(filePath).toLowerCase())
  )
}

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

function applyContentSecurityPolicy() {
  // Skip in dev: the Vite dev server relies on inline scripts and websocket HMR
  // that a strict policy would block. Production loads only bundled same-origin assets.
  if (process.env.VITE_DEV_SERVER_URL) return

  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: file:",
    "media-src 'self' data: blob: file:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ')

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [policy],
      },
    })
  })
}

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

ipcMain.handle('audio-library:scan-folders', async (_event, rootPaths) => {
  if (!Array.isArray(rootPaths)) return []

  const files = []
  for (const rootPath of rootPaths) {
    if (!rootPath || !path.isAbsolute(rootPath)) continue
    try {
      files.push(...(await scanAudioFolder(rootPath)))
    } catch {
      // Ignore unavailable roots and keep the rest of the library scan moving.
    }
  }
  return files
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
  if (!isReadableAudioPath(filePath)) {
    throw new Error('Refused to read non-audio file path')
  }
  const fileBuffer = await fs.readFile(filePath)
  return fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength)
})

ipcMain.handle('audio-library:read-audio-file-slice', async (_event, filePath, start = 0, length = 8 * 1024 * 1024) => {
  if (!isReadableAudioPath(filePath)) {
    throw new Error('Refused to read non-audio file path')
  }
  const fileHandle = await fs.open(filePath, 'r')
  try {
    const stats = await fileHandle.stat()
    const safeStart = Math.max(0, Math.min(Number(start) || 0, stats.size))
    const safeLength = Math.max(0, Math.min(Number(length) || 0, stats.size - safeStart))
    const buffer = Buffer.alloc(safeLength)
    const result = await fileHandle.read(buffer, 0, safeLength, safeStart)
    const readBuffer = buffer.subarray(0, result.bytesRead)
    return readBuffer.buffer.slice(readBuffer.byteOffset, readBuffer.byteOffset + readBuffer.byteLength)
  } finally {
    await fileHandle.close()
  }
})

ipcMain.handle('audio-library:locate-file', (_event, filePath) => {
  if (!filePath || !path.isAbsolute(filePath)) return false
  shell.showItemInFolder(filePath)
  return true
})

ipcMain.handle('app-state:load', async () => {
  try {
    const statePath = getStateFilePath()
    const stateText = await fs.readFile(statePath, 'utf8')
    return JSON.parse(stateText)
  } catch {
    return null
  }
})

ipcMain.handle('app-state:save', async (_event, state) => {
  const statePath = getStateFilePath()
  const temporaryPath = `${statePath}.tmp`
  await fs.mkdir(path.dirname(statePath), { recursive: true })
  await fs.writeFile(temporaryPath, JSON.stringify(state, null, 2), 'utf8')
  await fs.rename(temporaryPath, statePath)
  return true
})

ipcMain.on('app-state:save-sync', (event, state) => {
  try {
    const statePath = getStateFilePath()
    const temporaryPath = `${statePath}.tmp`
    fsSync.mkdirSync(path.dirname(statePath), { recursive: true })
    fsSync.writeFileSync(temporaryPath, JSON.stringify(state, null, 2), 'utf8')
    fsSync.renameSync(temporaryPath, statePath)
    event.returnValue = true
  } catch {
    event.returnValue = false
  }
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
    let entries
    try {
      entries = await fs.readdir(currentPath, { withFileTypes: true })
    } catch {
      return
    }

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
        importRootPath: rootPath,
      })
    }
  }

  await walk(rootPath)
  return files
}

function getStateFilePath() {
  return path.join(app.getPath('userData'), 'gk-vault-state.json')
}

app.whenReady().then(() => {
  applyContentSecurityPolicy()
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
