/** One visit of a tool to the page: whatever goes wrong there ends in the list of problems, and the browser is closed. */
import { openGame } from './browser.mjs';

/** `options` as for openGame. Puts the game's own errors and the browser's complaints into `problems`; true if `work` got to its end. */
export async function visit(options, problems, work) {
  let game;
  try {
    game = await openGame(options);
    const { page } = game;
    // A part of the game that did not start leaves the rest running: every later message would only confuse.
    const missing = await page.evaluate(() => window.__sc.errors());
    if (missing.length > 0) throw new Error('The game did not start as a whole');
    await work(page);
    problems.push(...(await page.evaluate(() => window.__sc.errors())), ...game.problems);
    return true;
  } catch (error) {
    problems.push(error.message.split('\n    at ')[0]);
    if (game) problems.push(...(await game.page.evaluate(() => window.__sc?.errors() ?? []).catch(() => [])), ...game.problems);
    return false;
  } finally {
    await game?.close();
  }
}
