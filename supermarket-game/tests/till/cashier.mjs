/**
 * Somebody behind the till with a real mouse and real keys, who reads what is written on the screen and does the next right
 * thing. `hand` comes from sitDown() in tests/game/driver.mjs and stands at the counter already.
 *
 *   const cashier = await createCashier(hand, { hasKeys: false });
 *   while (await cashier.move()) …      false: nothing to do at the moment
 */

/** From the largest piece to the smallest: cents, and the key it lies behind. */
export const MONEY = [[5000, '0'], [2000, '9'], [1000, '8'], [500, '7'], [200, '6'], [100, '5'], [50, '4'], [20, '3'], [10, '2'], [5, '1']];

/**
 * `pause`: pictures between two movements. `hasKeys: false`: money is clicked where it lies, and handed over with a click, for
 * whoever plays with nothing but a cursor. `picture(isWrong)`: the key for what lies on the scale, from 1 on.
 */
export async function createCashier(hand, { pause = 14, hasKeys = true, picture = null } = {}) {
  const { page, width, height } = hand;
  await page.evaluate(prepare);
  const press = async (button = 'left') => {
    await page.mouse.down({ button });
    await hand.step(3);
    await page.mouse.up({ button });
    await hand.step(pause);
  };

  /** Moves the cursor to a compartment of the drawer. */
  async function goTo(piece) {
    for (let i = 0; i < 12; i++) {
      const [there] = await page.evaluate((cents) => __sc.player.things('money').filter(({ target }) => target.piece === cents), piece);
      if (there) {
        await hand.cursorTo(there);
        const target = (await hand.aim())?.target;
        if (target?.kind === 'money' && target.piece === piece) return;
      } else await hand.step(6); // the drawer is still coming out
    }
    throw new Error(`the cursor cannot point at ${piece} cents, only at ${JSON.stringify((await hand.aim())?.target ?? null)}`);
  }

  const give = async (cents, key) => {
    if (hasKeys) {
      await hand.key(`Digit${key}`);
      await hand.step(Math.round(pause / 2));
    } else {
      await goTo(cents);
      await press();
    }
  };
  const goOn = async () => {
    if (hasKeys) {
      await hand.key('Space');
      await hand.step(pause);
      return;
    }
    // Wherever there is no money under it.
    await hand.moveTo(width / 2, height * 0.3);
    await press();
  };

  const cashier = {
    /** What one can know who stands there: null if nobody is there to be served. */
    seen: () => page.evaluate(() => window.till.seen()),
    /** One sensible movement. `slips`: this one is wrong, as far as it can be. Returns what was done: false if there was nothing to do, 'slip' for a wrong one. */
    async move({ slips = false } = {}) {
      const seen = await cashier.seen();
      if (!seen) return false;
      const { stage, belt, text, unwanted } = seen;
      if (/ k?g\b/.test(text)) {
        await hand.key(`Digit${picture(slips)}`);
        await hand.step(pause);
        return slips ? 'slip' : true;
      }
      if (/Type the price/.test(text)) {
        // They are asked, and then it is typed as they say.
        await hand.key('Space');
        await hand.step(pause);
        return true;
      }
      if (stage === 'goods' && (belt > 0 || unwanted)) {
        await press();
        return true;
      }
      if (stage === 'cash') {
        let { missing } = seen;
        const pieces = MONEY.flatMap(([cents, key]) => {
          const count = Math.floor(missing / cents);
          missing -= count * cents;
          return Array.from({ length: count }, () => [cents, key]);
        });
        if (slips) pieces.pop();
        for (const [cents, key] of pieces) await give(cents, key);
        await goOn();
        return slips ? 'slip' : true;
      }
      if (stage === 'card') {
        await goOn();
        return true;
      }
      return false;
    },
  };
  return cashier;
}

/** Runs in the page. */
function prepare() {
  const now = () => Object.values(__sc.state().tills)[0];
  window.till = {
    ...window.till,
    /** The goods on the belt, and what is written on the screen. */
    seen() {
      const visit = now().visits.find(({ stage }) => stage !== 'goodbye');
      if (!visit) return null;
      const text = document.querySelector('.till-strip')?.innerText ?? '';
      const [due, inHand = 0] = [...text.matchAll(/ƒ(\d+)\.(\d\d)/g)].map(([, florins, cents]) => Number(florins) * 100 + Number(cents));
      return {
        stage: visit.stage, belt: now().belt.length, unwanted: visit.rung.some(({ unwanted }) => unwanted), text,
        missing: /exactly/.test(text) ? 0 : due - inHand, namesKeys: document.querySelector('.till-keys') !== null,
      };
    },
  };
}
