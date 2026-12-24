/** Mistakes that are put into the page on purpose, to see that the tools find them. The game itself is never changed. */

const MISTAKES = {
  /** Nobody hears the paper when a carton is opened. */
  silent: (code) => replaceAll(code, /"carton\.opened"(\(|:)/, '"carton.opened_"$1'),
  /** Something breaks whenever goods are poured. */
  error: (code) => replaceAll(code, /"slot\.poured"\((\w[^)]*)\) \{/, '"slot.poured"($1) { throw new Error("planted");'),
};

function replaceAll(code, what, by) {
  return code.replaceAll(new RegExp(what, 'g'), by);
}

/** An engine that takes another way to a root, and ends one digit beside it. Runs in the page. */
function anotherDigit() {
  const { sqrt } = Math;
  Math.sqrt = (x) => sqrt(x) * (1 + Number.EPSILON);
}

/** To be called before the page is loaded. */
export async function plant(page, name) {
  if (name === 'digit') {
    await page.addInitScript(anotherDigit);
    return;
  }
  const change = MISTAKES[name];
  if (!change) throw new Error(`There is no mistake called ${name}, only ${Object.keys(MISTAKES).join(', ')}, digit`);
  await page.route('**/*.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: change(await response.text()) });
  });
}
