export interface EmbeddedAudioMetadata {
  composer?: string
}

interface AudioFileInfo {
  name: string
  path: string
  folderPath: string
}

const COMPOSER_FRAME_IDS = new Set(['TCOM', 'TPE1', 'TPE2', 'TOPE'])

export function extractEmbeddedMetadata(audioBytes: ArrayBuffer): EmbeddedAudioMetadata {
  const bytes = new Uint8Array(audioBytes)
  return extractId3TextMetadata(bytes) ?? {}
}

export function inferComposerFromFileInfo(file: AudioFileInfo): string {
  const fileStem = file.name.replace(/\.[^/.]+$/, '')
  const dashCandidate = fileStem.split(/\s+-\s+/)[0]?.trim()
  if (dashCandidate && looksLikePersonName(dashCandidate)) return dashCandidate

  const folderParts = file.folderPath.split(/[\\/]+/).filter(Boolean).reverse()
  const folderCandidate = folderParts.find(looksLikePersonName)
  if (folderCandidate) return folderCandidate

  const pathParts = file.path.split(/[\\/]+/).filter(Boolean).slice(0, -1).reverse()
  return pathParts.find(looksLikePersonName) ?? ''
}

function extractId3TextMetadata(bytes: Uint8Array): EmbeddedAudioMetadata | undefined {
  if (bytes.length < 10 || text(bytes, 0, 3) !== 'ID3') return undefined

  const version = bytes[3]
  const tagSize = readSyncSafe(bytes, 6)
  let offset = 10
  const tagEnd = Math.min(bytes.length, offset + tagSize)
  const metadata: EmbeddedAudioMetadata = {}

  while (offset + 10 <= tagEnd) {
    const frameId = text(bytes, offset, offset + 4)
    if (!/^[A-Z0-9]{4}$/.test(frameId)) break

    const frameSize = version === 4 ? readSyncSafe(bytes, offset + 4) : readUint32(bytes, offset + 4)
    const frameStart = offset + 10
    const frameEnd = Math.min(tagEnd, frameStart + frameSize)
    if (frameSize <= 0 || frameEnd > bytes.length) break

    if (COMPOSER_FRAME_IDS.has(frameId)) {
      const value = parseTextFrame(bytes.subarray(frameStart, frameEnd))
      if (value) metadata.composer = value
    }

    offset = frameEnd
  }

  return metadata
}

function parseTextFrame(frame: Uint8Array): string {
  if (frame.length < 2) return ''
  const encoding = frame[0]
  const content = frame.subarray(1)

  if (encoding === 1 || encoding === 2) {
    const decoder = new TextDecoder('utf-16')
    return sanitizeText(decoder.decode(content))
  }

  const decoder = new TextDecoder(encoding === 3 ? 'utf-8' : 'latin1')
  return sanitizeText(decoder.decode(content))
}

function sanitizeText(value: string): string {
  return Array.from(value)
    .map((character) => (character.charCodeAt(0) === 0 ? ' ' : character))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

function looksLikePersonName(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed.length < 3 || trimmed.length > 48) return false
  if (/[_\d]/.test(trimmed)) return false
  if (!/^[\p{L} .'-]+$/u.test(trimmed)) return false
  const words = trimmed.split(/\s+/).filter(Boolean)
  return words.length >= 2 && words.length <= 4
}

function readUint32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) << 24) |
    ((bytes[offset + 1] ?? 0) << 16) |
    ((bytes[offset + 2] ?? 0) << 8) |
    (bytes[offset + 3] ?? 0)
  ) >>> 0
}

function readSyncSafe(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) << 21) | ((bytes[offset + 1] ?? 0) << 14) | ((bytes[offset + 2] ?? 0) << 7) | (bytes[offset + 3] ?? 0)
}

function text(bytes: Uint8Array, start: number, end: number): string {
  const safeStart = Math.max(0, Math.min(start, bytes.length))
  const safeEnd = Math.max(safeStart, Math.min(end, bytes.length))
  let value = ''
  const chunkSize = 0x8000
  for (let offset = safeStart; offset < safeEnd; offset += chunkSize) {
    value += String.fromCharCode(...bytes.subarray(offset, Math.min(safeEnd, offset + chunkSize)))
  }
  return value
}
