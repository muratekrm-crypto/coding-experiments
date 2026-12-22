// The graphics' Automatic (docs/SPEC.md: "Provide Low, Medium and High presets, choose one on first run from a
// two-second benchmark, and scale the resolution down automatically if frames run long"; job M7-8): the choosing
// and the scaling on machines made of numbers (src/platform/quality.ts), and when the glue measures, lets go and
// applies (src/app/autoquality.ts) on a page made of a few lists. tests/e2e/quality.spec.ts runs them in a browser.

import { describe, expect, it } from 'vitest';
import { AutoQuality, type Place } from '../../src/app/autoquality.ts';
import { Benchmark, QUALITY, QUALITY_KEY, QualityRecord, Scaler, deviceKey, isSoftware, median, type QualityChoice } from '../../src/platform/quality.ts';
import { DEFAULT_SETTINGS, type Settings } from '../../src/platform/settings.ts';
import type { PresetId } from '../../src/render/renderer.ts';

const VSYNC = 1000 / 60;

/** A machine: its script a frame, and each preset's picture at full resolution, milliseconds. */
interface Machine {
  script: number;
  medium: number;
  high: number;
}

/** Run the benchmark on a display at 60 Hz; `at` may change the machine as it goes. */
function bench(m: Machine, at: (ms: number) => Partial<Machine> = () => ({})): { result: QualityChoice; ms: number; drew: string[] } {
  const b = new Benchmark();
  const drew: string[] = [b.drawing];
  let ms = 0;
  while (!b.result && ms < 60_000) {
    const now = { ...m, ...at(ms) };
    const step = VSYNC * Math.ceil((now.script + now[b.drawing]) / VSYNC);
    ms += step;
    b.frame(step, () => ({ script: now.script, picture: now[b.drawing] }));
    if (drew[drew.length - 1] !== b.drawing) drew.push(b.drawing);
  }
  return { result: b.result!, ms, drew };
}

describe('the two-second benchmark', () => {
  it('chooses the best preset whose frame leaves half of a 60 Hz frame free, in about two seconds', () => {
    const cases: [Machine, QualityChoice][] = [
      [{ script: 1, medium: 2, high: 4 }, 'high'],
      [{ script: 1, medium: 5, high: 7.2 }, 'high'],
      [{ script: 1, medium: 5, high: 7.5 }, 'medium'],
      [{ script: 1, medium: 7, high: 30 }, 'medium'],
      [{ script: 1, medium: 7.5, high: 12 }, 'low'],
      [{ script: 2, medium: 25, high: 40 }, 'low'],
    ];
    for (const [m, want] of cases) {
      const r = bench(m);
      expect(r.result, JSON.stringify(m)).toBe(want);
      expect(r.ms, JSON.stringify(m)).toBeGreaterThan(1900);
      expect(r.ms, JSON.stringify(m)).toBeLessThan(2200);
    }
  });

  it('counts the script as well as the picture: a slow processor beside a quick graphics chip gets Low', () => {
    expect(bench({ script: 3.9, medium: 1, high: 1 }).result).toBe('high');
    expect(bench({ script: 4.1, medium: 1, high: 1 }).result).toBe('low');
  });

  it('does not take the first frames of a preset (its shaders compile) nor a few held up for its cost', () => {
    let n = 0;
    expect(bench({ script: 1, medium: 2, high: 4 }, (ms) => (ms < 250 || (ms > 1000 && ms < 1250) || ++n % 9 === 0 ? { medium: 40, high: 40 } : {})).result).toBe('high');
  });

  it('gives a graphics chip that wakes up slowly its second second', () => {
    expect(bench({ script: 1, medium: 4, high: 5 }, (ms) => (ms < 900 ? { medium: 12 } : {}))).toMatchObject({ result: 'medium', drew: ['medium'] });
  });

  it('gives up on a machine far too slow after two measures, rather than hold the page for seconds', () => {
    const r = bench({ script: 5, medium: 600, high: 700 });
    expect(r).toMatchObject({ result: 'low', drew: ['medium'] });
    expect(r.ms).toBeLessThan(6 * 620);
    expect(bench({ script: 1, medium: 6, high: 100 }).result).toBe('medium');
  });

  it('cut short, says what it can: Medium knowing nothing, then what has passed', () => {
    const b = new Benchmark();
    expect(b.soFar()).toBe('medium');
    const run = (ms: number, picture: number): void => {
      for (let t = 0; t < ms; t += VSYNC) b.frame(VSYNC, () => ({ script: 1, picture }));
    };
    run(600, 20);
    expect(b.soFar()).toBe('low');
    const c = new Benchmark();
    for (let t = 0; t < 1010; t += VSYNC) c.frame(VSYNC, () => ({ script: 1, picture: 2 }));
    expect([c.drawing, c.soFar()]).toEqual(['high', 'medium']);
    for (let t = 0; t < 500; t += VSYNC) c.frame(VSYNC, () => ({ script: 1, picture: 3 }));
    expect([c.result, c.soFar()]).toEqual([null, 'high']);
  });
});

