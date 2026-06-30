import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AudioAsset, PlaybackState } from '../types'
import { WaveformPlayer } from './WaveformPlayer'

const asset: AudioAsset = {
  id: 'pulse',
  name: 'Pulse Bed.wav',
  path: 'D:/Library/Beds/Pulse Bed.wav',
  folderPath: 'Beds',
  durationSeconds: 120,
  bpm: 120,
  keyTonic: 'A',
  keyMode: 'minor',
  composer: 'Lin',
  tags: ['pulse'],
  sceneCategories: [],
  styleCategories: [],
  rating: 0,
  sampleRate: 48000,
  channels: 2,
  waveformPeaks: [0.2, 0.7, 0.4, 0.9],
}

function mockWaveformBounds(element: HTMLElement) {
  element.getBoundingClientRect = () =>
    ({
      x: 0,
      y: 0,
      width: 400,
      height: 100,
      top: 0,
      right: 400,
      bottom: 100,
      left: 0,
      toJSON: () => undefined,
    }) as DOMRect
}

describe('WaveformPlayer', () => {
  afterEach(() => {
    cleanup()
    delete (window as unknown as { audioLibrary?: unknown }).audioLibrary
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('renders real stereo waveform channels instead of one summed waveform', () => {
    const stereoAsset = {
      ...asset,
      waveformPeaks: [
        {
          positive: [0.2, 0.7, 0.4],
          negative: [0.1, 0.5, 0.3],
        },
        {
          positive: [0.6, 0.2, 0.8],
          negative: [0.4, 0.3, 0.7],
        },
      ],
    } as unknown as AudioAsset

    const { container } = render(
      <WaveformPlayer asset={stereoAsset} playback={{ assetId: null, currentTime: 0, isPlaying: false }} onPlaybackChange={() => undefined} />,
    )

    expect(container.querySelectorAll('.waveform-channel-area')).toHaveLength(2)
  })

  it('keeps the waveform area free of preview heading and playback status text', () => {
    render(<WaveformPlayer asset={asset} playback={{ assetId: 'pulse', currentTime: 0, isPlaying: true }} onPlaybackChange={() => undefined} />)

    expect(screen.queryByRole('heading', { name: '波形预览' })).toBeNull()
    expect(screen.queryByText('播放中')).toBeNull()
    expect(screen.queryByText('停止')).toBeNull()
  })

  it('starts playback from the clicked waveform position', () => {
    let playback: PlaybackState = {
      assetId: null,
      currentTime: 0,
      isPlaying: false,
    }

    render(
      <WaveformPlayer
        asset={asset}
        playback={playback}
        onPlaybackChange={(nextPlayback) => {
          playback = nextPlayback
        }}
      />,
    )

    const waveform = screen.getByLabelText('点击波形从此处播放')
    mockWaveformBounds(waveform)

    fireEvent.click(waveform, { clientX: 200 })

    expect(playback).toMatchObject({
      assetId: 'pulse',
      currentTime: 60,
      isPlaying: true,
    })
  })

  it('shows a selectable waveform range while dragging', () => {
    render(<WaveformPlayer asset={asset} playback={{ assetId: null, currentTime: 0, isPlaying: false }} onPlaybackChange={() => undefined} />)

    const waveform = screen.getByLabelText('点击波形从此处播放')
    mockWaveformBounds(waveform)

    fireEvent.mouseDown(waveform, { clientX: 100 })
    fireEvent.mouseMove(waveform, { clientX: 300 })
    fireEvent.mouseUp(waveform, { clientX: 300 })

    expect(screen.getByLabelText('波形选区')).toBeTruthy()
  })

  it('clears the waveform selection with a right click', () => {
    render(<WaveformPlayer asset={asset} playback={{ assetId: null, currentTime: 0, isPlaying: false }} onPlaybackChange={() => undefined} />)

    const waveform = screen.getByLabelText('点击波形从此处播放')
    mockWaveformBounds(waveform)

    fireEvent.mouseDown(waveform, { clientX: 100 })
    fireEvent.mouseMove(waveform, { clientX: 300 })
    fireEvent.mouseUp(waveform, { clientX: 300 })
    expect(screen.getByLabelText('波形选区')).toBeTruthy()

    fireEvent.contextMenu(waveform)

    expect(screen.queryByLabelText('波形选区')).toBeNull()
  })

  it('moves the playhead when the audio element reports playback time', () => {
    const { container } = render(
      <WaveformPlayer asset={asset} playback={{ assetId: 'pulse', currentTime: 0, isPlaying: true }} onPlaybackChange={() => undefined} />,
    )
    const audio = container.querySelector('audio') as HTMLAudioElement
    Object.defineProperty(audio, 'currentTime', { configurable: true, writable: true, value: 30 })

    fireEvent.timeUpdate(audio)

    expect((screen.getByLabelText('播放位置') as HTMLElement).style.left).toBe('25%')
  })

  it('keeps ordinary playback time updates local to avoid rerendering the whole app', () => {
    const onPlaybackChange = vi.fn()
    const { container } = render(
      <WaveformPlayer asset={asset} playback={{ assetId: 'pulse', currentTime: 0, isPlaying: true }} onPlaybackChange={onPlaybackChange} />,
    )
    const audio = container.querySelector('audio') as HTMLAudioElement
    Object.defineProperty(audio, 'currentTime', { configurable: true, writable: true, value: 30 })

    fireEvent.timeUpdate(audio)

    expect(onPlaybackChange).not.toHaveBeenCalled()
    expect((screen.getByLabelText('播放位置') as HTMLElement).style.left).toBe('25%')
  })

  it('loops the selected region when region loop mode is enabled', () => {
    let playback: PlaybackState = {
      assetId: 'pulse',
      currentTime: 0,
      isPlaying: true,
    }
    const { container } = render(
      <WaveformPlayer
        asset={asset}
        loopMode="region"
        playback={playback}
        onPlaybackChange={(nextPlayback) => {
          playback = nextPlayback
        }}
      />,
    )

    const waveform = screen.getByLabelText('点击波形从此处播放')
    mockWaveformBounds(waveform)
    fireEvent.mouseDown(waveform, { clientX: 100 })
    fireEvent.mouseMove(waveform, { clientX: 300 })
    fireEvent.mouseUp(waveform, { clientX: 300 })

    const audio = container.querySelector('audio') as HTMLAudioElement
    Object.defineProperty(audio, 'currentTime', { configurable: true, writable: true, value: 90 })

    fireEvent.timeUpdate(audio)

    expect(audio.currentTime).toBe(30)
    expect(playback).toMatchObject({ assetId: 'pulse', currentTime: 30, isPlaying: true })
  })

  it('notifies the parent on playback end for list looping', () => {
    const onPlaybackEnd = vi.fn()
    const { container } = render(
      <WaveformPlayer
        asset={asset}
        loopMode="list"
        onPlaybackChange={() => undefined}
        onPlaybackEnd={onPlaybackEnd}
        playback={{ assetId: 'pulse', currentTime: 0, isPlaying: true }}
      />,
    )
    const audio = container.querySelector('audio') as HTMLAudioElement

    fireEvent.ended(audio)

    expect(onPlaybackEnd).toHaveBeenCalledWith('pulse')
  })

  it('does not reload the same audio source when metadata analysis changes the parent callback', async () => {
    const readAudioFile = vi.fn(async () => new ArrayBuffer(16))
    ;(window as unknown as { audioLibrary: { readAudioFile: typeof readAudioFile } }).audioLibrary = {
      readAudioFile,
    }
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test-audio')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)

    const { rerender } = render(
      <WaveformPlayer
        asset={asset}
        onAssetAnalysis={() => undefined}
        onPlaybackChange={() => undefined}
        playback={{ assetId: null, currentTime: 0, isPlaying: false }}
      />,
    )

    await waitFor(() => expect(readAudioFile).toHaveBeenCalledTimes(1))

    rerender(
      <WaveformPlayer
        asset={{ ...asset, durationSeconds: 121 }}
        onAssetAnalysis={() => undefined}
        onPlaybackChange={() => undefined}
        playback={{ assetId: null, currentTime: 0, isPlaying: false }}
      />,
    )

    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(readAudioFile).toHaveBeenCalledTimes(1)
  })

  it('does not seek backward when metadata updates while audio is already playing', () => {
    const { container, rerender } = render(
      <WaveformPlayer
        asset={asset}
        onPlaybackChange={() => undefined}
        playback={{ assetId: asset.id, currentTime: 0, isPlaying: true }}
      />,
    )
    const audio = container.querySelector('audio') as HTMLAudioElement
    Object.defineProperty(audio, 'paused', { configurable: true, value: false })
    Object.defineProperty(audio, 'currentTime', { configurable: true, writable: true, value: 5 })

    rerender(
      <WaveformPlayer
        asset={{ ...asset, albumArtUrl: 'data:image/png;base64,abc' }}
        onPlaybackChange={() => undefined}
        playback={{ assetId: asset.id, currentTime: 0, isPlaying: true }}
      />,
    )

    expect(audio.currentTime).toBe(5)
  })
})
