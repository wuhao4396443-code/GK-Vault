export function extractAlbumArtDataUrl(audioBytes: ArrayBuffer): string | undefined {
  const bytes = new Uint8Array(audioBytes)
  return extractId3Apic(bytes) ?? extractRiffOrAiffId3(bytes) ?? extractFlacPicture(bytes) ?? extractMp4Cover(bytes)
}

function extractId3Apic(bytes: Uint8Array): string | undefined {
  if (bytes.length < 10 || text(bytes, 0, 3) !== 'ID3') return undefined

  const version = bytes[3]
  const tagSize = readSyncSafe(bytes, 6)
  let offset = 10
  const tagEnd = Math.min(bytes.length, offset + tagSize)

  while (offset + 10 <= tagEnd) {
    const frameId = text(bytes, offset, offset + 4)
    if (!/^[A-Z0-9]{4}$/.test(frameId)) break

    const frameSize = version === 4 ? readSyncSafe(bytes, offset + 4) : readUint32(bytes, offset + 4)
    const frameStart = offset + 10
    const frameEnd = Math.min(tagEnd, frameStart + frameSize)
    if (frameSize <= 0 || frameEnd > bytes.length) break

    if (frameId === 'APIC') {
      return parseApicFrame(bytes.subarray(frameStart, frameEnd))
    }

    offset = frameEnd
  }

  return undefined
}

function parseApicFrame(frame: Uint8Array): string | undefined {
  if (frame.length < 5) return undefined

  const encoding = frame[0]
  const mimeEnd = indexOfByte(frame, 0, 1)
  if (mimeEnd < 0 || mimeEnd + 2 >= frame.length) return undefined

  const mimeType = text(frame, 1, mimeEnd) || 'image/jpeg'
  const descriptionStart = mimeEnd + 2
  const imageStart =
    encoding === 1 || encoding === 2
      ? indexAfterTerminator(frame, descriptionStart, 2)
      : indexAfterTerminator(frame, descriptionStart, 1)

  if (imageStart <= 0 || imageStart >= frame.length) return undefined
  return toDataUrl(mimeType, frame.subarray(imageStart))
}

function extractFlacPicture(bytes: Uint8Array): string | undefined {
  if (bytes.length < 4 || text(bytes, 0, 4) !== 'fLaC') return undefined

  let offset = 4
  while (offset + 4 <= bytes.length) {
    const header = bytes[offset]
    const blockType = header & 0x7f
    const blockSize = (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]
    const blockStart = offset + 4
    const blockEnd = blockStart + blockSize
    if (blockEnd > bytes.length) break

    if (blockType === 6) {
      return parseFlacPictureBlock(bytes.subarray(blockStart, blockEnd))
    }

    if ((header & 0x80) !== 0) break
    offset = blockEnd
  }

  return undefined
}

function extractRiffOrAiffId3(bytes: Uint8Array): string | undefined {
  const containerType = text(bytes, 0, 4)
  if (bytes.length < 12 || (containerType !== 'RIFF' && containerType !== 'FORM')) return undefined

  let offset = 12
  while (offset + 8 <= bytes.length) {
    const chunkId = text(bytes, offset, offset + 4)
    const chunkSize = containerType === 'RIFF' ? readUint32le(bytes, offset + 4) : readUint32(bytes, offset + 4)
    const chunkStart = offset + 8
    const chunkEnd = chunkStart + chunkSize
    if (chunkSize < 0 || chunkEnd > bytes.length) break

    if (chunkId.toLowerCase().trim() === 'id3') {
      const image = extractId3Apic(bytes.subarray(chunkStart, chunkEnd))
      if (image) return image
    }

    offset = chunkEnd + (chunkSize % 2)
  }

  return undefined
}

function readUint32le(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] ?? 0) |
    ((bytes[offset + 1] ?? 0) << 8) |
    ((bytes[offset + 2] ?? 0) << 16) |
    ((bytes[offset + 3] ?? 0) << 24)
  )
}

function parseFlacPictureBlock(block: Uint8Array): string | undefined {
  if (block.length < 32) return undefined
  let offset = 4
  if (offset + 4 > block.length) return undefined
  const mimeLength = readUint32(block, offset)
  offset += 4
  if (mimeLength <= 0 || offset + mimeLength > block.length) return undefined
  const mimeType = text(block, offset, offset + mimeLength)
  offset += mimeLength
  if (offset + 4 > block.length) return undefined
  const descriptionLength = readUint32(block, offset)
  if (descriptionLength < 0 || offset + 4 + descriptionLength + 16 > block.length) return undefined
  offset += 4 + descriptionLength + 16
  if (offset + 4 > block.length) return undefined
  const imageLength = readUint32(block, offset)
  offset += 4
  if (!mimeType || imageLength <= 0 || offset + imageLength > block.length) return undefined
  return toDataUrl(mimeType, block.subarray(offset, offset + imageLength))
}

function extractMp4Cover(bytes: Uint8Array): string | undefined {
  return walkMp4Atoms(bytes, 0, bytes.length)
}

function walkMp4Atoms(bytes: Uint8Array, start: number, end: number): string | undefined {
  let offset = start

  while (offset + 8 <= end) {
    const size = readUint32(bytes, offset)
    const atomType = text(bytes, offset + 4, offset + 8)
    const atomEnd = size === 0 ? end : offset + size
    if (size < 8 || atomEnd > end) break

    if (atomType === 'covr') {
      const cover = parseMp4CoverAtom(bytes.subarray(offset + 8, atomEnd))
      if (cover) return cover
    }

    const childStart = atomType === 'meta' ? offset + 12 : offset + 8
    const child = walkMp4Atoms(bytes, childStart, atomEnd)
    if (child) return child

    offset = atomEnd
  }

  return undefined
}

function parseMp4CoverAtom(bytes: Uint8Array): string | undefined {
  let offset = 0
  while (offset + 16 <= bytes.length) {
    const size = readUint32(bytes, offset)
    const atomType = text(bytes, offset + 4, offset + 8)
    const atomEnd = offset + size
    if (size < 16 || atomEnd > bytes.length) break

    if (atomType === 'data') {
      const dataType = readUint32(bytes, offset + 8)
      const mimeType = dataType === 14 ? 'image/png' : 'image/jpeg'
      return toDataUrl(mimeType, bytes.subarray(offset + 16, atomEnd))
    }

    offset = atomEnd
  }

  return undefined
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

function indexOfByte(bytes: Uint8Array, value: number, start: number): number {
  for (let index = start; index < bytes.length; index += 1) {
    if (bytes[index] === value) return index
  }
  return -1
}

function indexAfterTerminator(bytes: Uint8Array, start: number, terminatorLength: 1 | 2): number {
  for (let index = start; index < bytes.length - terminatorLength + 1; index += terminatorLength) {
    if (terminatorLength === 1 && bytes[index] === 0) return index + 1
    if (terminatorLength === 2 && bytes[index] === 0 && bytes[index + 1] === 0) return index + 2
  }
  return -1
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

function toDataUrl(mimeType: string, bytes: Uint8Array): string {
  return `data:${mimeType};base64,${toBase64(bytes)}`
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
  }

  if (typeof btoa === 'function') return btoa(binary)

  const maybeBuffer = (globalThis as { Buffer?: { from(value: string, encoding: string): { toString(encoding: string): string } } }).Buffer
  return maybeBuffer?.from(binary, 'binary').toString('base64') ?? ''
}
