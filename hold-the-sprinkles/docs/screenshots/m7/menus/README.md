# M7 the photographs in the menus (job M7-29)

Taken from the test build, software rendering, with the clock held. The photographs are the game's own: its booth
(`src/render/photos.ts`) takes each from a model of the game as it runs, and no picture file is shipped (D515). Every
one of the 97 was opened at its full size and as it stands in its menu on 2026-12-23.

| File | What it shows | Looked for |
| --- | --- | --- |
| `the-97-photographs.jpg` | All of them on the menus' paper: 62 things for sale, 25 finds, ten for pages of the handbook | Each says at a glance what it is; no two alike; none cut at its edge; one light, one shadow |
| `locker-hands-1280x800-en.jpg` | The Supply Locker half an hour in, page Hands | A picture of its own on every row, a locked row's grey, the three upgrades of the tweezers told apart |
| `locker-paperwork-1280x800-en.jpg` | The same, page Paperwork | A certificate, an envelope, a watch, a happy tile: what is no tool has a picture too |
| `locker-crew-2560x1440-tr.jpg` | Page Crew in Turkish at 2560 x 1440 (here at 1600 x 900), four hours in | Sharp at the larger size; rows bought out still look bought out |
| `lostfound-1280x800-en.jpg` | The Lost & Found with 22 of 24 finds | A photograph on each tag |
| `handbook-1280x800-en.jpg` | The Employee Handbook, page 29 | A print pasted in, the words beside it |
| `before-locker-1280x800-en.jpg`, `before-lostfound-1280x800-en.jpg` | The two menus before the job | One flat icon for each group; words only |

Made again by `HTS_PHOTO_SHOTS=<folder> npx playwright test tests/e2e/photos.spec.ts` (every photograph as a file).
