export function readUint32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) << 24) |
    ((bytes[offset + 1] ?? 0) << 16) |
    ((bytes[offset + 2] ?? 0) << 8) |
    (bytes[offset + 3] ?? 0)
  ) >>> 0
}

export function readSyncSafe(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) << 21) | ((bytes[offset + 1] ?? 0) << 14) | ((bytes[offset + 2] ?? 0) << 7) | (bytes[offset + 3] ?? 0)
}

export function text(bytes: Uint8Array, start: number, end: number): string {
  const safeStart = Math.max(0, Math.min(start, bytes.length))
  const safeEnd = Math.max(safeStart, Math.min(end, bytes.length))
  let value = ''
  const chunkSize = 0x8000
  for (let offset = safeStart; offset < safeEnd; offset += chunkSize) {
    value += String.fromCharCode(...bytes.subarray(offset, Math.min(safeEnd, offset + chunkSize)))
  }
  return value
}
