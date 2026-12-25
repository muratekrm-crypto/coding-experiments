/** One page of the game under control: slot, server, browser and the test handle, in this order. */
import { UsageError } from './args.mjs';
import { openBrowser } from './browser.mjs';
import { takeSlot } from './lock.mjs';
import { serve } from './serve.mjs';
import { holdStill, offspring } from './still.mjs';

/** Milliseconds a look at the page takes at most. When more have gone by, somebody had borrowed the slot and this program stood still. */
const LOOKS = 5000;

/** What the browser says when a page is left in the middle of a question. */
const GONE = /context was destroyed|because of a navigation/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** What a page answers that has no handle, like the room where one only listens. Time passes there as it does everywhere. */
const PLAIN = {
  step: (dt, n = 1) => sleep(dt * n * 1000),
  live: (dt, n = 1) => sleep(dt * n * 1000),
  draw: () => undefined,
  text: () => 'whatever you have made this page play. It has no words for it.',
};

/** Takes what `pageOptions` returns. `slot` is how it comes to its place among those who draw. */
export async function openPage({ page: path, query, dist, size, scale, full, lock, sound, timeout }, tool, slot = takeSlot) {
  const name = `${tool} ${path}${query ? `?${query}` : ''}`;
  let release = await slot(name);
  /** Lets the browser go on after a rest. */
  let goOn = null;
  const server = await serve({ dist });
  const { page, problems, leave, close } = await openBrowser({ size, scale, full, lock, sound, server });

  const params = new URLSearchParams(query);
  params.set('test', '1');
  const address = `${server.url}${path.replace(/^\//, '')}?${params}`;
  page.setDefaultTimeout(timeout * 1000);
  // Whoever comes back to the game through a door inside it still has to have a hold on it.
  await page.route((url) => url.href.startsWith(`${server.url}index.html`) && url.searchParams.get('test') !== '1', (route) => route.fulfill({ status: 302, headers: { location: address } }));

  /** Whether it has gone through a door to a page of its own, like the room where one only listens. */
  const elsewhere = () => new URL(page.url()).pathname !== new URL(address).pathname;

  /** Waits for the handle and for everything the page still loads. Stops at the first problem, and for a page that has no handle to offer. */
  async function ready() {
    let left = timeout * 1000;
    let last = Date.now();
    // Only noted, not awaited: a page that hangs has to be able to say what it hangs on.
    const watch = () => page.evaluate(() => {
      const watched = window;
      if (watched.__gan === undefined) return { state: 'no handle' };
      if (watched.__ganReady === undefined) {
        watched.__ganReady = { state: 'loading' };
        watched.__gan.ready.then(() => { watched.__ganReady.state = 'ready'; },
          (error) => { watched.__ganReady = { state: 'failed', why: error.message }; });
      }
      return { ...watched.__ganReady, waiting: watched.__gan.waiting() };
    }).catch((error) => {
      // It went through a door just now: the next look finds whatever is behind it.
      if (GONE.test(error.message)) return { state: 'no handle' };
      throw error;
    });
    for (;;) {
      const { state, why, waiting } = await watch();
      if (state === 'ready' || elsewhere()) return;
      if (state === 'failed') throw new Error(`${path} is not ready: ${why}`);
      if (problems.length > 0 && state === 'no handle') throw new Error(`${path} did not start`);
      const now = Date.now();
      left -= Math.min(now - last, LOOKS);
      last = now;
      if (left < 0) {
        throw new Error(state === 'no handle'
          ? `${path} has no window.__gan after ${timeout} s. Does it call installTestApi(loop)?`
          : `${path} is not ready after ${timeout} s, still waiting for ${waiting.join(', ')}`);
      }
      await sleep(30);
    }
  }

  /** Errors from inside the page without the machinery that carried the call there. */
  const readable = (error) => {
    const lines = server.locate(error.message).replace(/^page\.evaluate: (Error: )?/, '').split('\n');
    return new Error(lines.filter((line) => !/^\s+at .*(UtilityScript|eval at evaluate)/.test(line)).join('\n'));
  };

  const session = {
    page,
    problems,
    size,
    /** Whether every frame is drawn, or only those a picture is taken of. */
    drawing: true,
    async setDrawing(on) {
      session.drawing = on;
      await session.gan('draw', on);
    },

    /** Calls a function of `window.__gan`. */
    async gan(name, ...args) {
      for (let tries = 0; tries < 6; tries++) {
        const answer = await page.evaluate(([fn, given]) => {
          const { __gan: handle } = window;
          // A build from before 25 December only knows frames that follow each other without a breath.
          return handle === undefined ? null : Promise.resolve(handle[fn in handle || fn !== 'live' ? fn : 'step'](...given)).then((value) => [value]);
        }, [name, args]).catch((error) => {
          // It went through a door in the middle of the call.
          if (GONE.test(error.message)) return null;
          throw readable(error);
        });
        if (answer !== null) return answer[0];
        await page.waitForLoadState();
        await ready();
        if (elsewhere()) {
          if (PLAIN[name] === undefined) throw new Error(`Nobody can ask ${page.url()} for "${name}"`);
          return PLAIN[name](...args);
        }
        await page.evaluate((on) => window.__gan.draw(on), session.drawing);
      }
      throw new Error(`${page.url()} doesn't stay long enough to answer`);
    },

    /** Runs a piece of JavaScript in the page. `gan` is the handle; `await` and `return` work. */
    run(code) {
      return page.evaluate((source) => {
        const AsyncFunction = (async () => {}).constructor;
        return new AsyncFunction('gan', source)(window.__gan);
      }, code).catch((error) => { throw readable(error); });
    },

    async reload() {
      await leave(() => (elsewhere() ? page.goto(address) : page.reload()));
      await ready();
    },

    /** Waits for what a command has made the page load, like the picture in another quality. */
    async settled() {
      await page.evaluate(() => { window.__ganReady = undefined; });
      await ready();
    },

    /** The page as a player sees it. Waits until the browser has shown the last frame drawn. */
    async picture(file) {
      if (!session.drawing) {
        await session.gan('draw', true);
        await session.gan('step', 0);
      }
      await page.evaluate(() => new Promise((shown) => requestAnimationFrame(() => requestAnimationFrame(shown))));
      await page.screenshot({ path: file });
      if (!session.drawing) await session.gan('draw', false);
    },

    /**
     * For a page that waits for somebody to say what comes next: gives the slot back, and the browser
     * stands still. Nothing else of the session works before `wake` has come back.
     */
    rest() {
      goOn = holdStill(offspring(process.pid));
      release();
    },
    async wake() {
      release = await slot(name);
      goOn();
      goOn = null;
    },

    async close() {
      goOn?.();
      // An error in the last frame still needs a moment to arrive here.
      if (!page.isClosed()) await sleep(50);
      await close();
      await server.close();
      release();
    },
  };

  try {
    await page.goto(address);
    await ready();
  } catch (error) {
    await session.close();
    throw error;
  }
  return session;
}

/** Runs a tool to its end: help, readable errors, and exit code 1 for any problem in the page. */
export async function main(usage, work) {
  // `| head` stops listening early. The work and its exit code still count.
  process.stdout.on('error', (error) => {
    if (error.code !== 'EPIPE') throw error;
  });
  try {
    if (process.argv.slice(2).some((arg) => arg === '--help' || arg === '-h')) {
      console.log(usage);
      return;
    }
    const session = await work();
    if (session?.problems.length > 0) {
      console.error(`FAILED: ${session.problems.length} problem(s) in the page, listed above`);
      process.exitCode = 1;
    }
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`${error.message}\n\n${usage}`);
      process.exitCode = 2;
    } else {
      console.error(`FAILED: ${error.message}`);
      process.exitCode = 1;
    }
  } finally {
    // Vite and the browser may leave a handle open; everything that matters is written by now.
    process.exit();
  }
}
