import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

describe('App workstation shell', () => {
  afterEach(() => {
    cleanup()
    delete (window as unknown as { audioLibrary?: unknown }).audioLibrary
    delete (window as unknown as { appWindow?: unknown }).appWindow
    delete (window as unknown as { appState?: unknown }).appState
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('renders the audio library workstation in Chinese', () => {
    render(<App />)

    expect(screen.getAllByText('GK Vault')).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Library' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: '文件夹' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: '音频列表' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: '元数据' })).toBeTruthy()
    expect(screen.getByText('0 个文件')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /选择 Dust Loop/ })).toBeNull()
    expect(within(screen.getByLabelText('素材库导航')).queryByText('推荐')).toBeNull()
    expect(screen.queryByRole('button', { name: /筛选至少/ })).toBeNull()
  })

  it('restores user libraries tags and menu options from persisted app state', async () => {
    const save = vi.fn(async (state: unknown) => {
      void state
      return true
    })
    ;(window as unknown as {
      appState: {
        load: () => Promise<unknown>
        save: typeof save
      }
    }).appState = {
      load: async () => ({
        version: 1,
        activeLibraryId: 'library-trailer',
        autoPlayOnSelect: true,
        columnWidths: {
          bpm: 8,
          composer: 10,
          cover: 5,
          duration: 6,
          key: 8,
          name: 26,
          rating: 7,
          scene: 10,
          style: 10,
          tags: 12,
        },
        interfaceMode: 'compact',
        isRatingSortActive: false,
        libraries: [
          {
            id: 'library-trailer',
            name: 'Trailer',
            assets: [
              {
                id: 'asset-trailer',
                name: 'Trailer Hit.wav',
                path: 'D:/Vault/Trailer Hit.wav',
                folderPath: 'Vault',
                durationSeconds: 3,
                bpm: 120,
                keyTonic: 'D',
                keyMode: 'minor',
                composer: 'Wu',
                tags: ['combat', 'bpm:120', 'key:D minor', 'composer:Wu'],
                sceneCategories: ['combat-battle'],
                styleCategories: ['hybrid'],
                rating: 5,
                sampleRate: 48000,
                channels: 2,
                waveformPeaks: [],
              },
            ],
            customTags: ['combat'],
            folderRoots: ['D:/Vault'],
          },
        ],
        libraryView: { kind: 'library' },
        loopMode: 'list',
        pendingMetadataPatches: {},
        sceneFilters: [],
        searchQuery: '',
        selectedAssetId: 'asset-trailer',
        selectedFolder: '全部文件',
        sortMode: 'name-asc',
        styleFilters: [],
        visibleColumns: ['cover', 'name', 'bpm', 'key', 'composer', 'tags', 'scene', 'style', 'rating', 'duration'],
        visiblePanels: { fileTree: true, metadata: true, waveform: true },
        volumeDb: -6,
      }),
      save,
    }

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Trailer' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '选择 Trailer Hit.wav' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '筛选自定义标签 combat' })).toBeTruthy()
    expect((screen.getByRole('slider', { name: '播放音量' }) as HTMLInputElement).value).toBe('-6')

    await userEvent.click(screen.getByRole('button', { name: '播放' }))
    expect(screen.getByRole('menuitemcheckbox', { name: '自动播放' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('menuitemcheckbox', { name: '列表' }).getAttribute('aria-checked')).toBe('true')
  })

  it('persists created tags and changed menu options after startup restoration completes', async () => {
    vi.useFakeTimers()
    const load = vi.fn(async () => null)
    const save = vi.fn(async (state: unknown) => {
      void state
      return true
    })
    ;(window as unknown as {
      appState: {
        load: () => Promise<unknown>
        save: typeof save
      }
    }).appState = {
      load,
      save,
    }

    render(<App />)
    await act(async () => {
      await Promise.resolve()
    })
    expect(load).toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('新建自定义标签'), { target: { value: 'combat' } })
    fireEvent.click(screen.getByRole('button', { name: '创建标签' }))
    fireEvent.click(screen.getByRole('button', { name: '播放' }))
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: '自动播放' }))
    fireEvent.click(screen.getByRole('button', { name: '播放' }))
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: '列表' }))

    act(() => {
      vi.advanceTimersByTime(700)
    })
    await act(async () => {
      await Promise.resolve()
    })

    expect(save).toHaveBeenCalled()
    const savedState = save.mock.calls.at(-1)?.[0] as unknown as {
      autoPlayOnSelect: boolean
      libraries: Array<{ customTags: string[] }>
      loopMode: string
    }

    expect(savedState.autoPlayOnSelect).toBe(true)
    expect(savedState.loopMode).toBe('list')
    expect(savedState.libraries[0].customTags).toContain('combat')
  })

  it('does not write the full persisted library snapshot just because the search box changes', async () => {
    vi.useFakeTimers()
    const load = vi.fn(async () => null)
    const save = vi.fn(async (state: unknown) => {
      void state
      return true
    })
    ;(window as unknown as {
      appState: {
        load: typeof load
        save: typeof save
      }
    }).appState = {
      load,
      save,
    }

    render(<App />)
    await act(async () => {
      await Promise.resolve()
    })

    fireEvent.change(screen.getByLabelText('搜索素材'), { target: { value: 'combat' } })
    act(() => {
      vi.advanceTimersByTime(1200)
    })

    expect(save).not.toHaveBeenCalled()
  })

  it('selects an asset from the table without showing paths in the list and edits BPM metadata', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [
        { name: 'Dust Loop 096.wav', path: 'D:/Samples/Loops/Dust Loop 096.wav', folderPath: 'Samples/Loops' },
        { name: 'Neon Bed 124.wav', path: 'D:/Samples/Beds/Neon Bed 124.wav', folderPath: 'Samples/Beds' },
      ],
    }
    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))

    const table = screen.getByRole('table', { name: '音频列表' })
    expect(within(table).queryByText('Beds/Synth')).toBeNull()

    await user.click(screen.getByRole('button', { name: '选择 Neon Bed 124.wav' }))
    await user.clear(screen.getByLabelText('BPM'))
    await user.type(screen.getByLabelText('BPM'), '126')

    expect(screen.getAllByText('Neon Bed 124.wav').length).toBeGreaterThan(0)
    expect((screen.getByLabelText('BPM') as HTMLInputElement).value).toBe('126')
  })

  it('shows imported folders as a real nested hierarchy and parent folders include children', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [
        {
          name: 'Neon Bed.wav',
          path: 'D:/Samples/Beds/Synth/Neon Bed.wav',
          folderPath: 'Beds/Synth',
        },
        {
          name: 'Bass Pulse.wav',
          path: 'D:/Samples/Beds/Bass/Bass Pulse.wav',
          folderPath: 'Beds/Bass',
        },
      ],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))

    const folderTree = screen.getByRole('tree', { name: '文件夹' })
    expect(within(folderTree).getByRole('treeitem', { name: /Beds 2/ })).toBeTruthy()
    expect(within(folderTree).queryByRole('treeitem', { name: /Synth 1/ })).toBeNull()
    await user.click(within(folderTree).getByRole('button', { name: '展开 Beds' }))
    expect(within(folderTree).getByRole('treeitem', { name: /Synth 1/ })).toBeTruthy()
    expect(within(folderTree).getByRole('treeitem', { name: /Bass 1/ })).toBeTruthy()
    expect(within(folderTree).queryByText('Beds/Synth')).toBeNull()

    await user.click(within(folderTree).getByRole('treeitem', { name: /Beds 2/ }))

    expect(screen.getByRole('button', { name: '选择 Neon Bed.wav' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '选择 Bass Pulse.wav' })).toBeTruthy()
  })

  it('imports removes and collapses folders from the folder panel', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [
        {
          name: 'Neon Bed.wav',
          path: 'D:/Samples/Beds/Synth/Neon Bed.wav',
          folderPath: 'Beds/Synth',
        },
        {
          name: 'Bass Pulse.wav',
          path: 'D:/Samples/Beds/Bass/Bass Pulse.wav',
          folderPath: 'Beds/Bass',
        },
      ],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入到文件夹树' }))

    const folderTree = screen.getByRole('tree', { name: '文件夹' })
    expect(within(folderTree).queryByRole('treeitem', { name: /Synth 1/ })).toBeNull()
    await user.click(within(folderTree).getByRole('button', { name: '展开 Beds' }))
    expect(within(folderTree).getByRole('treeitem', { name: /Synth 1/ })).toBeTruthy()

    await user.click(within(folderTree).getByRole('button', { name: '收起 Beds' }))
    expect(within(folderTree).queryByRole('treeitem', { name: /Synth 1/ })).toBeNull()

    await user.click(within(folderTree).getByRole('button', { name: '展开 Beds' }))
    await user.click(within(folderTree).getByRole('treeitem', { name: /Beds 2/ }))
    await user.keyboard('[Backspace]')

    expect(screen.getByText('0 个文件')).toBeTruthy()
    expect(within(folderTree).queryByRole('treeitem', { name: /Beds 2/ })).toBeNull()
  })

  it('keeps the current selected playback asset when changing folder filters', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [
        {
          name: 'Neon Bed.wav',
          path: 'D:/Samples/Beds/Synth/Neon Bed.wav',
          folderPath: 'Beds/Synth',
        },
        {
          name: 'Bass Pulse.wav',
          path: 'D:/Samples/Beds/Bass/Bass Pulse.wav',
          folderPath: 'Beds/Bass',
        },
      ],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))
    await user.click(screen.getByRole('button', { name: '选择 Neon Bed.wav' }))

    const folderTree = screen.getByRole('tree', { name: '文件夹' })
    await user.click(within(folderTree).getByRole('button', { name: '展开 Beds' }))
    await user.click(within(folderTree).getByRole('treeitem', { name: /Bass 1/ }))

    const inspector = screen.getByLabelText('元数据检查器')
    expect(within(inspector).getByText('Neon Bed.wav')).toBeTruthy()
    expect(screen.getByRole('button', { name: '选择 Bass Pulse.wav' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '选择 Neon Bed.wav' })).toBeNull()
  })

  it('creates toggles and removes custom tag collections', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText('新建自定义标签'), 'combat')
    await user.click(screen.getByRole('button', { name: '创建标签' }))

    expect(screen.getByRole('heading', { name: 'Library' })).toBeTruthy()
    expect(within(screen.getByLabelText('已选筛选标签')).queryByText('combat')).toBeNull()
    expect(screen.getByRole('button', { name: '筛选自定义标签 combat' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByText('0 个文件')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: '筛选自定义标签 combat' }))
    expect(screen.getByRole('button', { name: '筛选自定义标签 combat' }).getAttribute('aria-pressed')).toBe('true')
    expect(within(screen.getByLabelText('已选筛选标签')).getByText('combat')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: '筛选自定义标签 combat' }))
    expect(screen.getByRole('button', { name: '筛选自定义标签 combat' }).getAttribute('aria-pressed')).toBe('false')
    expect(within(screen.getByLabelText('已选筛选标签')).queryByText('combat')).toBeNull()

    await user.click(screen.getByRole('button', { name: '删除自定义标签 combat' }))

    expect(screen.getByRole('heading', { name: 'Library' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '筛选自定义标签 combat' })).toBeNull()
  })

  it('writes created custom tags from metadata into the audio table and filter flow', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [{ name: 'Battle Cue.wav', path: 'D:/Samples/Battle Cue.wav', folderPath: 'Samples' }],
    }

    render(<App />)

    await user.type(screen.getByLabelText('新建自定义标签'), 'combat')
    await user.click(screen.getByRole('button', { name: '创建标签' }))
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))

    const table = screen.getByRole('table', { name: '音频列表' })
    expect(within(table).queryByText('combat')).toBeNull()

    await user.click(screen.getByRole('button', { name: '元数据自定义标签 combat' }))

    expect(screen.getByRole('button', { name: '元数据自定义标签 combat' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('未写入')).toBeTruthy()
    expect(within(table).queryByText('combat')).toBeNull()

    await user.click(screen.getByRole('button', { name: '写入标签' }))

    expect(within(table).getByText('combat')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: '筛选自定义标签 combat' }))
    expect(screen.getByRole('button', { name: '选择 Battle Cue.wav' })).toBeTruthy()
  })

  it('filters by scene style and search query', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [
        { name: 'Dust Loop 096.wav', path: 'D:/Samples/Loops/Dust Loop 096.wav', folderPath: 'Samples/Loops' },
        { name: 'Neon Bed 124.wav', path: 'D:/Samples/Beds/Neon Bed 124.wav', folderPath: 'Samples/Beds' },
      ],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))
    await user.click(screen.getByRole('button', { name: '选择 Dust Loop 096.wav' }))
    await user.click(screen.getByRole('button', { name: '功能分类 场景 / 探索' }))
    await user.click(screen.getByRole('button', { name: '风格分类 氛围' }))
    await user.click(screen.getByRole('button', { name: '写入标签' }))

    await user.click(screen.getByRole('button', { name: '筛选功能 场景 / 探索' }))
    await user.click(screen.getByRole('button', { name: '筛选风格 氛围' }))
    await user.type(screen.getByLabelText('搜索素材'), 'dust 96')

    expect(screen.getByRole('heading', { name: 'Library' })).toBeTruthy()
    const selectedFilters = screen.getByLabelText('已选筛选标签')
    expect(within(selectedFilters).getByText('场景 / 探索')).toBeTruthy()
    expect(within(selectedFilters).getByText('氛围')).toBeTruthy()
    expect(screen.getByRole('button', { name: '选择 Dust Loop 096.wav' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '选择 Neon Bed 124.wav' })).toBeNull()
  })

  it('keeps inspector metadata edits as drafts until Write Tags is clicked', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [{ name: 'Draft Cue.wav', path: 'D:/Samples/Draft Cue.wav', folderPath: 'Samples' }],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))

    await user.clear(screen.getByLabelText('BPM'))
    await user.type(screen.getByLabelText('BPM'), '132')
    await user.selectOptions(screen.getByLabelText('主音'), 'D')
    await user.selectOptions(screen.getByLabelText('调式'), 'minor')

    const table = screen.getByRole('table', { name: '音频列表' })
    expect(within(table).queryByText('132')).toBeNull()
    expect(within(table).queryByText('D Minor')).toBeNull()
    expect(screen.getByText('未写入')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: '写入标签' }))

    expect(within(table).getByText('132')).toBeTruthy()
    expect(within(table).getByText('D Minor')).toBeTruthy()
  })

  it('edits rating from the audio table and does not search by rating text', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [{ name: 'Dust Loop 096.wav', path: 'D:/Samples/Dust Loop 096.wav', folderPath: 'Samples' }],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))

    await user.click(screen.getByRole('button', { name: '表格设置 Dust Loop 096.wav 5 星' }))
    expect(screen.getByRole('button', { name: '表格设置 Dust Loop 096.wav 5 星' }).className).toContain('selected')
    expect((screen.getByLabelText('标签') as HTMLInputElement).value).toContain('rating:5')

    await user.type(screen.getByLabelText('搜索素材'), 'rating:5')
    expect(screen.queryByRole('button', { name: '选择 Dust Loop 096.wav' })).toBeNull()
  })

  it('edits scene style and rating metadata and synchronizes tags', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [{ name: 'Dust Loop 096.wav', path: 'D:/Samples/Dust Loop 096.wav', folderPath: 'Samples' }],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))

    await user.click(screen.getByRole('button', { name: '功能分类 战斗' }))
    await user.click(screen.getByRole('button', { name: '风格分类 混合' }))
    await user.click(screen.getByRole('button', { name: '设置 5 星' }))

    expect((screen.getByLabelText('标签') as HTMLInputElement).value).toContain('scene:combat-battle')
    expect((screen.getByLabelText('标签') as HTMLInputElement).value).toContain('style:hybrid')
    expect((screen.getByLabelText('标签') as HTMLInputElement).value).toContain('rating:5')
  })

  it('toggles waveform playback with the space key instead of a visible transport button', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [{ name: 'Dust Loop 096.wav', path: 'D:/Samples/Dust Loop 096.wav', folderPath: 'Samples' }],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))

    expect(screen.queryByRole('button', { name: '暂停' })).toBeNull()
    const volumeSlider = screen.getByRole('slider', { name: '播放音量' }) as HTMLInputElement
    expect(volumeSlider.value).toBe('0')
    expect(volumeSlider.min).toBe('-20')
    expect(volumeSlider.max).toBe('6')
    expect(screen.getByText('0 dB')).toBeTruthy()
    fireEvent.change(volumeSlider, { target: { value: '-12' } })
    expect(screen.getByText('-12 dB')).toBeTruthy()
    fireEvent.doubleClick(volumeSlider)
    expect(volumeSlider.value).toBe('0')

    await user.click(screen.getByLabelText('点击波形从此处播放'))
    expect(screen.getByLabelText('播放位置')).toBeTruthy()

    await user.keyboard('[Space]')
    expect(screen.queryByText('停止')).toBeNull()
  })

  it('applies manual tap BPM to the selected asset and synchronizes tags', async () => {
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [{ name: 'Dust Loop 096.wav', path: 'D:/Samples/Dust Loop 096.wav', folderPath: 'Samples' }],
    }
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '导入文件夹' }))
    await waitFor(() => expect(screen.getByRole('button', { name: '选择 Dust Loop 096.wav' })).toBeTruthy())

    vi.useFakeTimers()
    const tapButton = screen.getByRole('button', { name: '点击测拍' })
    fireEvent.click(tapButton)
    act(() => {
      vi.advanceTimersByTime(500)
    })
    fireEvent.click(tapButton)
    act(() => {
      vi.advanceTimersByTime(500)
    })
    fireEvent.click(tapButton)

    expect((screen.getByLabelText('BPM') as HTMLInputElement).value).toBe('120')
    expect((screen.getByLabelText('标签') as HTMLInputElement).value).toContain('bpm:120')
  })

  it('imports a folder through the desktop folder picker bridge', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [
        {
          name: 'Kick 128.wav',
          path: 'D:/Samples/Drums/Kick 128.wav',
          folderPath: 'Drums',
        },
        {
          name: 'Pad Loop.mp3',
          path: 'D:/Samples/Synth/Pad Loop.mp3',
          folderPath: 'Synth',
        },
      ],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))

    expect(await screen.findByRole('button', { name: '选择 Kick 128.wav' })).toBeTruthy()
    expect(screen.getByText('2 个文件')).toBeTruthy()
    expect((screen.getByLabelText('BPM') as HTMLInputElement).value).toBe('')
    expect((screen.getByLabelText('标签') as HTMLInputElement).value).not.toContain('bpm:128')
  })

  it('opens the V1 menu model and imports individual files from the File menu', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
        selectFiles: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [],
      selectFiles: async () => [
        {
          name: 'Solo Hit.wav',
          path: 'D:/OneShots/Solo Hit.wav',
          folderPath: 'OneShots',
        },
      ],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '文件' }))

    expect(screen.getByRole('menu', { name: '文件菜单' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: '扫描当前库' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: '扫描所有库' })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: '快速扫描' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: '完整扫描' })).toBeNull()
    expect(screen.getByRole('menuitem', { name: '导出字段选择规划中' }).hasAttribute('disabled')).toBe(true)

    await user.click(screen.getByRole('menuitem', { name: '导入文件' }))

    expect(await screen.findByRole('button', { name: '选择 Solo Hit.wav' })).toBeTruthy()
    expect(screen.getByText('已导入 1 个音频文件')).toBeTruthy()
    expect(screen.getByRole('button', { name: '扫描库' })).toBeTruthy()
  })

  it('scans the current library from the toolbar and all libraries from the File menu', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: '扫描库' }))
    expect(screen.getByText('扫描库完成：没有需要更新的封面或作曲家信息')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: '文件' }))
    await user.click(screen.getByRole('menuitem', { name: '扫描所有库' }))

    expect(screen.getByText('扫描库完成：没有需要更新的封面或作曲家信息')).toBeTruthy()
  })

  it('manages libraries from the File menu and shows the active library name', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<App />)

    await user.click(screen.getByRole('button', { name: '文件' }))
    await user.click(screen.getByRole('menuitem', { name: '库' }))

    const libraryDialog = screen.getByRole('dialog', { name: '库管理' })
    expect(libraryDialog).toBeTruthy()
    expect(within(libraryDialog).getByText('Library')).toBeTruthy()

    await user.type(screen.getByLabelText('新建库名称'), 'Trailer')
    await user.click(screen.getByRole('button', { name: '新建库' }))

    expect(screen.getByRole('heading', { name: 'Trailer' })).toBeTruthy()
    expect(screen.getByText('已创建库：Trailer')).toBeTruthy()

    await user.click(within(within(libraryDialog).getAllByRole('listitem')[0]).getByRole('button', { name: '选择' }))
    expect(screen.getByRole('heading', { name: 'Library' })).toBeTruthy()

    await user.click(within(within(libraryDialog).getAllByRole('listitem')[1]).getByRole('button', { name: '删除' }))

    expect(confirm).toHaveBeenCalled()
    expect(screen.queryByText('Trailer')).toBeNull()
  })

  it('keeps user-created custom tags scoped to the selected library', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText('新建自定义标签'), 'combat')
    await user.click(screen.getByRole('button', { name: '创建标签' }))
    expect(screen.getByRole('button', { name: '筛选自定义标签 combat' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: '文件' }))
    await user.click(screen.getByRole('menuitem', { name: '库' }))
    const libraryDialog = screen.getByRole('dialog', { name: '库管理' })

    await user.type(screen.getByLabelText('新建库名称'), 'Trailer')
    await user.click(screen.getByRole('button', { name: '新建库' }))

    expect(screen.getByRole('heading', { name: 'Trailer' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '筛选自定义标签 combat' })).toBeNull()

    await user.type(screen.getByLabelText('新建自定义标签'), 'trailer')
    await user.click(screen.getByRole('button', { name: '创建标签' }))
    expect(screen.getByRole('button', { name: '筛选自定义标签 trailer' })).toBeTruthy()

    await user.click(within(within(libraryDialog).getAllByRole('listitem')[0]).getByRole('button', { name: '选择' }))

    expect(screen.getByRole('heading', { name: 'Library' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '筛选自定义标签 combat' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '筛选自定义标签 trailer' })).toBeNull()
  })

  it('rescans the current library root and adds new files while preserving existing tags', async () => {
    const user = userEvent.setup()
    const scanFolders = vi.fn(async () => [
      {
        importRootPath: 'D:/Samples',
        name: 'Alpha.wav',
        path: 'D:/Samples/Alpha.wav',
        folderPath: 'Samples',
      },
      {
        importRootPath: 'D:/Samples',
        name: 'Beta.wav',
        path: 'D:/Samples/Beta.wav',
        folderPath: 'Samples',
      },
    ])
    ;(window as unknown as {
      audioLibrary: {
        scanFolders: typeof scanFolders
        selectFolder: () => Promise<Array<{ importRootPath?: string; name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      scanFolders,
      selectFolder: async () => [
        {
          importRootPath: 'D:/Samples',
          name: 'Alpha.wav',
          path: 'D:/Samples/Alpha.wav',
          folderPath: 'Samples',
        },
      ],
    }

    render(<App />)

    await user.type(screen.getByLabelText('新建自定义标签'), 'combat')
    await user.click(screen.getByRole('button', { name: '创建标签' }))
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))
    await user.click(screen.getByRole('button', { name: '元数据自定义标签 combat' }))
    await user.click(screen.getByRole('button', { name: '写入标签' }))

    await user.click(screen.getByRole('button', { name: '扫描库' }))

    expect(scanFolders).toHaveBeenCalledWith(['D:/Samples'])
    expect(await screen.findByRole('button', { name: '选择 Beta.wav' })).toBeTruthy()

    const table = screen.getByRole('table', { name: '音频列表' })
    expect(within(table).getByText('combat')).toBeTruthy()
  })

  it('undoes and redoes committed metadata changes from the Edit menu', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [{ name: 'Undo Cue.wav', path: 'D:/Samples/Undo Cue.wav', folderPath: 'Samples' }],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))
    await user.click(screen.getByRole('button', { name: '表格设置 Undo Cue.wav 5 星' }))

    expect(screen.getByRole('button', { name: '表格设置 Undo Cue.wav 5 星' }).className).toContain('selected')

    await user.click(screen.getByRole('button', { name: '编辑' }))
    await user.click(screen.getByRole('menuitem', { name: '撤销Ctrl+Z' }))

    expect(screen.getByRole('button', { name: '表格设置 Undo Cue.wav 5 星' }).className).not.toContain('selected')

    await user.click(screen.getByRole('button', { name: '编辑' }))
    await user.click(screen.getByRole('menuitem', { name: '重做Ctrl+Shift+Z' }))

    expect(screen.getByRole('button', { name: '表格设置 Undo Cue.wav 5 星' }).className).toContain('selected')
  })

  it('enables playback auto play and loop modes from the Playback menu', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: '播放' }))
    await user.click(screen.getByRole('menuitemcheckbox', { name: '自动播放' }))

    await user.click(screen.getByRole('button', { name: '播放' }))
    expect(screen.getByRole('menuitemcheckbox', { name: '自动播放' }).getAttribute('aria-checked')).toBe('true')
    await user.click(screen.getByRole('menuitemcheckbox', { name: '单曲' }))

    await user.click(screen.getByRole('button', { name: '播放' }))
    expect(screen.getByRole('menuitemcheckbox', { name: '单曲' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('menuitemcheckbox', { name: '区域' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('menuitemcheckbox', { name: '列表' }).getAttribute('aria-checked')).toBe('false')
  })

  it('opens a row context menu and locates the selected asset in Explorer', async () => {
    const user = userEvent.setup()
    const locateFile = vi.fn(async () => true)
    ;(window as unknown as {
      audioLibrary: {
        locateFile: typeof locateFile
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      locateFile,
      selectFolder: async () => [{ name: 'Locate Cue.wav', path: 'D:/Samples/Locate Cue.wav', folderPath: 'Samples' }],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))

    const row = screen.getByRole('button', { name: '选择 Locate Cue.wav' }).closest('tr') as HTMLTableRowElement
    fireEvent.contextMenu(row, { clientX: 240, clientY: 180 })

    await user.click(screen.getByRole('menuitem', { name: '定位到文件资源管理器' }))

    expect(locateFile).toHaveBeenCalledWith('D:/Samples/Locate Cue.wav')
    expect(await screen.findByText('已定位：Locate Cue.wav')).toBeTruthy()
  })

  it('starts playback after selecting a list item when auto play is enabled', async () => {
    const user = userEvent.setup()
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:auto-play-audio')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ fileUrl?: string; name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [
        { fileUrl: 'file:///D:/Samples/Alpha.wav', name: 'Alpha.wav', path: 'D:/Samples/Alpha.wav', folderPath: 'Samples' },
        { fileUrl: 'file:///D:/Samples/Beta.wav', name: 'Beta.wav', path: 'D:/Samples/Beta.wav', folderPath: 'Samples' },
      ],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))
    await user.click(screen.getByRole('button', { name: '播放' }))
    await user.click(screen.getByRole('menuitemcheckbox', { name: '自动播放' }))
    await user.click(screen.getByRole('button', { name: '选择 Beta.wav' }))

    await waitFor(() => expect(play).toHaveBeenCalled())
  })

  it('uses the View menu for panel and column visibility', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: '视图' }))
    await user.click(screen.getByRole('menuitemcheckbox', { name: '文件树' }))

    expect(screen.queryByRole('heading', { name: '文件夹' })).toBeNull()

    await user.click(screen.getByRole('button', { name: '视图' }))
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'BPM' }))

    expect(screen.queryByRole('columnheader', { name: 'BPM' })).toBeNull()
  })

  it('offers resize handles for all metadata columns', async () => {
    render(<App />)

    expect(screen.getByRole('separator', { name: '调整封面列宽' })).toBeTruthy()
    expect(screen.getByRole('separator', { name: '调整名称列宽' })).toBeTruthy()
    expect(screen.getByRole('separator', { name: '调整BPM列宽' })).toBeTruthy()
    expect(screen.getByRole('separator', { name: '调整调性列宽' })).toBeTruthy()
    expect(screen.getByRole('separator', { name: '调整作曲家列宽' })).toBeTruthy()
    expect(screen.getByRole('separator', { name: '调整标签列宽' })).toBeTruthy()
    expect(screen.getByRole('separator', { name: '调整功能列宽' })).toBeTruthy()
    expect(screen.getByRole('separator', { name: '调整风格列宽' })).toBeTruthy()
    expect(screen.getByRole('separator', { name: '调整推荐列宽' })).toBeTruthy()
    expect(screen.getByRole('separator', { name: '调整长度列宽' })).toBeTruthy()
  })

  it('sorts the audio table by rating from the recommendation header', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () => [
        { name: 'Alpha.wav', path: 'D:/Samples/Alpha.wav', folderPath: 'Samples' },
        { name: 'Zulu.wav', path: 'D:/Samples/Zulu.wav', folderPath: 'Samples' },
      ],
    }

    render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))
    await user.click(screen.getByRole('button', { name: '表格设置 Alpha.wav 1 星' }))
    await user.click(screen.getByRole('button', { name: '表格设置 Zulu.wav 5 星' }))

    const table = screen.getByRole('table', { name: '音频列表' })
    await user.click(within(table).getByRole('button', { name: '推荐' }))

    expect(within(table).getAllByRole('row')[1].textContent).toContain('Zulu.wav')
    expect(within(table).getByRole('button', { name: '推荐' }).getAttribute('aria-pressed')).toBe('true')

    await user.click(within(table).getByRole('button', { name: '推荐' }))

    expect(within(table).getAllByRole('row')[1].textContent).toContain('Alpha.wav')
  })

  it('keeps the virtualized audio table mounted while scrolling large imports', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () =>
        Array.from({ length: 320 }, (_, index) => ({
          name: `Cue ${String(index + 1).padStart(3, '0')}.wav`,
          path: `D:/Samples/Cue ${String(index + 1).padStart(3, '0')}.wav`,
          folderPath: 'Samples',
        })),
    }

    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { container } = render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))

    const tableScroll = container.querySelector('.table-scroll') as HTMLDivElement
    Object.defineProperty(tableScroll, 'clientHeight', { configurable: true, value: 420 })
    Object.defineProperty(tableScroll, 'scrollTop', { configurable: true, value: 6800 })
    fireEvent.scroll(tableScroll)

    expect(screen.getByRole('table', { name: '音频列表' })).toBeTruthy()
    expect(await screen.findByRole('button', { name: '选择 Cue 189.wav' })).toBeTruthy()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('keeps virtualized search results visible after filtering from a deep scroll position', async () => {
    const user = userEvent.setup()
    ;(window as unknown as {
      audioLibrary: {
        selectFolder: () => Promise<Array<{ name: string; path: string; folderPath: string }>>
      }
    }).audioLibrary = {
      selectFolder: async () =>
        Array.from({ length: 900 }, (_, index) => {
          const isMatch = index < 300
          const name = `${isMatch ? 'Match' : 'Other'} Cue ${String(index + 1).padStart(3, '0')}.wav`
          return {
            name,
            path: `D:/Samples/${name}`,
            folderPath: 'Samples',
          }
        }),
    }

    const { container } = render(<App />)
    await user.click(screen.getByRole('button', { name: '导入文件夹' }))

    const tableScroll = container.querySelector('.table-scroll') as HTMLDivElement
    Object.defineProperty(tableScroll, 'clientHeight', { configurable: true, value: 420 })
    Object.defineProperty(tableScroll, 'scrollTop', { configurable: true, value: 28000 })
    fireEvent.scroll(tableScroll)
    await user.type(screen.getByLabelText('搜索素材'), 'Match')

    expect(await screen.findByRole('button', { name: '选择 Match Cue 300.wav' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '选择 Other Cue 900.wav' })).toBeNull()
  })

  it('keeps cut V1 features out of the top menus', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: '文件' }))
    expect(screen.queryByRole('menuitem', { name: 'Excel' })).toBeNull()

    await user.click(screen.getByRole('button', { name: '编辑' }))
    expect(screen.getByRole('menuitem', { name: '查找完全重复素材Hash' })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: /批量重命名/ })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: /指纹/ })).toBeNull()

    await user.click(screen.getByRole('button', { name: '播放' }))
    expect(screen.getByRole('menuitemcheckbox', { name: '自动播放' })).toBeTruthy()
    expect(screen.queryByText(/LUFS/)).toBeNull()

    expect(screen.queryByRole('button', { name: '窗口' })).toBeNull()

    await user.click(screen.getByRole('button', { name: '帮助' }))
    await user.click(screen.getByRole('menuitem', { name: '关于' }))
    expect(screen.getByText('GK Vault v1.0 · 作者：Gokou · 数据库版本：本地状态 1 · 许可证：ISC')).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: '检查更新规划中' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: '日志扫描 / 错误' })).toBeNull()
  })
})
