/** The runs of the bots as one small picture: people, takings, cash and good name day by day, and what was new when. */

const [WIDTH, PANEL] = [1120, { width: 540, height: 190 }];
const PLOT = { left: 50, right: 14, top: 34, bottom: 22 };
const COLOURS = { careless: '#f47230', average: '#257de0', expert: '#00b894' };
const INK = { text: '#191919', quiet: '#666666', grid: '#e4e4e4' };

const mean = (list) => list.reduce((sum, value) => sum + value, 0) / Math.max(1, list.length);
const text = (x, y, words, more = '') => `<text x="${x}" y="${y}" ${more}>${words}</text>`;

/** Round numbers from nothing up to the highest value. */
function steps(least, most) {
  const span = Math.max(1e-9, most - Math.min(0, least));
  let ten = 1;
  while (ten > span / 3) ten /= 10;
  while (ten * 10 <= span / 3) ten *= 10;
  const size = [1, 2, 5, 10].map((times) => times * ten).find((step) => span / step <= 4) ?? span;
  const from = Math.floor(Math.min(0, least) / size);
  return Array.from({ length: Math.ceil(most / size) - from + 1 }, (_, i) => (from + i) * size);
}

/** One panel: a line for the mean of the seeds of each character, and a wash from the lowest to the highest. */
function panel(title, runs, days, value, goal) {
  const who = Object.keys(COLOURS).filter((id) => runs.some((run) => run.who === id));
  const rows = who.map((id) => ({
    id,
    points: days.flatMap((day) => {
      const values = runs.filter((run) => run.who === id).flatMap((run) => run.days.filter((record) => record.day === day).map(value));
      return values.length > 0 ? [{ day, middle: mean(values), low: Math.min(...values), high: Math.max(...values) }] : [];
    }),
  }));
  const all = rows.flatMap(({ points }) => points.flatMap(({ low, high }) => [low, high])).concat(goal ? days.map(goal) : []);
  const ticks = steps(Math.min(...all), Math.max(...all));
  const [low, high] = [ticks[0], ticks.at(-1)];
  const x = (day) => PLOT.left + ((day - days[0]) / Math.max(1, days.at(-1) - days[0])) * (PANEL.width - PLOT.left - PLOT.right);
  const y = (cents) => PANEL.height - PLOT.bottom - ((cents - low) / (high - low || 1)) * (PANEL.height - PLOT.top - PLOT.bottom);
  const line = (points) => points.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join('');
  const every = Math.max(1, Math.ceil(days.length / 14));
  return [
    text(0, 15, title, `font-weight="600" fill="${INK.text}"`),
    ...ticks.map((tick) => `<line x1="${PLOT.left}" x2="${PANEL.width - PLOT.right}" y1="${y(tick)}" y2="${y(tick)}" stroke="${INK.grid}"/>${text(PLOT.left - 8, y(tick) + 4, tick.toLocaleString('en'), 'text-anchor="end"')}`),
    ...days.filter((_, i) => i % every === 0).map((day) => text(x(day), PANEL.height - 5, day, 'text-anchor="middle"')),
    ...rows.map(({ id, points }) => `<path d="${line([...points.map(({ day, high: top }) => [x(day), y(top)]), ...points.toReversed().map(({ day, low: end }) => [x(day), y(end)])])}Z" fill="${COLOURS[id]}" opacity="0.1"/>`),
    goal ? `<path d="${line(days.map((day) => [x(day), y(goal(day))]))}" fill="none" stroke="${INK.quiet}" stroke-width="1.5" stroke-dasharray="6 4"/>` : '',
    ...rows.map(({ id, points }) => `<path d="${line(points.map(({ day, middle }) => [x(day), y(middle)]))}" fill="none" stroke="${COLOURS[id]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`),
    ...rows.map(({ id, points }) => (points.length > 0 ? `<circle cx="${x(points.at(-1).day)}" cy="${y(points.at(-1).middle)}" r="4" fill="${COLOURS[id]}" stroke="#fff" stroke-width="2"/>` : '')),
  ].join('');
}

/** One row for each character: a dot on every day on which something was new for the first of the seeds. */
function news(runs, days) {
  const x = (day) => 80 + ((day - days[0]) / Math.max(1, days.at(-1) - days[0])) * (WIDTH - 40 - 100);
  const who = Object.keys(COLOURS).filter((id) => runs.some((run) => run.who === id));
  const every = Math.max(1, Math.ceil(days.length / 28));
  return [
    text(0, 15, 'Something new: each dot is a day on which a line was offered or taken, or the first of its kind was bought (first seed)', `font-weight="600" fill="${INK.text}"`),
    ...who.map((id, row) => {
      const y = 38 + row * 20;
      const run = runs.find((candidate) => candidate.who === id);
      return [
        text(0, y + 4, id), `<line x1="80" x2="${WIDTH - 60}" y1="${y}" y2="${y}" stroke="${INK.grid}"/>`,
        ...run.days.filter(({ unlocks }) => unlocks.length > 0).map(({ day }) => `<circle cx="${x(day)}" cy="${y}" r="5" fill="${COLOURS[id]}" stroke="#fff" stroke-width="2"/>`),
      ].join('');
    }),
    ...days.filter((_, i) => i % every === 0).map((day) => text(x(day), 38 + who.length * 20, day, 'text-anchor="middle"')),
  ].join('');
}

/** `targetOn(day)` is what the design hopes for. */
export function drawChart(runs, targetOn, note) {
  const days = [...new Set(runs.flatMap((run) => run.days.map(({ day }) => day)))].toSorted((a, b) => a - b);
  const who = Object.keys(COLOURS).filter((id) => runs.some((run) => run.who === id));
  const panels = [
    panel('People a day', runs, days, ({ customers }) => customers, (day) => targetOn(day).customers),
    panel('Takings a day, ƒ', runs, days, ({ takings }) => takings / 100, (day) => targetOn(day).takings / 100),
    panel('Cash after the evening, ƒ', runs, days, ({ cash }) => cash / 100),
    panel('Good name, 0 to 100', runs, days, ({ name }) => name),
  ];
  const height = 56 + 2 * (PANEL.height + 14) + 60 + who.length * 20;
  const legend = who.map((id, i) => `<g transform="translate(${i * 100},0)"><rect y="-8" width="16" height="3" rx="1.5" fill="${COLOURS[id]}"/>${text(22, -2, id)}</g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" font-family="Arial, sans-serif" font-size="12" fill="${INK.quiet}">
    <rect width="${WIDTH}" height="${height}" fill="#fff"/>
    <g transform="translate(20,32)">${legend}<g transform="translate(${who.length * 100},0)"><line x2="24" y1="-6" y2="-6" stroke="${INK.quiet}" stroke-width="1.5" stroke-dasharray="6 4"/>${text(30, -2, `goal of design.md 9 &#160; · &#160; ${note}`)}</g></g>
    ${panels.map((body, i) => `<g transform="translate(${20 + (i % 2) * (PANEL.width + 0)},${50 + Math.floor(i / 2) * (PANEL.height + 14)})">${body}</g>`).join('')}
    <g transform="translate(20,${50 + 2 * (PANEL.height + 14)})">${news(runs, days)}</g>
  </svg>`;
}
