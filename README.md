# Baros — Hyperbaric Systems

An animated, easy-to-understand marketing & education website for a hyperbaric
oxygen chamber manufacturer. It explains a fairly technical subject — breathing
oxygen under pressure — in plain language, with interactive animations so a
first-time visitor can *see* how the therapy works.

> **Note:** *Baros* is a fictional brand built for demonstration. Copy is
> educational, not medical advice, and no real certifications are claimed.

## What's inside

- **Animated hero** — a chamber illustration with a live pressure gauge and a
  drifting oxygen-bubble particle field (HTML canvas).
- **Pressure Lab** *(the centerpiece)* — drag a pressure dial from 1.0 → 3.0 ATA
  and watch oxygen dissolve into blood plasma in real time. This makes
  **Henry's Law** visible: more pressure ⇒ more dissolved oxygen. Readouts show
  dissolved O₂ (vol%), the multiple vs. normal air, and an intuitive dive-depth
  equivalent.
- **Session walkthrough** — the four calm phases of a treatment.
- **Product range** — filterable cards from a compact single-seat monoplace to
  an 8-person clinical suite and a transportable emergency unit.
- **Standards, explained** — what ASME PVHO-1, EN 14931, ISO 13485, CE/EU MDR,
  FDA 510(k) and NFPA 99 each actually mean, in plain terms.
- **Applications**, an **engineering** section with count-up stats, an
  accordion **FAQ**, and a demo **contact** form.
- **Light & dark themes**, full **responsive** layout, scroll-reveal
  animations, and `prefers-reduced-motion` support throughout.

## How it's built

Plain HTML, CSS and vanilla JavaScript — **no build step and no dependencies**
required to run it.

```
index.html            # the site
assets/css/styles.css # design system, components, motion
assets/js/main.js     # all interactions (theme, reveals, pressure lab, …)
assets/favicon.svg
build.mjs             # optional: inlines everything into dist/index.html
dist/index.html       # generated single-file build (for easy sharing/preview)
```

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000   # then visit http://localhost:8000
```

The site loads its typefaces (Sora + IBM Plex) from Google Fonts when online and
falls back to a curated system stack offline.

To regenerate the self-contained preview:

```bash
node build.mjs   # writes dist/index.html
```

## Design notes

The visual language is drawn from the subject itself: deep water seen through an
acrylic viewport (a teal-biased dark ground), oxygen cyan as the accent, and an
amber gauge-needle for the instrument readouts. Numeric specs are set in a
monospace face so data lines up like a real instrument panel. As you scroll, the
palette *surfaces* from the dark "inside the chamber" hero into bright,
clinical porcelain sections.