/** Play on a machine whose picture costs `cost(second)` ms at full resolution; the changes of scale, [second, scale]. */
function play(sc: Scaler, secs: number, cost: (s: number) => number, opts: { script?: number; cap?: number; refresh?: number } = {}): [number, number][] {
  const script = opts.script ?? 2;
  const refresh = opts.refresh ?? VSYNC;
  const out: [number, number][] = [];
  for (let ms = 0; ms < secs * 1000; ) {
    const p = cost(ms / 1000) * (sc.scale / 100) ** 2;
    const step = Math.max(opts.cap ?? 0, refresh * Math.ceil((script + p) / refresh - 1e-9));
    ms += step;
    if (sc.frame(step, script) && sc.measured(p)) out.push([Math.round(ms / 100) / 10, sc.scale]);
  }
  return out;
}

describe('the resolution, scaled down when frames run long', () => {
  it('stays at full while frames keep to the display, and through one slow frame in five', () => {
    expect(play(new Scaler(), 120, () => 12)).toEqual([]);
    let n = 0;
    expect(play(new Scaler(), 120, () => (++n % 5 === 0 ? 60 : 8))).toEqual([]);
  });

  it('goes down within three seconds, no further than the measure says, and stays there', () => {
    const sc = new Scaler();
    const changes = play(sc, 300, () => 24);
    // 24 ms x 0.49 + 2 is under 14; at 80% it would be 17.4
    expect(changes).toEqual([[expect.any(Number), 70]]);
    expect(changes[0][0]).toBeLessThan(3);
  });

  it('stops at the floor however slow the machine', () => {
    const sc = new Scaler();
    expect(play(sc, 120, () => 400).map((c) => c[1])).toEqual([50]);
    expect(QUALITY.steps[QUALITY.steps.length - 1]).toBe(50);
  });

  it('comes back a step at a time when there is room, at least ten seconds apart', () => {
    const sc = new Scaler();
    const changes = play(sc, 120, (s) => (s < 20 ? 40 : 6));
    expect(changes.map((c) => c[1])).toEqual([50, 60, 70, 80, 90, 100]);
    for (let i = 2; i < changes.length; i++) expect(changes[i][0] - changes[i - 1][0]).toBeGreaterThanOrEqual(QUALITY.raiseAfterMs / 1000);
  });

  it('never goes to and fro on a steady view, whatever the machine', () => {
    for (let cost = 5; cost <= 120; cost += 0.5) {
      for (const script of [0.5, 2, 5, 9]) {
        const changes = play(new Scaler(), 200, () => cost, { script });
        // down only: a raise would mean it had gone too far
        expect(changes.length, `${cost} ms and ${script} ms: ${JSON.stringify(changes)}`).toBeLessThanOrEqual(2);
        for (let i = 1; i < changes.length; i++) expect(changes[i][1]).toBeLessThan(changes[i - 1][1]);
      }
    }
  });

  it('between a light view and a heavy one, turned to every twenty seconds, changes ever less often', () => {
    const changes = play(new Scaler(), 1800, (s) => (Math.floor(s / 20) % 2 === 0 ? 30 : 8));
    const inTen = (from: number): number => changes.filter(([s]) => s >= from && s < from + 600).length;
    expect(inTen(1200)).toBeLessThanOrEqual(8);
    expect(inTen(1200)).toBeLessThanOrEqual(inTen(0));
  });

  it('leaves it alone when it is not the picture: a display held to 30 frames, a slow script, a 50 Hz display', () => {
    expect(play(new Scaler(), 60, () => 5, { cap: 1000 / 30 })).toEqual([]);
    expect(play(new Scaler(), 60, () => 10, { script: 25 })).toEqual([]);
    expect(play(new Scaler(), 60, () => 15, { refresh: 20 })).toEqual([]);
    // and with room again a display held to 30 frames does not keep it down
    const sc = new Scaler();
    play(sc, 10, () => 40);
    play(sc, 90, () => 6, { cap: 1000 / 30 });
    expect(sc.scale).toBe(100);
  });

  it('forgets what it was judging, and keeps the scale; begins again at full only when told to', () => {
    const sc = new Scaler();
    play(sc, 10, () => 24);
    // forgotten once a second, no window is ever judged
    for (let i = 0; i < 20; i++) {
      for (let k = 0; k < 20; k++) expect(sc.frame(50, 2)).toBe(false);
      sc.forget();
    }
    expect(sc.scale).toBe(70);
    sc.reset();
    expect(sc.scale).toBe(100);
  });
});

