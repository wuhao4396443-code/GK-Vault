# TapBPM Design Spec

## Goal

Build a standalone Tap BPM tool that first runs as a polished web app and can later be packaged as a desktop app. Version 1 focuses on manual tapping with mouse clicks and keyboard input, not audio-file BPM analysis.

## Product Scope

The app measures music tempo from repeated user taps. It should feel fast, calm, and reliable enough for real music sorting or production work.

In scope for version 1:

- Large primary TAP area for mouse input.
- Spacebar support for keyboard tapping.
- Real-time BPM estimate.
- Tap count and measurement stability.
- Recent interval visualization.
- Reset, Undo, Half, and Double controls.
- Automatic session restart after a pause.
- Responsive layout for desktop and smaller screens.

Out of scope for version 1:

- Importing audio files.
- Automatic audio BPM detection.
- Saving song libraries or long-term history.
- Desktop packaging. The code should stay packaging-friendly for a later Tauri or Electron shell.

## BPM Calculation

Each tap stores a high-resolution timestamp from `performance.now()`. The app calculates intervals between consecutive taps and keeps a rolling window of recent valid intervals.

Default behavior:

- A pause longer than 2.5 seconds starts a new tap session.
- The first tap begins the session but does not produce a BPM.
- BPM appears after at least 3 taps.
- The displayed BPM is calculated from all intervals in the current continuous tap session.
- The recent 12 intervals are still shown visually, but they do not limit the BPM calculation.
- The displayed BPM is derived from the full-session filtered intervals, using a median-based outlier strategy.
- Outliers are ignored when an interval differs from the median interval by more than 18%.
- If filtering leaves fewer than 2 intervals, fall back to the unfiltered recent intervals.
- Stability is displayed as a percentage derived from interval consistency: lower spread around the median means higher stability.
- Undo removes the latest tap and recalculates.
- Reset clears the active session.
- Half and Double adjust the displayed interpretation without changing the recorded taps.

The algorithm should prefer stability over twitchy updates. A longer continuous tap session should become more accurate because earlier valid intervals continue contributing to the result. A single bad tap should not ruin the reading.

## UI Direction

The chosen visual direction is "professional recording studio":

- Light, quiet, durable interface.
- Large readable BPM value.
- Big tactile TAP button or surface.
- Subtle interval meter instead of flashy animations.
- Sparse controls with icons where useful.
- No landing page or marketing copy.
- The first screen is the usable tool.

Primary regions:

- Header: app name, Chinese title, and short Chinese session status.
- Main readout: BPM number, stability, tap count, and interval count in Chinese.
- Tap surface: the main Chinese click target, with pressed feedback.
- Utility controls: Chinese Reset, Undo, Half, Normal, and Double controls.
- Interval strip: compact bars showing recent tap timing consistency.

The desktop-app target viewport is 1000 x 600. The main interface should fit this size without horizontal or vertical scrolling so it can be packaged as a compact standalone utility window.

## Frontend Stack

Use a web-first stack:

- Vite
- React
- TypeScript
- Tailwind CSS
- lucide-react for icons

Do not install shadcn/ui for version 1. The tool is small enough that custom components will be simpler and cleaner. shadcn/ui can be added later if the app grows into settings dialogs, saved histories, or a larger desktop dashboard.

## Architecture

Keep the app small but separated by responsibility:

- `bpm` logic: pure functions for intervals, filtering, BPM, stability, and display adjustments.
- React state hook: manages tap timestamps, session timeout, undo/reset, and half/double mode.
- UI components: readout, tap pad, controls, and interval strip.
- Styling tokens: shared colors, spacing, radii, and shadows in Tailwind/CSS.

The BPM logic must be testable without rendering React.

## Testing

Use automated tests for the BPM calculation before implementation:

- Computes BPM from regular intervals.
- Requires enough taps before showing BPM.
- Ignores outlier intervals.
- Resets after a long pause.
- Undo removes the latest tap.
- Half and Double display modes return expected values.

Manual/browser verification:

- Mouse tapping updates BPM.
- Spacebar tapping works without scrolling the page.
- Reset and Undo behave correctly.
- Layout works on desktop and mobile widths.
- UI matches the professional recording studio direction.

## Later Desktop Packaging

After the web version is working, package as a desktop app. Tauri is preferred for a lightweight utility unless the app later needs Electron-specific capabilities.
