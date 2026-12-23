# Tabela

Our own alphabet, after the general tradition of hand-painted minibus and shop signs. Every outline is drawn by code in
`tools/font/`; none comes from another font. **Licence:** made for this project, CC0 1.0.

| File | CSS family | Use |
|---|---|---|
| `TabelaDisplay.woff2` | `Tabela Display` | Title, counter, price tags, road signs; 20 px and up |
| `TabelaText.woff2` | `Tabela Text` | Labels and descriptions; 16 px and up |

One weight each: use `font-weight: 400` (`bold` would be faked by the browser).

**Metrics** (1000 per em, both fonts): capitals and figures 750, small letters 562, ascent 970, descent 240, line 1.21.
At 16 px, capitals are 12 px and small letters 9 px high. Figures are tabular: 0.618 em (Display), 0.650 em (Text); figures
are not kerned with `,` or `.`, so a counter keeps its width.

**Characters:** A–Z a–z 0–9, Ç Ğ İ ı Ö Ş Ü and small letters, space, no-break space,
`. , ; : ! ? ' " ‘ ’ “ ” ( ) / \ + − - – — × ÷ % & # @ * = < > … · • ° → ←`, and the coin (our fare sign) at U+20AF: `"\u20AF"`.

**Good to know**

- Display redraws a letter or figure that repeats (`calt`), also across a comma: the zeros of 1,000,000 are three drawings.
  This and kerning work in canvas text if the whole string is drawn at once; letter spacing or bitmap text may lose them.
- Wait for `document.fonts.load('20px "Tabela Display"')` before drawing to a canvas.
- Turkish capitals: use `toLocaleUpperCase('tr')`, so that i becomes İ.
- Outlines are CFF without hints, so no system bends them.

**Build** (in `tools/font/`): `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`, then
`.venv/bin/python build.py && .venv/bin/python check.py && node specimen.cjs`. Shapes are in `letters.py`, the brush in
`brush.py`, spacing and kerning in `build.py`. Look closely with `nodes.py` + `svg.cjs`, and at proofs with `shot.cjs`.
