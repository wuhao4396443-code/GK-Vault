import { formatDuration, formatKeyLabel } from '../../audio/audioMath'
import { SCENE_CATEGORY_OPTIONS, STYLE_CATEGORY_OPTIONS, type AudioAsset, type SceneCategory, type StyleCategory } from '../types'

interface AssetTableProps {
  assets: AudioAsset[]
  selectedAssetId: string | null
  onSelectAsset: (assetId: string) => void
  onRateAsset: (assetId: string, rating: number) => void
}

export function AssetTable({ assets, selectedAssetId, onRateAsset, onSelectAsset }: AssetTableProps) {
  return (
    <section className="asset-table-panel" aria-label="音频列表区域">
      <div className="panel-heading table-heading">
        <div>
          <h2>音频列表</h2>
        </div>
        <span className="asset-count">{assets.length} 个文件</span>
      </div>

      <div className="table-scroll">
        <table aria-label="音频列表" className="asset-table">
          <thead>
            <tr>
              <th>封面</th>
              <th>名称</th>
              <th>BPM</th>
              <th>调性</th>
              <th>作曲家</th>
              <th>功能</th>
              <th>风格</th>
              <th>推荐</th>
              <th>长度</th>
            </tr>
          </thead>
          <tbody>
            {assets.map((asset) => (
              <tr
                className={asset.id === selectedAssetId ? 'selected' : ''}
                key={asset.id}
                onClick={() => onSelectAsset(asset.id)}
                tabIndex={0}
              >
                <td>
                  <span
                    className="album-thumb"
                    aria-hidden="true"
                    style={asset.albumArtUrl ? { backgroundImage: `url(${asset.albumArtUrl})` } : undefined}
                  />
                </td>
                <td>
                  <button
                    aria-label={`选择 ${asset.name}`}
                    className="asset-select-button"
                    onClick={() => onSelectAsset(asset.id)}
                    type="button"
                  >
                    <span className="asset-name">{asset.name}</span>
                  </button>
                </td>
                <td>{asset.bpm ?? '未测'}</td>
                <td>{formatKeyLabel(asset.keyTonic, asset.keyMode)}</td>
                <td>{asset.composer || '未填写'}</td>
                <td>
                  <CategoryChips values={asset.sceneCategories} type="scene" />
                </td>
                <td>
                  <CategoryChips values={asset.styleCategories} type="style" />
                </td>
                <td>
                  <span aria-label={`${asset.name} 推荐星级`} className="table-rating">
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <button
                        aria-label={`表格设置 ${asset.name} ${rating} 星`}
                        className={asset.rating >= rating ? 'selected' : ''}
                        key={rating}
                        onClick={(event) => {
                          event.stopPropagation()
                          onSelectAsset(asset.id)
                          onRateAsset(asset.id, asset.rating === rating ? 0 : rating)
                        }}
                        type="button"
                      >
                        ★
                      </button>
                    ))}
                  </span>
                </td>
                <td>{formatDuration(asset.durationSeconds)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function CategoryChips({
  values,
  type,
}: {
  values: SceneCategory[] | StyleCategory[]
  type: 'scene' | 'style'
}) {
  const options = type === 'scene' ? SCENE_CATEGORY_OPTIONS : STYLE_CATEGORY_OPTIONS
  return (
    <span className="table-chip-line">
      {values.length === 0
        ? '未设'
        : values.slice(0, 2).map((value) => {
            const option = options.find((currentOption) => currentOption.value === value)
            return (
              <span className="table-chip" key={value}>
                {option?.label ?? value}
              </span>
            )
          })}
    </span>
  )
}