describe('the device and what was chosen for it', () => {
  it("is the same device after an update of its driver or of the system, and another with another chip's name", () => {
    const mesa = (llvm: string, kernel: string): string => `ANGLE (AMD, AMD Custom GPU 0405 (radeonsi, vangogh, LLVM ${llvm}, DRM 3.54, ${kernel}), OpenGL 4.6)`;
    expect(deviceKey(mesa('15.0.7', '6.1.52-valve16-1'))).toBe(deviceKey(mesa('17.0.6', '6.5.0-valve22')));
    const d3d = (gpu: string, driver: string): string => `ANGLE (NVIDIA, NVIDIA GeForce ${gpu} Direct3D11 vs_5_0 ps_5_0, D3D11-${driver})`;
    expect(deviceKey(d3d('RTX 3060', '31.0.15.3623'))).toBe(deviceKey(d3d('RTX 3060', '32.0.15.6094')));
    expect(deviceKey(d3d('RTX 3060', '31.0.15.3623'))).not.toBe(deviceKey(d3d('RTX 4060', '31.0.15.3623')));
  });

  it('knows a software renderer by its name', () => {
    expect(['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'Microsoft Basic Render Driver'].map(isSoftware)).toEqual([true, true, true]);
    expect(isSoftware('Apple M1')).toBe(false);
  });

  it('keeps the choice for the device it was made for; anything else in its place is no choice', () => {
    const kv = new Map<string, string>();
    const store = { getItem: (k: string) => kv.get(k) ?? null, setItem: (k: string, v: string) => void kv.set(k, v) };
    const r = new QualityRecord(store);
    expect(r.get('a')).toBeNull();
    r.set('a', 'medium');
    expect([new QualityRecord(store).get('a'), new QualityRecord(store).get('b')]).toEqual(['medium', null]);
    for (const junk of ['{', 'null', '3', '{"device":"a","preset":"test"}']) {
      kv.set(QUALITY_KEY, junk);
      expect(new QualityRecord(store).get('a'), junk).toBeNull();
    }
    const none = new QualityRecord(null);
    none.set('a', 'low');
    expect(none.get('a')).toBeNull();
  });

  it('takes the middle of a list', () => {
    expect([median([]), median([3]), median([9, 1, 5]), median([4, 1, 3, 2])]).toEqual([0, 3, 5, 2]);
  });
});

/** The glue on a page of lists: a machine, a clock, and what reached the picture. */
class Page {
  readonly kv: Map<string, string>;
  settings: Settings = { ...DEFAULT_SETTINGS };
  machine: Machine & { low: number } = { script: 1, low: 1, medium: 3, high: 5 };
  lost = false;
  place: Place = 'title';
  staged = false;
  now = 1000;
  preset: PresetId = 'test';
  scale = 100;
  /** What was applied, and whether that was at the start of a frame. */
  readonly applied: string[] = [];
  readonly said: string[] = [];
  fullRate = false;
  measures = 0;
  inFrame = false;
  readonly q: AutoQuality;

  constructor(device = 'Chip A', kv = new Map<string, string>(), fixed?: PresetId) {
    this.kv = kv;
    this.q = new AutoQuality({
      store: { getItem: (k) => kv.get(k) ?? null, setItem: (k, v) => void kv.set(k, v) },
      settings: () => this.settings,
      device,
      fixed,
      lost: () => this.lost,
      timePicture: (n) => {
        this.measures++;
        return n * this.picture();
      },
      apply: (auto, scale) => {
        expect(this.inFrame, 'applied before the frame is drawn').toBe(false);
        this.preset = auto;
        this.scale = scale;
        this.applied.push(`${auto} ${scale}`);
      },
      fullRate: (on) => (this.fullRate = on),
      chosen: (p, place) => this.said.push(`${p} on the ${place}`),
    });
    this.preset = this.q.preset;
  }

  private picture(): number {
    const m = this.machine;
    return m[this.preset === 'test' ? 'low' : this.preset] * (this.scale / 100) ** 2;
  }

  run(secs: number): this {
    for (const until = this.now + secs * 1000; this.now < until; ) {
      this.q.begin(this.now);
      this.inFrame = true;
      this.q.end(this.place, this.staged, this.machine.script);
      this.inFrame = false;
      this.now += VSYNC * Math.ceil((this.machine.script + this.picture()) / VSYNC);
    }
    return this;
  }
}

describe('Automatic at work (src/app/autoquality.ts)', () => {
  it('waits for the page to be up, times the graphics behind the title, says what it chose and keeps it', () => {
    const p = new Page();
    p.run(3);
    expect([p.measures, p.preset, p.fullRate]).toEqual([0, 'medium', false]);
    p.q.ready();
    p.run(0.5);
    expect([p.q.view().measuring, p.fullRate]).toEqual([true, true]);
    p.run(2);
    expect(p.said).toEqual(['high on the title']);
    expect([p.preset, p.fullRate, p.q.view()]).toEqual(['high', false, { measuring: false, chosen: 'high', scale: 100 }]);
    // the next load has it from the first frame, and measures nothing
    const next = new Page('Chip A', p.kv);
    next.q.ready();
    next.run(5);
    expect([next.preset, next.measures, next.said]).toEqual(['high', 0, []]);
    // on another device it is measured again
    const other = new Page('Chip B', p.kv);
    other.machine.medium = 30;
    other.q.ready();
    expect(other.run(4).said).toEqual(['low on the title']);
  });

  it('a player who clocks in is not made to wait: it ends at once on what it knows, and is done again another time', () => {
    const p = new Page();
    p.machine.medium = 20;
    p.q.ready();
    p.run(0.7);
    p.place = 'work';
    p.run(0.1);
    expect([p.q.view().measuring, p.preset, p.fullRate, p.said, p.kv.size]).toEqual([false, 'low', false, [], 0]);
    p.run(20);
    expect(p.q.view().measuring).toBe(false);
    // the break card up: the world stands still, and it is measured
    p.place = 'break';
    expect(p.run(3).said).toEqual(['low on the break']);
  });

  it('a software renderer is Low by its name, with nothing timed; asked for, it is timed', () => {
    const p = new Page('Google SwiftShader');
    Object.assign(p.machine, { low: 900, medium: 1000, high: 1100 });
    expect(p.preset).toBe('low');
    p.q.ready();
    p.run(2);
    expect([p.said, p.measures]).toEqual([['low on the title'], 0]);
    p.q.ask();
    p.run(12);
    expect(p.said).toEqual(['low on the title', 'low on the title']);
    expect(p.measures).toBe(2);
  });

  it('a preset chosen by hand stops it, and it is not run for one', () => {
    const p = new Page();
    p.q.ready();
    p.run(0.5);
    p.settings = { ...p.settings, preset: 'high' };
    p.q.changed('preset');
    p.run(5);
    expect([p.q.view().measuring, p.said]).toEqual([false, []]);
    p.settings = { ...p.settings, preset: 'auto' };
    expect(p.run(3).said).toEqual(['high on the title']);
  });

  it('asked for again and cut short, what was chosen before still holds', () => {
    const p = new Page();
    p.q.ready();
    p.run(3);
    p.machine.medium = 30;
    p.place = 'break';
    p.q.ask();
    p.run(0.6);
    expect(p.preset).toBe('medium');
    p.place = 'work';
    p.run(0.1);
    expect([p.preset, p.q.view().chosen]).toEqual(['high', 'high']);
    p.place = 'title';
    p.run(5);
    expect(p.said).toEqual(['high on the title']);
  });

  it('a tab hidden, a window resized or a picture lost begins it again, and nothing is measured or applied while the picture is lost', () => {
    const p = new Page();
    p.q.ready();
    p.run(1.3);
    expect(p.preset).toBe('high');
    p.q.interrupt();
    p.now += 60_000;
    p.run(0.1);
    expect([p.preset, p.said]).toEqual(['medium', []]);
    p.run(1.2);
    p.lost = true;
    const [m, a] = [p.measures, p.applied.length];
    p.run(5);
    expect([p.measures, p.applied.length]).toEqual([m, a]);
    p.lost = false;
    p.run(1.5);
    expect(p.said).toEqual([]);
    expect(p.run(1).said).toEqual(['high on the title']);
  });

  it('at work the scale goes down and up again; not on the title, on a break, in a staged moment, or with a scale of the player\'s own', () => {
    const at = (): Page => {
      const p = new Page();
      p.q.ready();
      p.run(3);
      p.place = 'work';
      p.machine.high = 24;
      return p;
    };
    const p = at();
    p.run(5);
    expect(p.scale).toBe(70);
    p.machine.high = 5;
    // the bell: nothing changes until it is over
    p.staged = true;
    p.run(60);
    expect(p.scale).toBe(70);
    p.staged = false;
    p.run(60);
    expect(p.scale).toBe(100);
    const stills: Partial<Pick<Page, 'place' | 'staged' | 'settings'>>[] = [{ place: 'title' }, { place: 'break' }, { staged: true }, { settings: { ...DEFAULT_SETTINGS, renderScale: 80 } }];
    for (const still of stills) {
      const s = at();
      Object.assign(s, still);
      const n = s.measures;
      s.run(30);
      expect([s.scale, s.measures], JSON.stringify(Object.keys(still))).toEqual([100, n]);
    }
  });

  it('another preset starts the scale again at full', () => {
    const p = new Page();
    p.q.ready();
    p.run(3);
    p.place = 'work';
    p.machine.high = 24;
    p.run(5);
    p.q.changed('volMaster');
    expect(p.q.scale).toBe(70);
    p.q.changed('preset');
    expect(p.q.scale).toBe(100);
  });

  it('on a page of the tests it does nothing at all', () => {
    const p = new Page('Chip A', new Map(), 'test');
    p.machine.low = 500;
    p.q.ready();
    p.q.ask();
    p.run(10);
    p.place = 'work';
    p.run(30);
    expect([p.preset, p.scale, p.measures, p.applied, p.said, p.kv.size]).toEqual(['test', 100, 0, [], [], 0]);
  });
});
