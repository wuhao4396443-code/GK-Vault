# Audio Library MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the current single-purpose TapBPM interface into the first front-end milestone of a resizable audio library workstation with waveform auditioning, manual BPM/key metadata editing, and a piano reference helper.

**Architecture:** Keep this milestone entirely in React/Vite with in-memory sample data and pure helper functions. Separate domain logic (`src/features/library/libraryModel.ts`, `src/features/audio/audioMath.ts`, `src/features/piano/piano.ts`) from UI components so the later Tauri/SQLite/audio-worker layers can replace the data and playback backends without rewriting the interface.

**Tech Stack:** React, TypeScript, Vite, Vitest, Testing Library, Web Audio API, Tailwind/CSS.

---

## File Structure

- Create `src/features/library/types.ts` for `AudioAsset`, key, and playback types.
- Create `src/features/library/sampleLibrary.ts` for temporary sample rows and waveform peaks.
- Create `src/features/library/libraryModel.ts` and `src/features/library/libraryModel.test.ts` for pure state helpers.
- Create `src/features/audio/audioMath.ts` and `src/features/audio/audioMath.test.ts` for duration formatting and waveform click mapping.
- Create `src/features/piano/piano.ts` and `src/features/piano/piano.test.ts` for note/frequency helpers.
- Create `src/features/library/AudioLibraryApp.tsx` as the new app shell.
- Create `src/features/library/components/LibrarySidebar.tsx`.
- Create `src/features/library/components/AssetTable.tsx`.
- Create `src/features/library/components/WaveformPlayer.tsx`.
- Create `src/features/library/components/InspectorPanel.tsx`.
- Create `src/features/library/components/PianoKeyboard.tsx`.
- Modify `src/App.tsx` to render `AudioLibraryApp`.
- Replace the app-level CSS in `src/index.css` with resizable workstation styling while keeping reusable focus and button behavior.

## Task 1: Domain Model and Tests

**Files:**
- Create: `src/features/library/types.ts`
- Create: `src/features/library/libraryModel.ts`
- Create: `src/features/library/libraryModel.test.ts`

- [ ] **Step 1: Write failing library model tests**

Test code:

```ts
import { describe, expect, it } from 'vitest'
import type { AudioAsset } from './types'
import { getSelectedAsset, updateAssetMetadata } from './libraryModel'

const assets: AudioAsset[] = [
  {
    id: 'a',
    name: 'Dust Loop.wav',
    path: 'D:/Library/Loops/Dust Loop.wav',
    folderPath: 'Loops',
    durationSeconds: 12.4,
    bpm: 96,
    keyTonic: 'C',
    keyMode: 'minor',
    composer: 'Lin',
    tags: ['loop', 'dust'],
    sampleRate: 48000,
    channels: 2,
    waveformPeaks: [0.1, 0.4, 0.2],
  },
  {
    id: 'b',
    name: 'Impact.wav',
    path: 'D:/Library/Hits/Impact.wav',
    folderPath: 'Hits',
    durationSeconds: 3.1,
    bpm: null,
    keyTonic: null,
    keyMode: null,
    composer: '',
    tags: ['hit'],
    sampleRate: 96000,
    channels: 1,
    waveformPeaks: [0.9, 0.2],
  },
]

describe('library model', () => {
  it('gets the selected asset by id', () => {
    expect(getSelectedAsset(assets, 'b')?.name).toBe('Impact.wav')
  })

  it('falls back to the first asset when selected id is missing', () => {
    expect(getSelectedAsset(assets, 'missing')?.id).toBe('a')
  })

  it('updates metadata immutably', () => {
    const updated = updateAssetMetadata(assets, 'a', {
      bpm: 100,
      keyTonic: 'D',
      keyMode: 'major',
      composer: 'Chen',
      tags: ['loop', 'warm'],
    })

    expect(updated[0]).toMatchObject({
      bpm: 100,
      keyTonic: 'D',
      keyMode: 'major',
      composer: 'Chen',
      tags: ['loop', 'warm'],
    })
    expect(assets[0].bpm).toBe(96)
  })
})
```

- [ ] **Step 2: Verify tests fail**

Run: `npm test -- src/features/library/libraryModel.test.ts`

Expected: FAIL because files do not exist.

- [ ] **Step 3: Implement model types and helpers**

Create `types.ts` with `KeyTonic`, `KeyMode`, `AudioAsset`, and `AssetMetadataPatch`. Create `libraryModel.ts` with `getSelectedAsset()` and `updateAssetMetadata()`.

