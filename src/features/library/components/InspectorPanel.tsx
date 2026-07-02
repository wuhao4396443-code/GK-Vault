import { memo } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { SCENE_CATEGORY_OPTIONS, STYLE_CATEGORY_OPTIONS, type AssetMetadataPatch, type AudioAsset, type KeyMode, type KeyTonic } from '../types'
import { toggleArrayValue } from '../libraryModel'
import { ManualBpmTapper } from './ManualBpmTapper'
import { PianoKeyboard } from './PianoKeyboard'

const TONICS: KeyTonic[] = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const MODES: { label: string; value: KeyMode }[] = [
  { label: '大调', value: 'major' },
  { label: '小调', value: 'minor' },
]

interface InspectorPanelProps {
  asset: AudioAsset | null
  customTags?: string[]
  hasPendingChanges?: boolean
  onChange: (assetId: string, patch: AssetMetadataPatch) => void
}

export const InspectorPanel = memo(function InspectorPanel({ asset, customTags = [], hasPendingChanges = false, onChange }: InspectorPanelProps) {
  const update = (patch: AssetMetadataPatch) => {
    if (!asset) return
    onChange(asset.id, patch)
  }

  const toggleCustomTag = (tag: string) => {
    if (!asset) return
    update({ tags: toggleArrayValue(asset.tags, tag) })
  }

  return (
    <aside className="inspector-panel" aria-label="元数据检查器">
      <div className="panel-heading">
        <div>
          <h2>元数据</h2>
          {hasPendingChanges ? <span className="pending-metadata-status">未写入</span> : null}
        </div>
        <SlidersHorizontal aria-hidden="true" size={18} />
      </div>

      {asset ? (
        <>
          <div className="selected-file">
            <span
              className="inspector-album-art"
              aria-hidden="true"
              style={asset.albumArtUrl ? { backgroundImage: `url(${asset.albumArtUrl})` } : undefined}
            />
            <div>
              <strong>{asset.name}</strong>
              <span>{asset.albumArtUrl ? '专辑图：已识别' : '专辑图：未识别'}</span>
              <span>文件夹：{asset.folderPath || 'Library'}</span>
              {asset.albumArtUrl ? <em>封面识别成功</em> : null}
            </div>
          </div>

          <div className="tap-readout-card">
            <ManualBpmTapper assetId={asset.id} onBpmChange={(bpm) => update({ bpm })} />
          </div>

          <label className="field">
            <span>BPM</span>
            <input
              aria-label="BPM"
              inputMode="decimal"
              onChange={(event) => {
                const value = event.target.value.trim()
                update({ bpm: value === '' ? null : Number(value) })
              }}
              type="number"
              value={asset.bpm ?? ''}
            />
          </label>

          <div className="field-group" aria-label="调性">
            <span className="field-group-label">调性</span>
            <div className="key-select-row">
              <label className="select-field">
                <span>主音</span>
                <select
                  aria-label="主音"
                  onChange={(event) => update({ keyTonic: event.target.value ? (event.target.value as KeyTonic) : null })}
                  value={asset.keyTonic ?? ''}
                >
                  <option value="">未定</option>
                  {TONICS.map((tonic) => (
                    <option key={tonic} value={tonic}>
                      {tonic}
                    </option>
                  ))}
                </select>
              </label>
              <label className="select-field">
                <span>调式</span>
                <select
                  aria-label="调式"
                  onChange={(event) => update({ keyMode: event.target.value ? (event.target.value as KeyMode) : null })}
                  value={asset.keyMode ?? ''}
                >
                  <option value="">未定</option>
                  {MODES.map((mode) => (
                    <option key={mode.value} value={mode.value}>
                      {mode.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <label className="field">
            <span>作曲家</span>
            <input
              aria-label="作曲家"
              onChange={(event) => update({ composer: event.target.value })}
              type="text"
              value={asset.composer}
            />
          </label>

          {customTags.length > 0 ? (
            <div aria-label="自定义标签" className="field-group" role="group">
              <span className="field-group-label">自定义标签</span>
              <div className="chip-cloud inspector-chip-cloud">
                {customTags.map((tag) => (
                  <button
                    aria-label={`元数据自定义标签 ${tag}`}
                    aria-pressed={asset.tags.includes(tag)}
                    className={`filter-chip${asset.tags.includes(tag) ? ' selected' : ''}`}
                    key={tag}
                    onClick={() => toggleCustomTag(tag)}
                    type="button"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div aria-label="功能分类" className="field-group" role="group">
            <span className="field-group-label">功能分类</span>
            <div className="chip-cloud inspector-chip-cloud">
              {SCENE_CATEGORY_OPTIONS.map((option) => (
                <button
                  aria-label={`功能分类 ${option.label}`}
                  className={`filter-chip${asset.sceneCategories.includes(option.value) ? ' selected' : ''}`}
                  key={option.value}
                  onClick={() =>
                    update({
                      sceneCategories: toggleArrayValue(asset.sceneCategories, option.value),
                    })
                  }
                  type="button"
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div aria-label="风格分类" className="field-group" role="group">
            <span className="field-group-label">风格分类</span>
            <div className="chip-cloud inspector-chip-cloud">
              {STYLE_CATEGORY_OPTIONS.map((option) => (
                <button
                  aria-label={`风格分类 ${option.label}`}
                  className={`filter-chip${asset.styleCategories.includes(option.value) ? ' selected' : ''}`}
                  key={option.value}
                  onClick={() =>
                    update({
                      styleCategories: toggleArrayValue(asset.styleCategories, option.value),
                    })
                  }
                  type="button"
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div aria-label="推荐星级" className="field-group" role="group">
            <span className="field-group-label">推荐星级</span>
            <div className="rating-editor">
              {[1, 2, 3, 4, 5].map((rating) => (
                <button
                  aria-label={`设置 ${rating} 星`}
                  className={asset.rating >= rating ? 'selected' : ''}
                  key={rating}
                  onClick={() => update({ rating })}
                  type="button"
                >
                  ★
                </button>
              ))}
              <button aria-label="清除星级" className="clear-rating" onClick={() => update({ rating: 0 })} type="button">
                清除
              </button>
            </div>
          </div>

          <label className="field">
            <span>标签</span>
            <input
              aria-label="标签"
              onChange={(event) =>
                update({
                  tags: event.target.value
                    .split(',')
                    .map((tag) => tag.trim())
                    .filter(Boolean),
                })
              }
              type="text"
              value={asset.tags.join(', ')}
            />
          </label>

          <PianoKeyboard />
        </>
      ) : (
        <p className="empty-state">导入文件夹后会在这里显示元数据。</p>
      )}
    </aside>
  )
})
