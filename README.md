# Aurenqia — Hyperbaric Oxygen Systems

A luxury, minimalist marketing website for **Aurenqia**, a manufacturer of
hyperbaric oxygen chambers built to international standards — from compact
single-person systems to professional multi-person suites.

The design language is inspired by Apple / Mercedes-Benz: generous whitespace,
light-weight typography, a warm ivory + champagne-gold + oxygen-teal palette,
and restrained, meaningful motion. Complex hyperbaric concepts are explained
simply through animation rather than jargon.

## Highlights

- **Bilingual** — full English / Turkish toggle (top-right `EN / TR`), with the
  choice persisted in `localStorage`. All copy lives in one dictionary.
- **Animated & educational** — an animated "how it works" mechanism shows oxygen
  dissolving into plasma and reaching tissue; a breathing hero chamber; scroll
  reveals; a keyword marquee.
- **The collection** — six chambers, each with a bespoke SVG illustration:
  Vega H1, Sirius V1, Nova D2, Orion Q4, Orion Q4 XL, Olympos X12.
- **Accessible & responsive** — semantic HTML, keyboard-friendly, honours
  `prefers-reduced-motion`, and adapts from wide desktop to mobile.
- **Self-contained** — no build step, no external requests, no frameworks.
  Plain HTML, CSS and vanilla JS.

## Run locally

Any static file server works, e.g.:

```bash
python3 -m http.server 8099
# then open http://127.0.0.1:8099/
```

## Structure

```
index.html                 Page markup (data-i18n keys, inline hero/mechanism SVG)
assets/css/styles.css      Design system, layout, animations, responsive rules
assets/js/translations.js  EN / TR content dictionary
assets/js/app.js           Language toggle, scroll reveals, nav, mechanism, form
assets/img/                Favicon, three concept illustrations, six chamber models
```

## Content & medical note

Health information is adapted from the Aurenqia customer guide. The site is for
general information only — it is not diagnosis, treatment or personal medical
advice. Users with a health condition should consult a physician before a
session.

## Product photography

The chamber visuals are original vector illustrations, designed as a cohesive
family. To swap in real product photography, replace the corresponding file in
`assets/img/` (e.g. `model-vega.svg` → `model-vega.jpg`) and update the `src`
in the matching `.model__media` block in `index.html`.

## About section

The **About** section is intentionally left without company copy — a styled
placeholder is in place, ready for the brand story to be added later.
