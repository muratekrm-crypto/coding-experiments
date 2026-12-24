/**
 * Goes through every paper and every screen twice: once with nothing but a mouse, once with nothing
 * but a keyboard. Then breaks the storage and looks at what is said about it.
 *   node tools/play.mjs bench/ui.play.mjs
 *   node tools/play.mjs bench/ui.play.mjs --lock grant
 */
export const options = { page: 'bench/ui.html', query: 'saves=real' };

export default async ({ gan, state, key, click, moveTo, moveBy, wheel, step, drag, run, page, expect, log, shot, text, loseLock }) => {
  const send = (type, value) => gan('send', { type, value });
  /** Waits in real time, because storage and promises know no other, and then lets papers land. */
  const settle = async (seconds = 0.35) => {
    await page.waitForTimeout(60);
    await step(seconds);
  };
  const until = async (what, test) => {
    for (let i = 0; i < 60; i++) {
      if (test(await state())) return;
      await settle(0.05);
    }
    expect(false, `${what}; it is ${JSON.stringify(await state())}`);
  };
  const says = async (words) => {
    for (let i = 0; i < 60; i++) {
      if ((await text()).replace(/\s+/g, ' ').includes(words)) return;
      await settle(0.05);
    }
    expect(false, `the page says “${words}”, but it says: ${await text()}`);
  };
  const marked = async (words) => expect((await state()).marked?.startsWith(words), `“${words}” is marked, not “${(await state()).marked}”`);
  /** Presses a key until something is marked, as somebody would who looks at the screen. */
  const go = async (code, words) => {
    for (let i = 0; i < 40; i++) {
      if ((await state()).marked?.startsWith(words)) return;
      await key(code);
    }
    expect(false, `${code} leads to “${words}”; it is at “${(await state()).marked}”`);
  };
  const show = async (name) => {
    await gan('cam', name);
    await settle();
  };
  const works = async () => {
    await send('work');
    await settle();
  };

  // ---- With the mouse ------------------------------------------------------------------------

  await gan('light', 'noon');
  await settle(0.5);
  await says('New game');
  await click('New game');
  await until('a new shop opens without a question, because the drawer is empty', ({ game, covered }) => game !== null && !covered);
  await works();
  await works();
  await show('questions');
  await click('Who looked');
  await until('a click asks', ({ happened }) => happened.at(-1) === 'answer "who"');

  await show('verdict');
  await click([0.58 * 1280, 0.5 * 720]);
  await settle();
  expect((await text()).includes('Belt of the alternator'), 'pointing at the belt writes its name on the card');
  await click('It needs setting right');
  await settle();
  await moveTo('Ask for more');
  await wheel(-100);
  await wheel(-100);
  await click('Ask for less');
  await settle();
  expect((await text()).includes('90'), 'two notches up and a click down make 90 out of 80');
  await click('Tear it off');
  await until('the card is torn off at once', ({ happened }) => happened.at(-1) === 'answer {"action":"adjust","price":90}');
  expect((await state()).heard.includes('stamp.down') && (await state()).heard.includes('paper.tear'), 'one hears the stamp and the paper');

  await show('verdict');
  await click([0.58 * 1280, 0.5 * 720]);
  await settle();
  await says('new 25 copied 12 used 5');
  await click('copied 12');
  await settle();
  await says('58 for you');
  await click('Tear it off');
  await until('whoever says which part it will be wants to put one in', ({ happened }) => happened.at(-1) === 'answer {"action":"replace","price":70,"grade":"copy"}');

  await show('sentences');
  await click('Something else');
  await until('a sentence is said', ({ happened }) => happened.at(-1) === 'answer "more"');
  await show('sentences-later');
  await click('I couldn’t find it');
  await until('it is the same as taking nothing', ({ happened }) => happened.at(-1) === 'answer "free"');
  await show('sentences-back');
  await click('Can you leave it');
  await until('that can be asked any time', ({ happened }) => happened.at(-1) === 'answer "tomorrow"');
  await show('sentences');
  await click('That was me');
  await settle();
  await says('point at the part');
  await click('Never mind');
  await settle();
  await says('Good as new.');
  await click('That was me');
  await settle();
  expect((await gan('hit', 'Say it')) === null, 'nobody can say it without saying what');
  await click([0.58 * 1280, 0.5 * 720]);
  await settle();
  await says('That was me. Belt of the alternator');
  expect(!(await state()).happened.includes('answer "own"'), 'pointing is not saying');
  await click('Say it');
  await until('now it is said', ({ happened }) => happened.at(-1) === 'answer "own"');

  await show('old');
  await click('Give them this: Belt of the alternator, from another car');
  await until('a hand is given something', ({ happened }) => happened.at(-1) === 'answer "box"');
  await show('old-bare');
  expect((await gan('hit', 'Give them this: Belt of the alternator, from')) !== null && !(await text()).includes('off this car'), 'the cloth is bare');
  await click('I’ve thrown it away');
  await until('nothing is an answer too', ({ happened }) => happened.at(-1) === 'answer "gone"');

  await show('week-a');
  await drag([[500, 300], [780, 300]], 0.3);
  await settle();
  await says('Turn it away');
  await click('Give it back');
  await until('it is his again', ({ happened }) => happened.at(-1) === 'given back');
  await show('week-a');
  await click([500, 300], { button: 'right' });
  await until('the right button gives it back as well', ({ happened }) => happened.at(-1) === 'given back');

  await show('heard');
  await step(1);
  expect((await gan('hit', 'Nod')) === null, 'somebody is still talking');
  while ((await gan('hit', 'Nod')) === null) await step(0.1);
  await step(0.3);
  expect((await text()).includes('took nothing for it'), 'what was said still lies there');
  await click('Nod');
  await until('a nod', ({ happened }) => happened.at(-1) === 'answer "nod"');
  await show('calendar');
  await click('Tear off');
  await until('the day is torn off', ({ happened }) => happened.at(-1) === 'answer true');
  await show('notebook');
  await click('Turn back');
  await until('the page turns back', ({ happened }) => happened.at(-1) === 'page 0');
  await click('People');
  await until('a label opens its pages', ({ happened }) => happened.at(-1) === 'page 4');
  await click('Shut');
  await settle();
  expect((await state()).marked === null, 'the notebook is shut');

  await show('tin');
  await click('Shut the tin');
  await until('the tin is shut', ({ happened }) => happened.at(-1) === 'the tin is shut');

  await show('comfort');
  const [low, high] = [await gan('hit', 'Field of view'), (await state()).controls.fov];
  await drag([[low.x, low.y], [low.x + 90, low.y]], 0.3);
  expect((await state()).controls.fov > high, 'the scale follows the mouse');
  await wheel(100);
  await click('Still paper');
  expect((await state()).settings.calm, 'papers keep still now');
  await click('Still paper');
  await click('Keys');
  await settle();
  await click('Lean in, step back: F');
  await step(0.1);
  await click([300, 300], { button: 'middle' });
  await settle();
  expect((await state()).keys.includes('Mouse1'), `a mouse button can be given to an action: ${(await state()).keys}`);
  await click('Reset to defaults');
  expect(!(await state()).keys.includes('Mouse1'), 'and taken away again');
  await click('Hang it back up');
  await settle();
  expect(!(await state()).covered, 'the settings are gone');

  // ---- With the keyboard ---------------------------------------------------------------------

  await show('title');
  await until('the title is there', ({ covered }) => covered);
  await key('ArrowDown');
  await go('ArrowDown', 'New game');
  await key('Enter');
  await says('A new one takes its place');
  await marked('Save the old one in Folder 1 first');
  await shot('question');
  await key('Enter');
  await until('the old game went into a folder and a new one began', ({ game, covered }) => game?.step === 0 && !covered);
  await works();
  await works();
  await key('Escape');
  await until('Escape stops the game', ({ covered }) => covered);
  await key('Escape');
  await until('and Escape goes on', ({ covered, happened }) => !covered && happened.at(-1) === 'resumed');
  await settle(1);
  await key('Escape');
  await settle();
  await says('your game is saved');
  await go('ArrowDown', 'Saved games');
  await key('Enter');
  await until('the drawer is open', ({ marked: at }) => at?.startsWith('Autosave') === true);
  await shot('drawer');
  await key('ArrowRight');
  await key('ArrowRight');
  await marked('Folder 2');
  await key('Enter');
  await marked('Save here');
  await key('Enter');
  await says('Saved.');
  await shot('kept');
  await go('ArrowUp', 'Folder');
  await go('ArrowLeft', 'Folder 1');
  await key('Enter');
  await go('ArrowDown', 'Delete');
  await key('Enter');
  await says('This can’t be undone');
  await go('ArrowDown', 'Keep it');
  await key('Enter');
  await settle();
  expect(!(await text()).includes('This can’t be undone'), 'nothing was thrown away');
  await go('ArrowUp', 'Load');
  await key('Enter');
  await says('You are in the middle of a game');
  await key('Escape');
  await settle();
  await go('ArrowDown', 'Copy as text');
  await run('navigator.clipboard.writeText = () => Promise.reject(new Error("not allowed"))');
  await key('Enter');
  await says('The text is selected');
  const copied = await run('return getSelection().toString() || document.activeElement.value.slice(document.activeElement.selectionStart, document.activeElement.selectionEnd)');
  expect(copied.length > 100, 'what the browser refuses to copy is marked on paper');
  await shot('copied');
  await key('Escape');
  await settle();
  await go('ArrowUp', 'Folder');
  await go('ArrowRight', 'Folder 3');
  await key('Enter');
  await go('ArrowDown', 'Paste a copied game');
  await key('Enter');
  await settle();
  await page.keyboard.insertText(copied.slice(0, -20));
  await shot('paste');
  await key('Tab');
  await go('Tab', 'Save it here');
  await key('Enter');
  await says('This is not a complete saved game');
  await run('document.querySelector("textarea").focus(); document.querySelector("textarea").select()');
  await page.keyboard.insertText(copied);
  await key('Tab');
  await go('Tab', 'Save it here');
  await key('Enter');
  await says('Saved in this folder.');
  await key('Escape');
  await settle();
  await go('ArrowDown', 'Settings');
  await key('Enter');
  await settle();
  await go('ArrowRight', 'Reading');
  await key('Enter');
  await go('ArrowDown', 'Size of the subtitles');
  await go('ArrowLeft', 'Subtitles');
  await key('Enter');
  expect((await state()).settings.subtitles === false, 'the tick is gone, which means no');
  await key('Enter');
  expect((await state()).settings.subtitles === true, 'and is back');
  await key('PageUp');
  await key('PageUp');
  await settle();
  await go('Tab', 'Lean in, step back: F');
  await key('Enter');
  await step(0.1);
  await key('KeyA');
  await settle();
  expect((await state()).keys.includes('KeyA'), 'F became A');
  await says('A is also on “Left” and “Round the car, left”');
  await shot('clash');
  await key('Backspace');
  await settle();
  expect(!(await state()).keys.includes('KeyA'), 'Backspace takes the label off');
  await key('Escape');
  await settle();
  await key('Escape');
  await until('back in the shop', ({ covered }) => !covered);

  await show('questions');
  await key('Digit2');
  await until('a number asks', ({ happened }) => happened.at(-1) === 'answer "who"');
  await show('verdict-filled');
  await go('ArrowUp', 'It needs a new one');
  await key('Enter');
  await go('ArrowDown', 'Ask for');
  await key('ArrowRight');
  await go('ArrowDown', 'Tear it off');
  await key('Enter');
  await until('the card is given away with the keyboard', ({ happened }) => happened.at(-1) === 'answer {"action":"replace","price":100,"grade":"original"}');
  await show('sentences');
  await key('ArrowDown');
  await key('ArrowRight');
  await marked('It’ll hold');
  await key('Enter');
  await until('said', ({ happened }) => happened.at(-1) === 'answer "holds"');
  await show('sentences');
  await go('ArrowDown', 'That was me');
  await key('ArrowRight');
  await marked('Can you leave it');
  await key('ArrowLeft');
  await key('Enter');
  await settle();
  await key('KeyQ');
  await settle();
  await says('Good as new.');
  await show('own-pointed');
  await go('ArrowDown', 'Say it');
  await key('Enter');
  await until('owned up without a mouse', ({ happened }) => happened.at(-1) === 'answer "own"');
  await show('verdict-filled');
  await go('ArrowUp', 'used 5');
  await key('Enter');
  await go('ArrowDown', 'Tear it off');
  await key('Enter');
  await until('another part without a mouse', ({ happened }) => happened.at(-1) === 'answer {"action":"replace","price":70,"grade":"used"}');
  await show('old');
  await key('ArrowDown');
  await key('ArrowRight');
  await key('ArrowRight');
  await marked('I’ve thrown it away');
  await key('ArrowLeft');
  await key('ArrowLeft');
  await key('Enter');
  await until('what lies on the cloth', ({ happened }) => happened.at(-1) === 'answer "cloth"');
  await show('week-b');
  await go('ArrowDown', 'Turn it to the light');
  await key('Enter');
  await settle();
  await marked('Turn it away');
  await key('ArrowLeft');
  await key('ArrowDown');
  await marked('Give it back');
  await key('Enter');
  await until('given back', ({ happened }) => happened.at(-1) === 'given back');
  await show('bill-owned');
  await says('together 130');
  await key('KeyQ');
  await settle();
  expect(!(await text()).includes('together'), 'the card is put away');
  await show('thanks');
  await step(20);
  await key('Enter');
  await marked('Nod');
  await key('ArrowRight');
  await marked('That was me');
  await key('Enter');
  await until('said on the way out', ({ happened }) => happened.at(-1) === 'answer "own"');
  await show('calendar');
  await key('ArrowDown');
  await key('Enter');
  await until('torn', ({ happened }) => happened.at(-1) === 'answer true');

  await show('tin');
  await key('KeyQ');
  await until('the key that puts things down shuts the tin', ({ happened }) => happened.at(-1) === 'the tin is shut');

  // ---- A shop that was never there before: hints ----------------------------------------------

  await show('nothing');
  await send('hint', 0.5);
  await settle(1);
  expect((await state()).hint === 'putdown', 'somebody who hesitates gets a drawing');
  await settle(10);
  await send('hint', 0.5);
  await settle(1);
  expect((await state()).hint === null, 'but only once');

  // ---- Storage that doesn't work ---------------------------------------------------------------

  for (const [wrong, code, words] of [['everything', 'blocked', 'doesn’t let the game save'], ['full', 'full', 'no room left'], ['silent', 'slow', '']]) {
    await send('break', null);
    await show('title');
    await until('the title', ({ covered }) => covered);
    await click('New game');
    await settle();
    if ((await text()).includes('takes its place')) await click('Delete it and begin');
    await until('a game', ({ game, covered }) => game !== null && !covered);
    await send('break', wrong);
    await works();
    if (words !== '') {
      await until(`${code} is said`, ({ notices }) => notices.includes(code));
      await says(words);
      await step(12);
      expect((await state()).notices.includes(code), 'it stays until it is read');
      await shot(`trouble-${code}`);
      await key('Escape');
      await settle();
      expect((await text()).split(words).length === 3, 'it is pinned to the shutter as well');
      await click('Got it');
      await settle();
      expect((await text()).split(words).length === 2, 'and stays there after it was read');
      await shot(`pinned-${code}`);
      expect(!(await text()).includes('your game is saved'), 'nobody is told that the game is saved');
      await go('ArrowDown', 'Close the shop');
      await key('Enter');
      await says('This game isn’t saved');
      await key('Escape');
      await settle();
      await send('break', null);
      await key('Escape');
      await settle();
      await works();
      await until('it says when saving works again', ({ trouble, notices }) => trouble === null && !notices.includes(code));
    }
  }
  // The last autosave may still be under way.
  await page.waitForTimeout(900);
  await send('forget');
  await send('break', 'silent');
  await show('drawer');
  await says('Can’t be read right now');
  await shot('stuck');
  await show('title');
  await until('the title comes also when the drawer sticks', ({ covered }) => covered);
  await click('New game');
  await says('nobody can see whether you have one');
  await click('Leave everything');
  await settle();
  expect((await state()).game === null, 'nothing began');
  await send('break', null);
  await send('spoil', ['auto', 'last']);
  await show('title');
  await until('the title', ({ covered }) => covered);
  await click('Continue');
  await until('the last good one is opened and says so', ({ game, notices }) => game !== null && notices.includes('spare'));
  await send('spoil', ['1', 'all']);
  await show('drawer');
  await says('Tea got into it');
  await shot('spoiled');

  // ---- The mouse held by the game ---------------------------------------------------------------

  await show('nothing');
  await step(0.2);
  await click([500, 300]);
  await settle();
  if (!(await state()).pointer.locked) {
    log('The mouse was not given to the game, so nothing was tried with it. See --lock grant');
    return;
  }
  await show('questions');
  await click([500, 300]);
  await step(0.3);
  await moveTo('Since when');
  await step(0.1);
  await marked('Since when');
  await shot('locked');
  await click();
  await until('a click with the held mouse asks', ({ happened }) => happened.at(-1) === 'answer "since"');
  await send('lean', false);
  await show('questions');
  const { turned } = await state();
  await moveBy(0, 40);
  await step(0.1);
  expect((await state()).own !== null && (await state()).turned === turned, 'while a question lies there the mouse moves on paper, not the head');
  await shot('walking');
  // No cursor leads to a slip while the mouse turns the head, so the key that answers it is typed on it.
  await show('notices');
  await step(0.5);
  await shot('slip-walking');
  const slips = (await state()).notices.length;
  for (const code of ['Enter', 'Backspace']) {
    const before = (await state()).notices.length;
    await key(code);
    await until(`${code} answers the newest slip`, ({ notices }) => notices.length === before - 1);
  }
  expect((await state()).notices.length === slips - 2, 'one slip for each key');
  await show('heard');
  await step(6.4);
  await shot('nod-walking');
  await key('Enter');
  await until('a nod while the hands do something else', ({ happened }) => happened.at(-1) === 'answer "nod"');
  await loseLock();
};
