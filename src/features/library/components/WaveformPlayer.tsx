import { useEffect, useMemo, useRef, useState, type MouseEvent, type MutableRefObject } from 'react'
import { extractAlbumArtDataUrl } from '../../audio/albumArt'
import { extractEmbeddedMetadata } from '../../audio/audioMetadata'
import { formatDuration, timeFromWaveformClick } from '../../audio/audioMath'
import type { AssetMetadataPatch, AudioAsset, PlaybackState, WaveformChannelPeaks, WaveformPeaks } from '../types'

export type LoopMode = 'none' | 'track' | 'region' | 'list'

interface WaveformPlayerProps {
  asset: AudioAsset | null
  loopMode?: LoopMode
  playback: PlaybackState
  volumeDb?: number
  onPlaybackEnd?: (assetId: string) => void
  onPlaybackChange: (playback: PlaybackState) => void
  onAssetAnalysis?: (assetId: string, patch: AssetMetadataPatch) => void
  onVolumeDbChange?: (volumeDb: number) => void
}

interface SelectionRange {
  start: number
  end: number
}

interface DragState {
  startX: number
  endX: number
  active: boolean
}

export function WaveformPlayer({
  asset,
  loopMode = 'none',
  onAssetAnalysis,
  onPlaybackChange,
  onPlaybackEnd,
  onVolumeDbChange,
  playback,
  volumeDb,
}: WaveformPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const decodedAudioRef = useRef<AudioBuffer | null>(null)
  const gainNodeRef = useRef<GainNode | null>(null)
  const mediaSourceRef = useRef<MediaElementAudioSourceNode | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const onAssetAnalysisRef = useRef(onAssetAnalysis)
  const onPlaybackEndRef = useRef(onPlaybackEnd)
  const onPlaybackChangeRef = useRef(onPlaybackChange)
  const loopModeRef = useRef(loopMode)
  const playbackRef = useRef(playback)
  const previousAudioSourceRef = useRef<string | null>(null)
  const previousPlaybackCommandRef = useRef(playback)
  const dragRef = useRef<DragState | null>(null)
  const suppressClickRef = useRef(false)
  const lastReportedTimeRef = useRef<number | null>(null)
  const [audioSourceState, setAudioSourceState] = useState<{ assetId: string; source: string } | null>(null)
  const [selectionState, setSelectionState] = useState<{ assetId: string; selection: SelectionRange } | null>(null)
  const [playheadState, setPlayheadState] = useState<{ assetId: string | null; time: number }>({
    assetId: null,
    time: 0,
  })
  const [localVolumeDb, setLocalVolumeDb] = useState(0)
  const assetId = asset?.id
  const assetFileUrl = asset?.fileUrl
  const assetName = asset?.name
  const assetPath = asset?.path
  const assetDuration = asset?.durationSeconds ?? 0
  const audioSource = asset ? assetFileUrl ?? (audioSourceState?.assetId === asset.id ? audioSourceState.source : null) : null
  const selection = asset && selectionState?.assetId === asset.id ? selectionState.selection : null
  const activeTime =
    asset && playheadState.assetId === asset.id
      ? playheadState.time
      : asset && playback.assetId === asset.id
        ? playback.currentTime
        : 0
  const waveformChannels = useMemo(() => normalizeWaveformPeaks(asset?.waveformPeaks ?? []), [asset?.waveformPeaks])
  const activeVolumeDb = volumeDb ?? localVolumeDb

  const updateVolumeDb = (nextVolumeDb: number) => {
    if (onVolumeDbChange) {
      onVolumeDbChange(nextVolumeDb)
      return
    }

    setLocalVolumeDb(nextVolumeDb)
  }

  useEffect(() => {
    onAssetAnalysisRef.current = onAssetAnalysis
  }, [onAssetAnalysis])

  useEffect(() => {
    onPlaybackChangeRef.current = onPlaybackChange
  }, [onPlaybackChange])

  useEffect(() => {
    onPlaybackEndRef.current = onPlaybackEnd
  }, [onPlaybackEnd])

  useEffect(() => {
    loopModeRef.current = loopMode
  }, [loopMode])

  useEffect(() => {
    playbackRef.current = playback
  }, [playback])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const gain = gainFromDb(activeVolumeDb)
    const gainNode = ensureGainNode(audio, audioContextRef, mediaSourceRef, gainNodeRef)
    if (gainNode) {
      audio.volume = 1
      gainNode.gain.value = gain
      return
    }

    audio.volume = Math.min(1, gain)
  }, [activeVolumeDb, audioSource])

  useEffect(() => {
    const previousUrl = objectUrlRef.current
    objectUrlRef.current = null
    decodedAudioRef.current = null

    if (!assetId || !assetName || !assetPath) {
      if (previousUrl) URL.revokeObjectURL(previousUrl)
      return
    }

    let cancelled = false
    const api = window.audioLibrary

    async function loadAudioFile() {
      if (!api?.readAudioFile || !assetId || !assetName || !assetPath) return

      const audioBytes = await api.readAudioFile(assetPath)
      if (cancelled) return

      if (!assetFileUrl) {
        const mimeType = getMimeType(assetName)
        const objectUrl = URL.createObjectURL(new Blob([audioBytes], { type: mimeType }))
        objectUrlRef.current = objectUrl
        setAudioSourceState({ assetId, source: objectUrl })
      } else {
        setAudioSourceState(null)
      }

      const analysisResult = await analyzeAudio(audioBytes.slice(0))
      if (!cancelled && analysisResult) {
        decodedAudioRef.current = analysisResult.audioBuffer
        onAssetAnalysisRef.current?.(assetId, {
          ...analysisResult.patch,
          ...extractEmbeddedMetadata(audioBytes.slice(0)),
          albumArtUrl: extractAlbumArtDataUrl(audioBytes.slice(0)),
        })
      }
    }

    loadAudioFile().catch(() => {
      if (!cancelled) setAudioSourceState((currentState) => (currentState?.assetId === assetId ? null : currentState))
    })

    return () => {
      cancelled = true
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = null
      } else if (previousUrl) {
        URL.revokeObjectURL(previousUrl)
      }
    }
  }, [assetFileUrl, assetId, assetName, assetPath])

  useEffect(() => {
    const audio = audioRef.current
    const previousPlaybackCommand = previousPlaybackCommandRef.current
    const sourceChanged = previousAudioSourceRef.current !== audioSource
    previousAudioSourceRef.current = audioSource
    const playbackCommandChanged =
      previousPlaybackCommand.assetId !== playback.assetId ||
      Math.abs(previousPlaybackCommand.currentTime - playback.currentTime) > 0.001
    previousPlaybackCommandRef.current = {
      assetId: playback.assetId,
      currentTime: playback.currentTime,
      isPlaying: playback.isPlaying,
    }

    if (!assetId || !audio || !audioSource) return

    if (playback.assetId !== assetId) {
      if (!audio.paused) audio.pause()
      return
    }

    if (sourceChanged) {
      audio.load()
      lastReportedTimeRef.current = null
    }

    const selfReportedTime =
      lastReportedTimeRef.current !== null && Math.abs(playback.currentTime - lastReportedTimeRef.current) < 0.08
    const shouldSeek =
      (playbackCommandChanged || sourceChanged) &&
      Number.isFinite(playback.currentTime) &&
      !selfReportedTime &&
      Math.abs(audio.currentTime - playback.currentTime) > 0.08

    if (shouldSeek) {
      audio.currentTime = Math.min(audio.duration || assetDuration || playback.currentTime, playback.currentTime)
      setPlayheadState({ assetId, time: audio.currentTime })
    }

    if (playback.isPlaying) {
      audioContextRef.current?.resume().catch(() => undefined)
      const playResult = audio.play()
      if (playResult) playResult.catch(() => undefined)
    } else if (!audio.paused) {
      audio.pause()
    }
  }, [assetDuration, assetId, audioSource, playback.assetId, playback.currentTime, playback.isPlaying])

  useEffect(() => {
    const audio = audioRef.current
    if (!assetId || !audio) return

    let frame = 0
    let lastFrameUpdate = 0

    const updateLocalTime = () => {
      setPlayheadState({ assetId, time: audio.currentTime })
    }

    const reportPlaybackTime = (isPlaying: boolean) => {
      const currentPlayback = playbackRef.current
      if (currentPlayback.assetId !== assetId) return
      lastReportedTimeRef.current = audio.currentTime
      onPlaybackChangeRef.current({
        assetId,
        currentTime: audio.currentTime,
        isPlaying,
      })
    }

    const tick = (timestamp: number) => {
      if (audio.paused || audio.ended) return
      if (timestamp - lastFrameUpdate >= 33) {
        lastFrameUpdate = timestamp
        updateLocalTime()
      }
      frame = requestAnimationFrame(tick)
    }

    const startAnimation = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(tick)
    }
    const handleTimeUpdate = () => {
      const currentSelection = selectionState
      if (
        loopModeRef.current === 'region' &&
        currentSelection?.assetId === assetId &&
        audio.currentTime >= currentSelection.selection.end
      ) {
        audio.currentTime = currentSelection.selection.start
        updateLocalTime()
        reportPlaybackTime(true)
        return
      }

      updateLocalTime()
      reportPlaybackTime(!audio.paused && !audio.ended)
    }
    const handlePause = () => {
      updateLocalTime()
      reportPlaybackTime(false)
    }
    const handlePlay = () => {
      updateLocalTime()
      startAnimation()
    }
    const handleEnded = () => {
      const currentLoopMode = loopModeRef.current
      const currentSelection = selectionState
      if (currentLoopMode === 'region' && currentSelection?.assetId === assetId) {
        audio.currentTime = currentSelection.selection.start
        updateLocalTime()
        const playResult = audio.play()
        if (playResult) playResult.catch(() => undefined)
        reportPlaybackTime(true)
        return
      }

      if (currentLoopMode === 'track') {
        audio.currentTime = 0
        updateLocalTime()
        const playResult = audio.play()
        if (playResult) playResult.catch(() => undefined)
        reportPlaybackTime(true)
        return
      }

      updateLocalTime()
      reportPlaybackTime(false)
      cancelAnimationFrame(frame)
      onPlaybackEndRef.current?.(assetId)
    }

    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('play', handlePlay)
    audio.addEventListener('pause', handlePause)
    audio.addEventListener('ended', handleEnded)
    if (!audio.paused) startAnimation()

    return () => {
      cancelAnimationFrame(frame)
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('play', handlePlay)
      audio.removeEventListener('pause', handlePause)
      audio.removeEventListener('ended', handleEnded)
    }
  }, [assetId, selectionState])

  const startPlaybackAt = (target: HTMLDivElement, clientX: number) => {
    if (!asset) return

    const bounds = target.getBoundingClientRect()
    const currentTime = timeFromWaveformClick(clientX - bounds.left, bounds.width, asset.durationSeconds)

    setPlayheadState({ assetId: asset.id, time: currentTime })
    lastReportedTimeRef.current = null
    onPlaybackChange({
      assetId: asset.id,
      currentTime,
      isPlaying: true,
    })
  }

  const setAssetSelection = (selectionRange: SelectionRange) => {
    if (!asset) return
    setSelectionState((currentSelection) => {
      if (
        currentSelection?.assetId === asset.id &&
        currentSelection.selection.start === selectionRange.start &&
        currentSelection.selection.end === selectionRange.end
      ) {
        return currentSelection
      }
      return { assetId: asset.id, selection: selectionRange }
    })
  }

  const handleWaveformClick = (event: MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    startPlaybackAt(event.currentTarget, event.clientX)
  }

  const handleMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (!asset || event.button !== 0) return
    dragRef.current = { startX: event.clientX, endX: event.clientX, active: true }
  }

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag?.active || !asset) return

    drag.endX = event.clientX
    const selectionRange = selectionFromDrag(event.currentTarget, drag, asset.durationSeconds)
    if (selectionRange) setAssetSelection(selectionRange)
  }

  const handleMouseUp = (event: MouseEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag?.active || !asset) return

    drag.endX = event.clientX
    drag.active = false
    const moved = Math.abs(drag.endX - drag.startX)
    if (moved >= 4) {
      const selectionRange = selectionFromDrag(event.currentTarget, drag, asset.durationSeconds)
      if (selectionRange) setAssetSelection(selectionRange)
      suppressClickRef.current = true
    }
  }

  const handleContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault()
    setSelectionState(null)
    suppressClickRef.current = true
  }

  const selectionStyle = asset && selection ? getSelectionStyle(selection, asset.durationSeconds) : null

  return (
    <section className="waveform-panel" aria-label="波形区域">
      <div className="waveform-meta">
        <strong>{asset?.name ?? '未选择文件'}</strong>
        <label className="waveform-volume-control">
          <span>{formatDb(activeVolumeDb)}</span>
          <input
            aria-label="播放音量"
            max="6"
            min="-20"
            onDoubleClick={() => updateVolumeDb(0)}
            onChange={(event) => updateVolumeDb(Number(event.target.value))}
            step="0.1"
            type="range"
            value={activeVolumeDb}
          />
        </label>
        <span>
          {formatDuration(activeTime)} / {formatDuration(asset?.durationSeconds ?? 0)}
        </span>
      </div>

      <div
        aria-label="点击波形从此处播放"
        className="waveform"
        onClick={handleWaveformClick}
        onContextMenu={handleContextMenu}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        role="button"
        tabIndex={0}
      >
        <svg aria-hidden="true" className="waveform-svg" preserveAspectRatio="none" viewBox="0 0 960 120">
          {waveformChannels.map((channel, index) => (
            <g className="waveform-channel" key={index}>
              <line className="waveform-channel-zero" x1="0" x2="960" y1={getChannelCenter(index, waveformChannels.length)} y2={getChannelCenter(index, waveformChannels.length)} />
              <path className="waveform-channel-area" d={createWaveformChannelPath(channel, index, waveformChannels.length)} />
            </g>
          ))}
        </svg>
        {selectionStyle ? (
          <span
            aria-label="波形选区"
            className="waveform-selection"
            style={selectionStyle}
          />
        ) : null}
        {asset ? (
          <span
            aria-label="播放位置"
            className="playhead"
            style={{
              left:
                asset.durationSeconds > 0
                  ? `${Math.min(100, Math.max(0, (activeTime / asset.durationSeconds) * 100))}%`
                  : '0%',
            }}
          />
        ) : null}
      </div>

      <audio ref={audioRef} src={audioSource ?? undefined} preload="metadata" />

      <div className="transport-row">
        <span>{asset ? `${asset.sampleRate / 1000} kHz / ${asset.channels} ch` : '等待素材'}</span>
        {selection ? (
          <span>
            {formatDuration(selection.start)} - {formatDuration(selection.end)}
          </span>
        ) : null}
      </div>
    </section>
  )
}

