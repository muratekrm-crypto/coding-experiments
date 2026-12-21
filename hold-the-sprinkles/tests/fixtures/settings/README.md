# Settings written by earlier builds

Each file is what one earlier build stored in localStorage under its settings key (`hts.settings.v1`, the same
from M1 on), made by that build's own code: `make.mjs` takes the commit's `src/` out of git into a scratch folder,
opens its `SettingsStore` on an empty store, changes the same few settings through its `set()` (as its settings
screen did: language, hold or toggle, sensitivity, inversion, field of view, shake, reduced motion, text size,
colour-blind colours, two volumes, the podcast preset, pause on blur, and two actions rebound), and keeps what it wrote.

| File | Commit | Build |
| --- | --- | --- |
| `m1.json` | a6a83baf | M1 exit |
| `m2.json` | 58b413e0 | M2 exit |
| `m5.json` | 9bacd4ed | M5 exit |
| `m6-10.json` | 5040ffcf | the audio mix |
| `m6-22.json` | 778b73f1 | the last before the comfort controls |
| `m6-23.json` | 1328bbb7 | the comfort controls and rebinding |

`tests/rules/oldsettings.test.ts` loads each into valid settings in this build: every value is kept, but the
tilt-shift switch, which this build no longer has (the builds before M6-23 stored it).

```
node tests/fixtures/settings/make.mjs <scratch dir>     (from hold-the-sprinkles/)
```
