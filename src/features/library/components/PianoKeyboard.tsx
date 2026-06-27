import { ChevronDown, ChevronUp } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  BLACK_PIANO_PITCH_CLASSES,
  DEFAULT_PIANO_OCTAVE,
  MAX_PIANO_OCTAVE,
  MIN_PIANO_OCTAVE,
  WHITE_PIANO_PITCH_CLASSES,
  clampPianoOctave,
  frequencyForPianoKey,
  getPianoOctaveKeys,
  type PianoKey,
} from '../../piano/piano'

interface PianoKeyboardProps {
  onAudition?: (key: PianoKey, frequency: number) => void
}

type AudioContextCtor = typeof AudioContext

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: AudioContextCtor
}

export function PianoKeyboard({ onAudition }: PianoKeyboardProps) {
  const audioContextRef = useRef<AudioContext | null>(null)
  const [octave, setOctave] = useState(DEFAULT_PIANO_OCTAVE)
  const pianoKeys = useMemo(() => getPianoOctaveKeys(octave), [octave])

  const whiteKeys = pianoKeys.filter((key) => {
    const pitchClass = key.replace(/\d$/, '')
    return WHITE_PIANO_PITCH_CLASSES.includes(pitchClass as (typeof WHITE_PIANO_PITCH_CLASSES)[number])
  })
  const blackKeys = pianoKeys.filter((key) => {
    const pitchClass = key.replace(/\d$/, '')
    return BLACK_PIANO_PITCH_CLASSES.includes(pitchClass as (typeof BLACK_PIANO_PITCH_CLASSES)[number])
  })

  const playKey = useCallback(
    (key: PianoKey) => {
      const frequency = frequencyForPianoKey(key)
      onAudition?.(key, frequency)

      try {
        const AudioContextClass = window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext
        if (!AudioContextClass) return

        const context = audioContextRef.current ?? new AudioContextClass()
        audioContextRef.current = context

        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.value = frequency
        gain.gain.setValueAtTime(0.0001, context.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.18, context.currentTime + 0.015)
        gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.55)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start()
        oscillator.stop(context.currentTime + 0.58)
      } catch {
        audioContextRef.current = null
      }
    },
    [onAudition],
  )

  return (
    <div className="piano-helper">
      <div className="piano-control-row">
        <button
          aria-label="降低一个八度"
          className="octave-button"
          disabled={octave <= MIN_PIANO_OCTAVE}
          onClick={() => setOctave((currentOctave) => clampPianoOctave(currentOctave - 1))}
          type="button"
        >
          <ChevronDown aria-hidden="true" size={15} />
        </button>
        <span className="octave-readout">C{octave}-B{octave}</span>
        <button
          aria-label="升高一个八度"
          className="octave-button"
          disabled={octave >= MAX_PIANO_OCTAVE}
          onClick={() => setOctave((currentOctave) => clampPianoOctave(currentOctave + 1))}
          type="button"
        >
          <ChevronUp aria-hidden="true" size={15} />
        </button>
      </div>

      <div className="real-piano-keyboard" aria-label="钢琴参考音键盘">
        <div className="white-key-row">
          {whiteKeys.map((key) => (
            <button
              aria-label={key}
              className="piano-white-key"
              key={key}
              onClick={() => playKey(key)}
              title={`${key} ${frequencyForPianoKey(key)} Hz`}
              type="button"
            >
              {key.startsWith('C') ? <span>{key}</span> : null}
            </button>
          ))}
        </div>

        <div className="black-key-row" aria-hidden="false">
          {blackKeys.map((key) => (
            <button
              className={`piano-black-key ${key.replace(/\d$/, '').replace('#', 'sharp').toLowerCase()}`}
              key={key}
              aria-label={key}
              onClick={() => playKey(key)}
              title={`${key} ${frequencyForPianoKey(key)} Hz`}
              type="button"
            />
          ))}
        </div>
      </div>
    </div>
  )
}
