// What the screenshot matrix takes (docs/SPEC.md, verification layer 7: "Screenshots at 1280 x 720, 1280 x 800,
// 1366 x 768, 1920 x 1080, 2560 x 1440 and 3440 x 1440, in English, Turkish and a pseudo-locale 40% longer, of every
// screen and of the fixture moments"; job M6-15). Plain data, no browser: tests/e2e/matrix.spec.ts takes each cell
// at every size in every language (and with the gamepad in use where `pad` says so), and
// tests/content/matrixcells.test.ts holds the list against the code, so that a screen, a card, an overlay, a
// settings tab or a fixture added later and not taken here fails a test.

/** How a cell is staged: the title and what opens from it; a shift two hours in at the Pass; the display at its fullest; a fixture; the ending; photo mode, three hours in; the trial shift (`&trial=1`); the second order, from its question to its receipt. */
export type CellGroup = 'title' | 'play' | 'hud' | 'fixture' | 'ending' | 'photo' | 'trial' | 'bagel-title' | 'bagel';

export interface Cell {
  /** Its name in the pictures' file names and in the report. */
  name: string;
  group: CellGroup;
  /** What the picture shows, in words (the README and the contact sheets' labels). */
  what: string;
  /**
   * What of the code it takes: `class:` an interface class (src/ui), `screen:` a screen the hooks open (ScreenName),
   * `overlay:` a card over play (OverlayMode), `tab:` a settings tab (SettingsTab), `fixture:` a fixture
   * (tools/balance/fixtures.ts).
   */
  covers: readonly string[];
  /** Taken again with the gamepad in use (its prompts, footers and focus ring), as well as with the keyboard and mouse. */
  pad: boolean;
  /** What it shows, for the text-size check and the focus. */
  root: string;
}

/** The fixture moments: the heads-up display and the world as each fixture the hooks load leaves them. */
export const FIXTURE_CELLS = ['5min', '30min', '2h', '3h', '4h', 'lastCall', 'last'] as const;