- [ ] **Step 4: Verify tests pass**

Run: `npm test -- src/features/library/libraryModel.test.ts`

Expected: PASS.

## Task 2: Audio Math and Piano Helpers

**Files:**
- Create: `src/features/audio/audioMath.ts`
- Create: `src/features/audio/audioMath.test.ts`
- Create: `src/features/piano/piano.ts`
- Create: `src/features/piano/piano.test.ts`

- [ ] **Step 1: Write failing tests**

Cover:

- `formatDuration(75.2)` returns `1:15`.
- `timeFromWaveformClick(250, 500, 120)` returns `60`.
- `formatKeyLabel('C', 'major')` returns `C Major`.
- `frequencyForPianoKey('A4')` returns `440`.
- `frequencyForPianoKey('C4')` is approximately `261.63`.

- [ ] **Step 2: Verify tests fail**

Run: `npm test -- src/features/audio/audioMath.test.ts src/features/piano/piano.test.ts`

Expected: FAIL because files do not exist.

- [ ] **Step 3: Implement helpers**

Implement pure helpers with no DOM dependency.

- [ ] **Step 4: Verify tests pass**

Run: `npm test -- src/features/audio/audioMath.test.ts src/features/piano/piano.test.ts`

Expected: PASS.

## Task 3: Workstation UI Shell

**Files:**
- Create: `src/features/library/sampleLibrary.ts`
- Create: `src/features/library/AudioLibraryApp.tsx`
- Create: `src/features/library/components/LibrarySidebar.tsx`
- Create: `src/features/library/components/AssetTable.tsx`
- Create: `src/features/library/components/InspectorPanel.tsx`
- Modify: `src/App.tsx`
- Modify: `src/index.css`
- Modify: `src/App.test.tsx`

- [ ] **Step 1: Update UI test for the new shell**

The app test should expect Chinese text: `素材库`, `文件夹`, `音频列表`, `波形预览`, `元数据`, `BPM`, `调性`, `作曲家`, `标签`.

- [ ] **Step 2: Verify UI test fails**

Run: `npm test -- src/App.test.tsx`

Expected: FAIL because the old TapBPM shell is still rendered.

- [ ] **Step 3: Implement shell and sample data**

Build a resizable layout with:

- left sidebar
- central table
- right inspector
- bottom waveform placeholder panel

Use sample audio assets and React state for selected row and metadata edits.

- [ ] **Step 4: Verify UI test passes**

Run: `npm test -- src/App.test.tsx`

Expected: PASS.

## Task 4: Waveform Click-to-Play Prototype

**Files:**
- Create: `src/features/library/components/WaveformPlayer.tsx`
- Create: `src/features/library/components/WaveformPlayer.test.tsx`
- Modify: `src/features/library/AudioLibraryApp.tsx`

- [ ] **Step 1: Write failing waveform tests**

The component test should render a waveform with known duration, click halfway across it, and assert visible current time changes to half duration and playing state is shown.

- [ ] **Step 2: Verify test fails**

Run: `npm test -- src/features/library/components/WaveformPlayer.test.tsx`

Expected: FAIL until the component handles pointer mapping.

- [ ] **Step 3: Implement waveform component**

Render bars from `waveformPeaks`. On click, compute ratio from element bounds and update `currentTime` and `isPlaying`.

- [ ] **Step 4: Verify test passes**

Run: `npm test -- src/features/library/components/WaveformPlayer.test.tsx`

Expected: PASS.

## Task 5: Manual Key and Piano Helper

**Files:**
- Create: `src/features/library/components/PianoKeyboard.tsx`
- Modify: `src/features/library/components/InspectorPanel.tsx`
- Modify: `src/features/library/AudioLibraryApp.tsx`

- [ ] **Step 1: Add piano/key UI**

Inspector contains tonic selector, mode selector, and a compact clickable piano keyboard. Piano clicks call Web Audio oscillator playback for the note frequency.

- [ ] **Step 2: Verify build**

Run: `npm run build`

Expected: PASS.

## Task 6: Final Verification

**Files:**
- No source changes unless verification finds issues.

- [ ] **Step 1: Run all checks**

Run:

```bash
npm test
npm run build
npm run lint
```

Expected: all pass.

- [ ] **Step 2: Browser QA**

Use the in-app browser first. Verify:

- app loads without framework overlay
- no console errors
- table row selection changes inspector
- waveform click updates playback/current time
- metadata edits update visible row/inspector
- piano note click does not crash
- layout adapts beyond the old 1000 x 600 fixed view

Expected: Browser QA passes.
