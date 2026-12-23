# Bench pages

A bench page shows one thing alone, such as a material, a bolt or a gesture, so it can be judged and photographed without the whole game.

Any `bench/<name>.html` is one. Nothing has to be registered.

- `npm run dev`, then `/bench/<name>.html`
- `npm run build:bench` builds the game and every bench page into `dist-bench/`
- `npm run build` leaves them out

Start from this:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Bench: bolts</title>
    <link rel="icon" href="data:," />
  </head>
  <body style="margin: 0; background: #14110f">
    <canvas id="view"></canvas>
    <script type="module" src="./bolts.ts"></script>
  </body>
</html>
```

The script lives beside the page or in the folder of the feature, and uses `Loop` from `src/app/loop.ts`, so tools can advance it frame by frame.

**Files from `public/`.** `import.meta.env.BASE_URL` is `./` in a build, which means the folder of the *page* and is wrong for a page inside `bench/`. Code shared by the game and a bench finds `public/` like this in all three cases:

```ts
const publicRoot = import.meta.env.DEV ? '/' : new URL(/* @vite-ignore */ '..', import.meta.url).href;
fetch(`${publicRoot}assets/engine.wasm`);
```

It works because every script of a build lies in `js/`, beside `assets/`.

What only bench pages need goes into `public/bench/`: `npm run build` leaves that folder out of the game.
