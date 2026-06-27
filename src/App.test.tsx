import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

describe('App workstation shell', () => {
  afterEach(() => {
    cleanup()
    delete (window as unknown as { audioLibrary?: unknown }).audioLibrary
    delete (window as unknown as { appWindow?: unknown }).appWindow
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
    expect(within(folderTree).getByRole('treeitem', { name: /Synth 1/ })).toBeTruthy()

    await user.click(within(folderTree).getByRole('button', { name: '收起 Beds' }))
    expect(within(folderTree).queryByRole('treeitem', { name: /Synth 1/ })).toBeNull()

    await user.click(within(folderTree).getByRole('button', { name: '展开 Beds' }))
    await user.click(within(folderTree).getByRole('treeitem', { name: /Beds 2/ }))
    await user.keyboard('[Backspace]')

    expect(screen.getByText('0 个文件')).toBeTruthy()
    expect(within(folderTree).queryByRole('treeitem', { name: /Beds 2/ })).toBeNull()
  })

  it('creates selects and removes custom tag collections with Backspace', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText('新建自定义标签'), 'combat')
    await user.click(screen.getByRole('button', { name: '创建标签' }))

    expect(screen.getByRole('heading', { name: 'combat' })).toBeTruthy()
    expect(screen.getByText('0 个文件')).toBeTruthy()

    await user.keyboard('[Backspace]')

    expect(screen.getByRole('heading', { name: 'Library' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /combat/ })).toBeNull()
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

    await user.click(screen.getByRole('button', { name: '筛选功能 场景 / 探索' }))
    await user.click(screen.getByRole('button', { name: '筛选风格 氛围' }))
    await user.type(screen.getByLabelText('搜索素材'), 'dust 96')

    expect(screen.getByRole('button', { name: '选择 Dust Loop 096.wav' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '选择 Neon Bed 124.wav' })).toBeNull()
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
    vi.advanceTimersByTime(500)
    fireEvent.click(tapButton)
    vi.advanceTimersByTime(500)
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
})