function normalizeWaveformPeaks(peaks: WaveformPeaks): WaveformChannelPeaks[] {
  if (peaks.length === 0) return []
  const firstPeak = peaks[0]
  if (typeof firstPeak === 'number') {
    return [{ positive: peaks as number[], negative: peaks as number[] }]
  }
  return (peaks as WaveformChannelPeaks[]).map((channel) => ({
    positive: channel.positive,
    negative: channel.negative.length > 0 ? channel.negative : channel.positive,
  }))
}

function getChannelCenter(channelIndex: number, channelCount: number): number {
  const laneHeight = 120 / Math.max(1, channelCount)
  return laneHeight * channelIndex + laneHeight / 2
}

function createWaveformChannelPath(channel: WaveformChannelPeaks, channelIndex: number, channelCount: number): string {
  const pointCount = Math.max(channel.positive.length, channel.negative.length)
  if (pointCount === 0) return ''

  const width = 960
  const laneHeight = 120 / Math.max(1, channelCount)
  const center = getChannelCenter(channelIndex, channelCount)
  const amplitude = Math.max(8, laneHeight * 0.42)
  const step = width / Math.max(1, pointCount - 1)
  const upperPoints = Array.from({ length: pointCount }, (_, index) => {
    const peak = clampPeak(channel.positive[index] ?? 0)
    const x = round(index * step)
    const y = round(center - Math.max(0.01, peak) * amplitude)
    return `${x} ${y}`
  })
  const lowerPoints = Array.from({ length: pointCount }, (_, index) => {
    const peak = clampPeak(channel.negative[index] ?? channel.positive[index] ?? 0)
    const x = round(index * step)
    const y = round(center + Math.max(0.01, peak) * amplitude)
    return `${x} ${y}`
  }).reverse()

  return `M ${upperPoints.join(' L ')} L ${lowerPoints.join(' L ')} Z`
}

