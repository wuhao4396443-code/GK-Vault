import { MousePointerClick } from 'lucide-react'

interface TapPadProps {
  onTap: () => void
  tapCount: number
}

export function TapPad({ onTap, tapCount }: TapPadProps) {
  return (
    <button className="tap-pad" type="button" onClick={onTap} aria-label="点击测拍">
      <span className="tap-icon">
        <MousePointerClick aria-hidden="true" size={30} strokeWidth={1.8} />
      </span>
      <span className="tap-label">点击</span>
      <span className="tap-count">{tapCount > 0 ? `${tapCount} 次点击` : '空格键也可测拍'}</span>
    </button>
  )
}
