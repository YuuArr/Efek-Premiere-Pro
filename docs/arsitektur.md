# Architecture

Ketik Efek is a CEP 9 extension. It has two halves that cannot share code:

- **Panel** (`panel/`): HTML + JavaScript in Premiere's embedded Chromium 61. ES2017, no Node.js.
- **Host** (`host/`): ExtendScript (ES3) running inside Premiere. It is the only side that can touch the project.

The panel talks to the host with `CSInterface.evalScript` strings. Everything crosses that boundary as JSON text.

```mermaid
flowchart LR
  subgraph Panel["Panel (Chromium 61, ES2017)"]
    UI[main.js<br/>search box, sliders, settings]
    Cari[cari.js<br/>fuzzy search]
    Kat[katalog.js<br/>18 effects]
    Ren[rencana.js<br/>pure planner]
    Teks[gambarTeks.js<br/>canvas text to PNG]
    Jem[jembatan.js<br/>evalScript bridge]
  end
  subgraph Host["Host (ExtendScript, ES3)"]
    Kon[KE.konteks<br/>read selection and tracks]
    Jal[KE.jalankan<br/>step executor]
  end
  PP[(Premiere Pro DOM + QE DOM)]

  UI --> Cari --> Kat
  UI --> Teks
  UI -->|konteks| Jem --> Kon --> PP
  UI -->|effect, values, context| Ren
  Ren -->|list of steps| UI
  UI -->|steps| Jem --> Jal --> PP
```

## Flow of one effect

1. The user types; `cari.js` ranks catalogue entries (exact > prefix > contains > typo, then usage count).
2. On Enter, the panel asks the host for **context**: sequence size, fps, playhead, selected clips, occupied ranges per track, project folder.
3. Text effects render a PNG in the panel and send it to the host as base64.
4. `rencana.js` turns *(effect, slider values, context, style)* into a plain list of **steps**: `efek`, `nilai`, `kunci`, `kecepatan`, `bisukan`, `transisi`, `tulisPng`, `eksporFrame`, `sisip`.
5. The host executes steps in order through a whitelist (`KE.OPS`). It stops at the first failure and reports `Langkah N (op) gagal: …` plus how many undo steps were already made.

## Why the planner is pure

All decisions — which track is free, where the nearest cut is, keyframe times, the shake path — live in `rencana.js`, which has no Premiere dependency. It is tested in Node with plain objects. The host only executes steps, so the untestable part stays small.

## Testing

- `node --test` runs unit tests for every panel module.
- Host files are loaded into a Node `vm` context with a fake Premiere object model (`test/fakes/premiere.js`): sequences, tracks, components, keyframes, QE items, project bins and a disk-backed `File`.
- ESLint checks the panel as ES2017 and the host as ES3, so syntax that Premiere 2019 would reject fails CI.
- Some property names (marked `[uji]` in `rencana.js`) can only be confirmed in a real Premiere; `docs/uji-manual.md` lists them.

## Decisions

| Decision | Reason |
|----------|--------|
| No Node.js in the panel | `--enable-nodejs --mixed-context` made the CEP 9 panel crash and reload on the target PC. File I/O goes through ExtendScript instead. |
| Normalised coordinates (0–1) for Position and Anchor Point | That is what Premiere 2019's Motion component uses; pixels are converted with the sequence size. |
| Keyframe time = clip `inPoint` + offset | Component keyframes are in source-media time, not sequence time. |
| Text as PNG, not Essential Graphics | MOGRT text is not scriptable in Premiere 2019; a PNG keeps fonts and letter spacing exact. |
| JSON written by hand on the host | ExtendScript ES3 has no `JSON` object; `keJson` escapes non-ASCII to `\uXXXX`. |
| Op whitelist | A step name from the panel can never reach `constructor` or other prototype members. |