function selectionFromDrag(target: HTMLDivElement, drag: DragState, durationSeconds: number): SelectionRange | null {
  const bounds = target.getBoundingClientRect()
  const start = timeFromWaveformClick(drag.startX - bounds.left, bounds.width, durationSeconds)
  const end = timeFromWaveformClick(drag.endX - bounds.left, bounds.width, durationSeconds)
  if (start === end) return null
  return {
    start: Math.min(start, end),
    end: Math.max(start, end),
  }
}

function getSelectionStyle(selection: SelectionRange, durationSeconds: number) {
  if (durationSeconds <= 0) return undefined
  const left = (selection.start / durationSeconds) * 100
  const width = ((selection.end - selection.start) / durationSeconds) * 100
  return { left: `${left}%`, width: `${width}%` }
}

async function analyzeAudio(audioBytes: ArrayBuffer): Promise<{ patch: AssetMetadataPatch; audioBuffer: AudioBuffer } | null> {
  type AudioContextConstructor = new () => AudioContext
  const audioWindow = window as Window & {
    AudioContext?: AudioContextConstructor
    webkitAudioContext?: AudioContextConstructor
  }
  const audioContextConstructor = audioWindow.AudioContext ?? audioWindow.webkitAudioContext
  if (!audioContextConstructor) return null

  const audioContext = new audioContextConstructor()
  try {
    const decodedAudio = await audioContext.decodeAudioData(audioBytes)
    return {
      audioBuffer: decodedAudio,
      patch: {
        durationSeconds: decodedAudio.duration,
        sampleRate: decodedAudio.sampleRate,
        channels: decodedAudio.numberOfChannels,
        waveformPeaks: extractPeaks(decodedAudio),
      },
    }
  } finally {
    await audioContext.close()
  }
}

