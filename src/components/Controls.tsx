import { RotateCcw, StepBack, TimerReset } from 'lucide-react'
import type { DisplayMode } from '../lib/bpm'

interface ControlsProps {
  canUndo: boolean
  displayMode: DisplayMode
  onReset: () => void
  onSetDisplayMode: (mode: DisplayMode) => void
  onUndo: () => void
}

export function Controls({
  canUndo,
  displayMode,
  onReset,
  onSetDisplayMode,
  onUndo,
}: ControlsProps) {
  return (
    <section className="controls" aria-label="节拍控制">
      <button className="control-button" type="button" onClick={onUndo} disabled={!canUndo} title="撤销">
        <StepBack aria-hidden="true" size={18} />
        撤销
      </button>
      <button className="control-button" type="button" onClick={onReset} title="重置">
        <RotateCcw aria-hidden="true" size={18} />
        重置
      </button>
      <div className="mode-group" aria-label="显示倍率">
        <button
          className={displayMode === 'half' ? 'mode-button active' : 'mode-button'}
          type="button"
          onClick={() => onSetDisplayMode('half')}
        >
          <TimerReset aria-hidden="true" size={17} />
          半速
        </button>
        <button
          className={displayMode === 'normal' ? 'mode-button active' : 'mode-button'}
          type="button"
          onClick={() => onSetDisplayMode('normal')}
        >
          1x
        </button>
        <button
          className={displayMode === 'double' ? 'mode-button active' : 'mode-button'}
          type="button"
          onClick={() => onSetDisplayMode('double')}
        >
          双倍
        </button>
      </div>
    </section>
  )
}
