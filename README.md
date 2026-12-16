# Ketik Efek

**Type an effect name, press Enter.** A Premiere Pro 2019 panel that applies a set of recurring editing effects to the selected clip in one keystroke, then lets you tune them with sliders.

[![CI](https://github.com/YuuArr/Efek-Premiere-Pro/actions/workflows/ci.yml/badge.svg)](https://github.com/YuuArr/Efek-Premiere-Pro/actions/workflows/ci.yml)

![Demo](docs/demo.gif)

> `docs/demo.gif` is recorded with stock footage.

## The problem

Editing a narrated video essay means applying the same dozen effects hundreds of times: a warm grade, a slow zoom, a white flash at a cut, a quote on screen. In Premiere each one is several clicks deep — drag from the Effects panel, open Effect Controls, set keyframes by hand.

## The solution

A docked panel with one search box. Type `ken burns`, `flash` or even `slow motoin`, press Enter, and the effect is built on the selected clip: components added, keyframes placed, transitions put on the nearest cut, overlays dropped on a free track. Every change is one Premiere undo step, and the panel tells you how many to undo.

No AI and no network: it is a deterministic planner over Premiere's scripting API.

## Features

| Kind | Effects |
|------|---------|
| Colour | Warm-dim grade (Lumetri), desaturate, vignette, gradual blur |
| Texture | Grain (Noise or overlay clip), dust overlay with blend mode |
| Motion | Slow zoom, zoom to a point (3×3 grid), Ken Burns, shake at playhead |
| Time | Slow motion (skips stills), freeze frame with a name label |
| Transitions | White flash, dissolve, fade to black — placed on the nearest cut within 1 s |
| Text | Dramatic quote and chapter card, rendered to PNG with exact fonts |
| Audio | Mute the clip's linked audio |

Plus: typo-tolerant search ranked by usage, sliders that re-apply live, a style sheet (fonts, colour, durations, grade values) with JSON import/export, and diagnostic tools that dump what a given Premiere install exposes.

## How it works

```mermaid
flowchart LR
  P["Panel<br/>(Chromium 61, ES2017)"] -->|read context| H["Host<br/>(ExtendScript, ES3)"]
  P --> R["Planner<br/>(pure JS)"]
  R -->|list of steps| P
  P -->|execute steps| H
  H --> D[(Premiere DOM + QE DOM)]
```

The panel reads the sequence state from the host, a pure planner turns *effect + slider values + context* into a list of steps, and the host executes those steps through a whitelist. See [docs/arsitektur.md](docs/arsitektur.md).

## Engineering decisions

- **Pure planner, thin host.** Every decision (free track, nearest cut, keyframe times, the seeded shake path) lives in plain JavaScript tested in Node. The ExtendScript side only executes steps, so the code that can only run inside Premiere is small.
- **A fake Premiere for tests.** Host scripts run in a Node `vm` against a fake object model of sequences, tracks, components, keyframes, QE items and bins. 133 tests run in CI.
- **No Node.js in CEP.** Enabling Node in the CEP 9 panel crashed it on the target machine, so file writes go through ExtendScript and the panel stays a plain web page.
- **ES3 enforced by lint.** ESLint parses the host as ECMAScript 3, so syntax Premiere 2019 would reject fails CI, not the editor.
- **Normalised coordinates.** Motion Position and Anchor Point in Premiere 2019 are 0–1 values; the planner converts from sequence pixels and clamps zooms so no black edges show.
- **Text as PNG.** Essential Graphics text is not scriptable in 2019, so quotes and chapter cards are drawn on a canvas and imported, keeping fonts and letter spacing exact.

## Install

Requires **Premiere Pro 2019 (13.x) on Windows**.

1. Open the latest successful run under [Actions](https://github.com/YuuArr/Efek-Premiere-Pro/actions) and download the `ketik-efek` artifact.
2. Unzip it and double-click `pasang.bat`. It copies the extension to `%APPDATA%\Adobe\CEP\extensions\ketik-efek` and enables unsigned extensions for CEP 9.
3. Restart Premiere and open **Window → Extensions → Ketik Efek**.

To remove it, run `copot.bat`.

## Development

```bash
npm ci
npm run lint
npm test
```

Manual test checklist (Indonesian): [docs/uji-manual.md](docs/uji-manual.md).

## Limits

- Built and tested for Premiere Pro 2019 on Windows only. Later versions may work but are not tested.
- Some component property names depend on the Premiere build and UI language; they are marked `[uji]` in the code and confirmed with the built-in diagnostic tools.
- Text is a still image, so it cannot be edited as text inside Premiere afterwards.
- Overlay effects add new clips; re-applying them adds another copy (undo first).

## License

MIT
