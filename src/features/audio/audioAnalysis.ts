import { extractAlbumArtDataUrl } from './albumArt'
import { extractEmbeddedMetadata } from './audioMetadata'
import type { AssetMetadataPatch, WaveformChannelPeaks } from '../library/types'

export async function analyzeAudioBytes(audioBytes: ArrayBuffer): Promise<AssetMetadataPatch | null> {
  type AudioContextConstructor = new () => AudioContext
  const audioWindow = window as Window & {
    AudioContext?: AudioContextConstructor
    webkitAudioContext?: AudioContextConstructor
  }
  const audioContextConstructor = audioWindow.AudioContext ?? audioWindow.webkitAudioContext
  const embeddedMetadata = analyzeAudioMetadataBytes(audioBytes)
  if (!audioContextConstructor) return embeddedMetadata

  const audioContext = new audioContextConstructor()
  try {
    const decodedAudio = await audioContext.decodeAudioData(audioBytes.slice(0))
    return {
      ...embeddedMetadata,
      durationSeconds: decodedAudio.duration,
      sampleRate: decodedAudio.sampleRate,
      channels: decodedAudio.numberOfChannels,
      waveformPeaks: extractPeaks(decodedAudio),
    }
  } catch {
    return embeddedMetadata
  } finally {
    await audioContext.close()
  }
}

export function analyzeAudioMetadataBytes(audioBytes: ArrayBuffer): AssetMetadataPatch {
  try {
    return {
      ...extractEmbeddedMetadata(audioBytes),
      albumArtUrl: extractAlbumArtDataUrl(audioBytes),
    }
  } catch {
    return {}
  }
}

export function extractPeaks(audioBuffer: AudioBuffer, bucketCount = 720): WaveformChannelPeaks[] {
  const samplesPerBucket = Math.max(1, Math.floor(audioBuffer.length / bucketCount))
  const channels: WaveformChannelPeaks[] = []

  for (let channel = 0; channel < audioBuffer.numberOfChannels; channel += 1) {
    const samples = audioBuffer.getChannelData(channel)
    const positive: number[] = []
    const negative: number[] = []

    for (let bucketStart = 0; bucketStart < audioBuffer.length; bucketStart += samplesPerBucket) {
      const bucketEnd = Math.min(audioBuffer.length, bucketStart + samplesPerBucket)
      let positivePeak = 0
      let negativePeak = 0

      for (let index = bucketStart; index < bucketEnd; index += 1) {
        const sample = samples[index] ?? 0
        positivePeak = Math.max(positivePeak, sample)
        negativePeak = Math.max(negativePeak, Math.abs(Math.min(0, sample)))
      }

      positive.push(clampPeak(positivePeak))
      negative.push(clampPeak(negativePeak))
    }

    channels.push({ positive, negative })
  }

  return channels
}

function clampPeak(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, Math.abs(value)))
}
