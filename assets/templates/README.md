# Fate Daily social templates — Midnight Imperial

Reusable 1080×1350 (4:5) templates for the four content series, in the
Midnight Imperial palette: `#140D20` background, `#D4AF67` gold,
`#E8DCC4` parchment, `#301B49` violet. Pirata One for short headings
only; body copy in clean serif.

| Series | HTML | Rendered PNG |
|---|---|---|
| When the Masters Disagree | `when-masters-disagree.html` | `when-masters-disagree.png` |
| From the Archives | `from-the-archives.html` | `from-the-archives.png` |
| Forgotten Astrology | `forgotten-astrology.html` | `forgotten-astrology.png` |
| Planetary Event | `planetary-event.html` | `planetary-event.png` |
| Avatar / profile emblem | — | `armillary-emblem-avatar.png` (1024×1024; also copied to `assets/armillary-emblem.png`) |

Shared styling: `templates.css`. Slots in the HTML are marked with
`data-slot` attributes and `{{DOUBLE_BRACE}}` placeholder text.

## Rendering PNGs

`python3 render_templates.py` (needs Pillow and the bundled
`fonts/PirataOne.ttf`). Sample copy lives in the `CONTENT` dict at the
top of the script — replace it per post, then re-run.

Rules that travel with every template:

- Every master row carries a source label (work, book/chapter).
- Archive passages must be verified against the named source before
  posting; label paraphrase as paraphrase. Never invent a quotation.
- Planetary-event dates, degrees and positions come from the computed
  chart code (`astro.js` / `shop.js` windows), never from memory.
- Sample copy in the renderer is illustrative layout copy, not a
  publish-ready reading.
