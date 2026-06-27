# GK Vault Library Tags Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the GK Vault library view behavior, custom tag collections, classification tags, rating tags, search/filtering, and update the PRD.

**Architecture:** Keep the audio metadata rules in `src/features/library/libraryModel.ts`, shared options in `types.ts`, sample/import defaults in data helpers, and UI composition in existing library components. The top library title is derived from the current view: `Library` by default, or the selected custom tag text.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Testing Library, Electron bridge.

---

### Task 1: Metadata And Filtering Model

**Files:**
- Modify: `src/features/library/types.ts`
- Modify: `src/features/library/libraryModel.ts`
- Test: `src/features/library/libraryModel.test.ts`

- [ ] Add scene category, style category, rating, and library view types.
- [ ] Add filtering helpers for folder, selected custom tag collection, search, scene, style, and rating.
- [ ] Extend metadata tag synchronization to replace `scene:`, `style:`, and `rating:` tags.
- [ ] Verify with `npm test -- src/features/library/libraryModel.test.ts`.

### Task 2: Sample And Imported Assets

**Files:**
- Modify: `src/features/library/sampleLibrary.ts`
- Modify: `src/features/library/importFolder.ts`
- Test: `src/features/library/importFolder.test.ts`

- [ ] Populate sample assets with scene/style/rating metadata and album art placeholders.
- [ ] Ensure imported files initialize empty classifications and rating `0`.
- [ ] Verify import defaults with `npm test -- src/features/library/importFolder.test.ts`.

### Task 3: GK Vault App UI

**Files:**
- Modify: `src/features/library/AudioLibraryApp.tsx`
- Modify: `src/features/library/components/LibrarySidebar.tsx`
- Modify: `src/features/library/components/AssetTable.tsx`
- Modify: `src/features/library/components/InspectorPanel.tsx`
- Modify: `src/index.css`
- Test: `src/App.test.tsx`

- [ ] Render desktop-style GK Vault chrome with menu bar, search, import, scan cover, and write tags actions.
- [ ] Show `Library` as the default library collection title and selected custom tag text when a tag collection is active.
- [ ] Let users create/select custom tags from the sidebar.
- [ ] Remove visible path text from the audio table while keeping path in search and inspector details.
- [ ] Add sidebar filters and inspector editors for scene categories, style categories, and 0-5 star rating.
- [ ] Verify app behavior with `npm test -- src/App.test.tsx`.

### Task 4: PRD And Verification

**Files:**
- Modify: `prd.md`

- [ ] Document `Library` default collection title and custom tag collection behavior.
- [ ] Document implemented table/search/filter/inspector behavior.
- [ ] Run `npm test`, `npm run build`, and a visual browser smoke check.