export const CELLS: readonly Cell[] = [
  // --- the title, and what opens from it ---
  // (the line under the menu that says what the graphics were set to shows only where the benchmark has run, which no
  // page of the tests does unasked: tests/e2e/quality.spec.ts asks, and lays it out in the three languages; job M7-8)
  { name: 'title', group: 'title', what: 'The title: the menu, the languages, three time cards (slot 1 holds a shift)', covers: ['class:TitleScreen'], pad: true, root: '.title-screen' },
  {
    name: 'title-dialog',
    group: 'title',
    what: 'A dialog over the title: clearing slot 1 asked first (keyboard and mouse); Import on the pad, which cannot open the file window',
    covers: ['class:Dialog'],
    pad: true,
    root: '.title-screen .dialog',
  },
  { name: 'settings-1', group: 'title', what: 'Settings over the title, the options tab', covers: ['class:SettingsScreen', 'screen:settings', 'tab:options'], pad: true, root: '.screen.settings' },
  { name: 'settings-2', group: 'title', what: 'Settings over the title, the controls tab (the bindings)', covers: ['class:BindingsPage', 'tab:controls'], pad: true, root: '.screen.settings' },
  { name: 'credits', group: 'title', what: 'The credits over the title', covers: ['class:CreditsScreen', 'screen:credits'], pad: true, root: '.screen.credits' },

  // --- in play: two hours into the reference shift, at the Pass ---
  { name: 'clockin', group: 'play', what: 'The clock-in card over the shift', covers: ['overlay:start'], pad: true, root: '.overlay' },
  { name: 'prompt', group: 'play', what: 'The click-to-resume prompt (the pointer lost)', covers: ['overlay:prompt'], pad: true, root: '.overlay' },
  { name: 'break', group: 'play', what: 'The break card (the pause menu)', covers: ['overlay:resume'], pad: true, root: '.overlay' },
  { name: 'break-settings', group: 'play', what: 'Settings opened over the break card', covers: [], pad: true, root: '.screen.settings' },
  { name: 'break-unsaved', group: 'play', what: 'The break card while the shift is not being saved (the disk is full)', covers: [], pad: true, root: '.overlay' },
  {
    name: 'leave-unsaved',
    group: 'play',
    what: 'The question asked before a shift that cannot be saved is left, once the shift has been exported (its longest form)',
    covers: ['class:AskScreen'],
    pad: true,
    root: '#ui > .dialog',
  },
  { name: 'placing', group: 'play', what: 'Placing a free inlet: the ghost on the glaze and the placement prompt', covers: [], pad: true, root: '.hud' },
  { name: 'catalog', group: 'play', what: 'The Supply Locker, its first page', covers: ['class:CatalogScreen', 'screen:catalog'], pad: true, root: '.screen.catalog' },
  { name: 'map', group: 'play', what: 'The map of the placemat', covers: ['class:MapScreen', 'screen:map'], pad: true, root: '.screen.map' },
  { name: 'tickets', group: 'play', what: 'The order tickets: the rail, the swaps and the spindle', covers: ['class:TicketsScreen', 'screen:tickets'], pad: true, root: '.screen.tickets' },
  { name: 'lostfound', group: 'play', what: 'Lost & Found', covers: ['class:LostFoundScreen', 'screen:lostfound'], pad: true, root: '.screen.lostfound' },
  { name: 'plaques', group: 'play', what: 'The commendations (plaques)', covers: ['class:PlaquesScreen', 'screen:plaques'], pad: true, root: '.screen.plaques' },
  { name: 'perks', group: 'play', what: 'The house rules (the perk board)', covers: ['class:PerksScreen', 'screen:perks'], pad: true, root: '.screen.perks' },
  { name: 'clock', group: 'play', what: 'The Time Clock', covers: ['class:TimeClockScreen', 'screen:clock'], pad: true, root: '.screen.timeclock' },
  { name: 'handbook', group: 'play', what: 'The Employee Handbook, its first page', covers: ['class:HandbookScreen', 'screen:handbook'], pad: true, root: '.screen.handbook' },
  { name: 'away', group: 'play', what: 'The away receipt after twenty hours away', covers: ['class:AwayReceipt', 'screen:away'], pad: true, root: '.screen.away' },

  // --- the heads-up display at its fullest (four hours in; tests/e2e/layoutkit.ts fullHud) ---
  {
    name: 'hud',
    group: 'hud',
    what: "The heads-up display at its fullest: every piece up with the longest words it can show, a plaque's card, a find's tag, the sales slip",
    covers: ['class:Hud', 'class:TicketRail', 'class:ForkGauge', 'class:PerfOverlay', 'class:FindCard', 'class:PlaqueCard', 'class:RollingCounter', 'class:HintLine'],
    pad: false,
    root: '.hud',
  },
  { name: 'hud-banner', group: 'hud', what: "The same with a milestone's banner under the counter", covers: ['class:Ceremonies'], pad: false, root: '.hud' },

  // --- the fixture moments ---
  ...FIXTURE_CELLS.map((f): Cell => ({ name: `fx-${f}`, group: 'fixture', what: `The fixture '${f}': the heads-up display and the world as it leaves them`, covers: [`fixture:${f}`], pad: false, root: '.hud' })),

  // --- the ending: the last sprinkle plucked, the bell rung, the receipt printed ---
  { name: 'ending', group: 'ending', what: "The ending's receipt as it prints after the bell", covers: ['class:EndingScreen', 'screen:ending'], pad: false, root: '.screen.ending' },
  { name: 'ending-credits', group: 'ending', what: "The ending's receipt rolled to its foot: the credits", covers: [], pad: false, root: '.screen.ending' },

  // --- photo mode, three hours in on the bare glaze (src/ui/photomode.ts) ---
  { name: 'photo', group: 'photo', what: 'Photo mode on foot: the display away, the bar at the foot', covers: ['class:PhotoScreen', 'screen:photo'], pad: true, root: '.photomode' },
  {
    name: 'photo-glazier',
    group: 'photo',
    what: "Photo mode at the Glazier's wheel, with the border on and a picture just taken: every button and the line over them (its longest form)",
    covers: [],
    pad: true,
    root: '.photomode',
  },

  // --- the trial shift (src/app/trial.ts; its own build, or a test page opened with `&trial=1`) ---
  { name: 'trial-title', group: 'trial', what: "The title of the trial build, with the line on its sign that says what it is (slot 1 holds a shift)", covers: ['class:TrialLine'], pad: true, root: '.title-screen' },
  { name: 'trial-over', group: 'trial', what: "The card at the trial shift's end, the world standing still behind it", covers: ['class:TrialCard', 'screen:trial'], pad: true, root: '.screen.trial' },
  {
    name: 'trial-over-unsaved',
    group: 'trial',
    what: 'The same while the shift cannot be saved (the disk is full), once it has been exported (its longest form)',
    covers: [],
    pad: true,
    root: '.screen.trial',
  },

  // --- the second order, "one everything bagel, hold everything" (src/content/plates.ts): where its words differ, and
  // where it is offered. The cells above are the donut's; these are the same screens with the longest of the bagel's. ---
  { name: 'bagel-title', group: 'bagel-title', what: 'The title with a finished donut in slot 1 and a bagel in slot 2: what each card says was ordered', covers: [], pad: true, root: '.title-screen' },
  { name: 'bagel-order', group: 'bagel-title', what: 'The first question before a Second Helping: another donut, or an everything bagel', covers: [], pad: true, root: '.title-screen .dialog' },
  { name: 'bagel-crew', group: 'bagel-title', what: 'The second question: with the crew, or with No Crew', covers: [], pad: true, root: '.title-screen .dialog' },
  { name: 'bagel-early', group: 'bagel', what: 'The bagel five minutes in: the heads-up display and the world', covers: [], pad: false, root: '.hud' },
  { name: 'bagel-late', group: 'bagel', what: 'The bagel three hours in, the colour orders on the rail', covers: [], pad: false, root: '.hud' },
  { name: 'bagel-map', group: 'bagel', what: 'The map of the bagel', covers: [], pad: false, root: '.screen.map' },
  { name: 'bagel-catalog', group: 'bagel', what: "The Supply Locker's first page, on the bagel", covers: [], pad: false, root: '.screen.catalog' },
  { name: 'bagel-handbook', group: 'bagel', what: "The Handbook's page of the job, with rule 4, on the bagel", covers: [], pad: false, root: '.screen.handbook' },
  { name: 'bagel-ending', group: 'bagel', what: "The ending's receipt of a bagel", covers: [], pad: false, root: '.screen.ending' },
];