function extractPeaks(audioBuffer: AudioBuffer, bucketCount = 720): WaveformChannelPeaks[] {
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

function getMimeType(fileName: string): string {
  const extension = fileName.split('.').pop()?.toLowerCase()
  if (extension === 'mp3') return 'audio/mpeg'
  if (extension === 'flac') return 'audio/flac'
  if (extension === 'ogg') return 'audio/ogg'
  if (extension === 'm4a') return 'audio/mp4'
  if (extension === 'aif' || extension === 'aiff') return 'audio/aiff'
  return 'audio/wav'
}

function ensureGainNode(
  audio: HTMLAudioElement,
  audioContextRef: MutableRefObject<AudioContext | null>,
  mediaSourceRef: MutableRefObject<MediaElementAudioSourceNode | null>,
  gainNodeRef: MutableRefObject<GainNode | null>,
): GainNode | null {
  type AudioContextConstructor = new () => AudioContext
  const audioWindow = window as Window & {
    AudioContext?: AudioContextConstructor
    webkitAudioContext?: AudioContextConstructor
  }
  const audioContextConstructor = audioWindow.AudioContext ?? audioWindow.webkitAudioContext
  if (!audioContextConstructor) return null

  if (!audioContextRef.current) {
    audioContextRef.current = new audioContextConstructor()
  }

  if (typeof audioContextRef.current.createMediaElementSource !== 'function') return null

  if (!mediaSourceRef.current) {
    mediaSourceRef.current = audioContextRef.current.createMediaElementSource(audio)
  }

  if (!gainNodeRef.current) {
    gainNodeRef.current = audioContextRef.current.createGain()
    mediaSourceRef.current.connect(gainNodeRef.current)
    gainNodeRef.current.connect(audioContextRef.current.destination)
  }

  return gainNodeRef.current
}

function gainFromDb(db: number): number {
  return 10 ** (db / 20)
}

function formatDb(db: number): string {
  if (Math.abs(db) < 0.05) return '0 dB'
  return `${db > 0 ? '+' : ''}${db.toFixed(1).replace(/\.0$/, '')} dB`
}

function clampPeak(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, Math.abs(value)))
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
