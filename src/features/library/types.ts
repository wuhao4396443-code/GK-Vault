export type KeyTonic =
  | 'C'
  | 'C#'
  | 'D'
  | 'Eb'
  | 'E'
  | 'F'
  | 'F#'
  | 'G'
  | 'Ab'
  | 'A'
  | 'Bb'
  | 'B'

export type KeyMode = 'major' | 'minor'

export type SceneCategory =
  | 'exploration-ambient'
  | 'combat-battle'
  | 'boss-theme'
  | 'cinematic-narrative'
  | 'adaptive-interactive'

export type StyleCategory =
  | 'orchestral'
  | 'hybrid'
  | 'electronic'
  | 'rock-metal'
  | 'ambient'
  | 'ethnic-world'
  | 'jazz-funk'
  | 'pop'

export interface CategoryOption<TValue extends string> {
  value: TValue
  label: string
  searchText: string
}

export interface WaveformChannelPeaks {
  positive: number[]
  negative: number[]
}

export type WaveformPeaks = number[] | WaveformChannelPeaks[]

export type LibraryView = { kind: 'library' } | { kind: 'custom-tag'; tag: string }

export type AssetColumnKey = 'cover' | 'name' | 'bpm' | 'key' | 'duration' | 'composer' | 'tags' | 'scene' | 'style' | 'rating'

export interface AssetFilterState {
  selectedFolder: string
  libraryView: LibraryView
  query: string
  sceneCategories: SceneCategory[]
  styleCategories: StyleCategory[]
  minimumRating: number
}

export const SCENE_CATEGORY_OPTIONS: CategoryOption<SceneCategory>[] = [
  { value: 'exploration-ambient', label: '场景 / 探索', searchText: '场景 探索 exploration ambient' },
  { value: 'combat-battle', label: '战斗', searchText: '战斗 combat battle' },
  { value: 'boss-theme', label: 'Boss', searchText: 'boss theme boss主题' },
  { value: 'cinematic-narrative', label: '过场', searchText: '过场 cinematic narrative' },
  { value: 'adaptive-interactive', label: '玩法', searchText: '玩法 adaptive interactive' },
]

export const STYLE_CATEGORY_OPTIONS: CategoryOption<StyleCategory>[] = [
  { value: 'orchestral', label: '管弦', searchText: '管弦 orchestral' },
  { value: 'hybrid', label: '混合', searchText: '混合 hybrid' },
  { value: 'electronic', label: '电子', searchText: '电子 electronic' },
  { value: 'rock-metal', label: '摇滚 / 金属', searchText: '摇滚 金属 rock metal' },
  { value: 'ambient', label: '氛围', searchText: '氛围 ambient' },
  { value: 'ethnic-world', label: '民族 / 世界音乐', searchText: '民族 世界音乐 ethnic world' },
  { value: 'jazz-funk', label: '爵士 / 放克', searchText: '爵士 放克 jazz funk' },
  { value: 'pop', label: '流行', searchText: '流行 pop' },
]

export interface AudioAsset {
  id: string
  fileUrl?: string
  name: string
  path: string
  folderPath: string
  durationSeconds: number
  bpm: number | null
  keyTonic: KeyTonic | null
  keyMode: KeyMode | null
  composer: string
  tags: string[]
  sceneCategories: SceneCategory[]
  styleCategories: StyleCategory[]
  rating: number
  albumArtUrl?: string
  metadataScanned?: boolean
  sampleRate: number
  channels: number
  waveformPeaks: WaveformPeaks
}

export interface FolderTreeNode {
  id: string
  name: string
  path: string
  count: number
  children: FolderTreeNode[]
}

export type AssetMetadataPatch = Partial<
  Pick<
    AudioAsset,
    | 'bpm'
    | 'keyTonic'
    | 'keyMode'
    | 'composer'
    | 'tags'
    | 'sceneCategories'
    | 'styleCategories'
    | 'rating'
    | 'durationSeconds'
    | 'albumArtUrl'
    | 'sampleRate'
    | 'channels'
    | 'waveformPeaks'
  >
>

export interface PlaybackState {
  assetId: string | null
  currentTime: number
  isPlaying: boolean
}