/**
 * Interface classes the matrix does not take, with why: those that draw nothing of their own (each is drawn as part
 * of a cell above), and the one that shows only while the browser has lost the picture, which no page the matrix
 * stages ever does: the content test asks every exported class of src/ui to be covered by a cell or named here.
 */
export const NOT_DRAWN: Record<string, string> = {
  CounterMotion: "the counter's motion (numbers only): the counter is drawn by RollingCounter, in every cell with the display",
  MapFx:
    "lines and light drawn into the map's canvas only while a zone's news plays (its outline, its wipe): no text and no controls, nothing the matrix's checks read; pictured by tests/e2e/juice.spec.ts ('a zone certified ...', 'a zone finished ...'; merge of job M6-21)",
  BotLine:
    "which busbots are done with their blocks, and the words for them (no DOM of its own): the words go on HintLine's line, drawn in every cell with a hint up, and the longest hint the 'hud' cell draws is chosen from every hint.* key, these two among them; tested by tests/rules/botline.test.ts (job M6-25b)",
  PictureNote:
    "the card where the world was drawn while the browser has lost the WebGL context, which no page the matrix stages loses: tests/e2e/webgl.spec.ts loses it for real and checks the card's layout and text sizes in English, Turkish and the pseudo-locale at the smallest and the widest sizes, and pictures it; it checks there too the words the break card and the title then show, and the page without WebGL 2 in the three languages at both sizes (job M7-1)",
};

/** The languages of the matrix: the two the game ships, and the pseudo-locale 40% longer. */
export const MATRIX_LANGS = ['en', 'tr', 'pseudo'] as const;
export type MatrixLang = (typeof MATRIX_LANGS)[number];
