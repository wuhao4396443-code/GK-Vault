# Audio Library MVP Design Spec

## Goal

Expand TapBPM into a resizable local audio library workstation for music and sound assets. The first milestone focuses on the front-end workflow shell: browsing audio assets, previewing waveforms, click-to-play playback behavior, BPM review, manual key tagging, and tag/metadata editing.

## Product Direction

The app should feel closer to a compact Soundminer/Ableton Live style work tool than a single-purpose BPM tapper. It should prioritize dense scanning, fast auditioning, metadata editing, and later DAW transfer.

The current TapBPM screen remains useful as a BPM correction module, but it becomes one panel inside a broader audio asset manager.

## First Milestone Scope

In scope:

- Resizable desktop-style app layout.
- Left library tree with imported folder hierarchy placeholders.
- Central asset table with sortable metadata columns.
- Bottom waveform preview panel.
- Clicking any waveform position starts playback from that position.
- Visible playhead.
- Basic play/pause control.
- Manual BPM field and embedded TapBPM correction affordance.
- Manual key tagging with tonic selector and major/minor selector.
- Clickable piano keyboard helper using A4 = 440 Hz tuning.
- Tag editing, composer field, duration display, and file path display.
- In-memory sample data and front-end state model for the first implementation slice.

Out of scope for the first milestone:

- Real recursive folder scanning.
- SQLite persistence.
- Tauri desktop shell.
- Native drag-to-DAW transfer.
- Rendering selected audio regions into temporary files.
- Writing metadata back into audio files.
- Automatic key detection.
- Production BPM batch analysis.

These are deferred so the interaction model can be proven first.

## Later Desktop Milestones

Milestone 2 should introduce Tauri and local filesystem access:

- Import folder.
- Recursive audio scan.
- File metadata extraction.
- SQLite library database.
- Waveform peak cache.

Milestone 3 should add deeper audio operations:

- Automatic BPM batch analysis.
- Real audio playback from local files.
- Region selection and loop auditioning.
- Drag full file to DAW.
- Render selected region to a temporary file and drag that file to DAW.

Milestone 4 should add optional metadata write-back:

- Write safe metadata copies or backups.
- Export CSV.
- Later support ID3/BWF/iXML/XMP mapping presets if needed.

## App Layout

The UI is no longer fixed at 1000 x 600. It should adapt to available window size.

Preferred layout:

- Top bar: app name, search, import action, transport status.
- Left sidebar: folder tree, collections, tags.
- Center: asset table with dense rows.
- Right inspector: BPM, key, composer, tags, file info, piano helper.
- Bottom panel: waveform, playhead, playback controls, region controls.

The first milestone may use sample rows and simulated waveform peaks, but all visible controls should be interactive in local React state.

## Audio Preview Behavior

For milestone 1, waveform behavior is UI-true even if playback uses generated or placeholder audio:

- Clicking the waveform maps pointer x-position to a `currentTime` within the selected asset duration.
- The app enters playing state from that time.
- The playhead appears at the clicked position.
- Play/pause toggles playback state.
- Selecting a different asset updates waveform, metadata, and inspector fields.

Milestone 2 or 3 should replace the simulated playback with real decoded audio playback.

## Manual Key Tagging

Manual key tagging avoids unreliable automatic key detection for music with modulation, borrowed chords, or ambiguous tonal centers.

Controls:

- Tonic selector: C, C#, D, Eb, E, F, F#, G, Ab, A, Bb, B.
- Mode selector: Major, Minor.
- Optional display value: `C Major`, `A Minor`, etc.
- Piano helper: clickable piano keys using equal temperament with A4 = 440 Hz.

The piano helper should use Web Audio oscillator playback in milestone 1. It is an ear-reference tool, not a virtual instrument.

## Data Model

Audio assets should be represented with:

- `id`
- `name`
- `path`
- `folderPath`
- `durationSeconds`
- `bpm`
- `keyTonic`
- `keyMode`
- `composer`
- `tags`
- `sampleRate`
- `channels`
- `waveformPeaks`

Library state should track:

- selected asset id
- search query
- selected folder
- playback state
- current time
- selected region start/end, later

## Testing

Add tests before implementation for:

- Formatting duration.
- Formatting key label.
- Updating metadata immutably.
- Mapping waveform click x-coordinate to playback time.
- Piano note frequency calculation using A4 = 440 Hz.
- Selecting an asset updates selected asset state.

Rendered UI tests should confirm:

- Main audio library shell renders.
- Chinese labels are visible.
- Selecting a row updates the inspector.
- Waveform click updates playhead/playback state.

## Visual Direction

Use a professional desktop production-tool visual language:

- Dense but readable.
- Dark or neutral workbench surfaces may be used.
- Tables, sidebars, inspectors, and waveform panels should look like functional production software.
- Avoid marketing hero layouts.
- Avoid decorative cards and oversized empty spaces.
