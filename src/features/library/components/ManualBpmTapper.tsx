import { RotateCcw, StepBack } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useTapBpm } from '../../../hooks/useTapBpm'

interface ManualBpmTapperProps {
  assetId: string
  onBpmChange: (bpm: number) => void
}

export function ManualBpmTapper({ assetId, onBpmChange }: ManualBpmTapperProps) {
  const { bpm, tap, taps, reset, undo } = useTapBpm()
  const lastAppliedRef = useRef<string | null>(null)

  useEffect(() => {
    reset()
    lastAppliedRef.current = null
  }, [assetId, reset])

  useEffect(() => {
    if (bpm.bpm === null) return

    const signature = `${assetId}:${bpm.bpm}:${bpm.tapCount}`
    if (lastAppliedRef.current === signature) return

    lastAppliedRef.current = signature
    onBpmChange(bpm.bpm)
  }, [assetId, bpm.bpm, bpm.tapCount, onBpmChange])

  return (
    <section className="manual-bpm-panel" aria-label="手动测速">
      <button className="manual-tap-button" type="button" onClick={() => tap()} aria-label="点击测拍">
        <strong>{bpm.bpm === null ? '--' : bpm.bpm}</strong>
        <span>Tap</span>
      </button>
      <button
        className="manual-tap-icon-button"
        type="button"
        onClick={undo}
        disabled={taps.length === 0}
        aria-label="撤销一次测拍"
        title="撤销一次测拍"
      >
        <StepBack aria-hidden="true" size={15} />
      </button>
      <button
        className="manual-tap-icon-button"
        type="button"
        onClick={reset}
        disabled={taps.length === 0}
        aria-label="重置测拍"
        title="重置测拍"
      >
        <RotateCcw aria-hidden="true" size={15} />
      </button>
    </section>
  )
}
