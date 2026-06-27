export interface AudioSelectionRange {
  start: number
  end: number
}

export function encodeSelectionAsWav(audioBuffer: AudioBuffer, selection: AudioSelectionRange): Uint8Array {
  const sampleRate = audioBuffer.sampleRate
  const channelCount = audioBuffer.numberOfChannels
  const startSample = clampSample(Math.floor(selection.start * sampleRate), audioBuffer.length)
  const endSample = clampSample(Math.ceil(selection.end * sampleRate), audioBuffer.length)
  const frameCount = Math.max(1, endSample - startSample)
  const bytesPerSample = 2
  const blockAlign = channelCount * bytesPerSample
  const dataSize = frameCount * blockAlign
  const wav = new Uint8Array(44 + dataSize)
  const view = new DataView(wav.buffer)

  writeText(wav, 0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeText(wav, 8, 'WAVE')
  writeText(wav, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channelCount, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeText(wav, 36, 'data')
  view.setUint32(40, dataSize, true)

  const channels = Array.from({ length: channelCount }, (_, channel) => audioBuffer.getChannelData(channel))
  let writeOffset = 44
  for (let frame = startSample; frame < endSample; frame += 1) {
    for (const samples of channels) {
      view.setInt16(writeOffset, floatToPcm16(samples[frame] ?? 0), true)
      writeOffset += bytesPerSample
    }
  }

  return wav
}

function clampSample(sample: number, length: number): number {
  if (!Number.isFinite(sample)) return 0
  return Math.max(0, Math.min(length, sample))
}

function floatToPcm16(value: number): number {
  const clamped = Math.max(-1, Math.min(1, value))
  return clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff
}

function writeText(bytes: Uint8Array, offset: number, value: string): void {
  for (let index = 0; index < value.length; index += 1) {
    bytes[offset + index] = value.charCodeAt(index)
  }
}
