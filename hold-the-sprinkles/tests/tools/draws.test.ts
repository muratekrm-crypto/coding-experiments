// Two of three (D237, the user's answer to D236): a band judged on one seed's run is judged on that seed's draws 0,
// 1 and 2 of the coin and is met when two or three of them meet it; a band read on the seeds pooled is pooled at each
// draw and met when two or three of the draws' pools meet it. Players that flip no coin keep their one run.

import { describe, expect, it } from 'vitest';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import {
  DRAWS,
  JUDGED_DRAWS,
  MET_OF,
  drawnCell,
  finishOnDraws,
  judgeOnDraws,
  metOnDraws,
  pooledOnDraws,
  runByRun,
  type BandResult,
} from '../../tools/balance/bands.ts';
import { MODELS, type PolicyId } from '../../tools/balance/models.ts';
import { COIN_PLAYERS } from '../../tools/balance/policies.ts';
import { runModel, type RunResult } from '../../tools/balance/sim-run.ts';

const band = (id: string, value: string, pass: boolean, gate = true): BandResult => ({ id, text: `the band ${id}`, value, pass, gate });

describe('two of three (D237)', () => {
  it('judges three draws, 0, 1 and 2, and asks two of them', () => {
    expect(JUDGED_DRAWS).toBe(3);
    expect(MET_OF).toBe(2);
    expect(DRAWS).toEqual([0, 1, 2]);
  });

  it('a band is met when two or three of the three runs meet it, and missed when none or one does', () => {
    for (let mask = 0; mask < 8; mask++) {
      const passes = [0, 1, 2].map((k) => (mask & (1 << k)) !== 0);
      const met = passes.filter(Boolean).length;
      expect(metOnDraws(passes), passes.join(',')).toBe(met >= 2);
    }
  });

  it('judges exactly three readings', () => {
    expect(() => metOnDraws([true, true])).toThrow();
    expect(() => metOnDraws([true, true, true, true])).toThrow();
    expect(() => judgeOnDraws([[band('a', '1', true)], [band('a', '1', true)]])).toThrow();
  });

  it("on one seed: each band of the seed's three runs, in draw order, with the verdict", () => {
    const byDraw = [
      [band('share.4:00', '79.7%', true), band('finds.pace', '23 finds', true), band('shown', 'x', false, false)],
      [band('share.4:00', '81.3%', false), band('finds.pace', '21 finds', false), band('shown', 'y', false, false)],
      [band('share.4:00', '78.0%', true), band('finds.pace', '22 finds', false), band('shown', 'z', true, false)],
    ];
    const judged = judgeOnDraws(byDraw);
    expect(judged.map((b) => b.id)).toEqual(['share.4:00', 'finds.pace', 'shown']);
    const [share, finds, shown] = judged;
    expect(share.runs).toEqual([
      { value: '79.7%', pass: true },
      { value: '81.3%', pass: false },
      { value: '78.0%', pass: true },
    ]);
    expect(share.pass).toBe(true);
    expect(share.gate).toBe(true);
    expect(finds.pass).toBe(false);
    // a band that is only shown is judged the same way, and stays shown
    expect(shown.pass).toBe(false);
    expect(shown.gate).toBe(false);
  });

  it("refuses runs whose bands do not line up", () => {
    expect(() => judgeOnDraws([[band('a', '1', true)], [band('b', '1', true)], [band('a', '1', true)]])).toThrow();
    expect(() => judgeOnDraws([[band('a', '1', true)], [], [band('a', '1', true)]])).toThrow();
  });

  it('a band read on the seeds pooled is pooled at each draw, and met on two or three of the draws', () => {
    // five seeds' runs at each draw (only what the stand-in band reads): the band pools them and meets it when their
    // seconds together stay under a limit
    const runsAt = (secs: number[]): RunResult[] => secs.map((s, i) => ({ seed: i, draw: 0, secs: s }) as unknown as RunResult);
    const seen: number[][] = [];
    const total = (limit: number) => (runs: readonly RunResult[]): BandResult => {
      seen.push(runs.map((r) => r.secs));
      const sum = runs.reduce((a, r) => a + r.secs, 0);
      return band('pooled', String(sum), sum <= limit);
    };
    const draws = [runsAt([1, 2, 3, 4, 5]), runsAt([2, 2, 2, 2, 2]), runsAt([5, 5, 5, 5, 5])];
    const met = pooledOnDraws(draws, total(15));
    expect(seen).toEqual([
      [1, 2, 3, 4, 5],
      [2, 2, 2, 2, 2],
      [5, 5, 5, 5, 5],
    ]);
    expect(met.runs.map((x) => x.value)).toEqual(['15', '10', '25']);
    expect(met.pass).toBe(true);
    expect(pooledOnDraws(draws, total(12)).pass).toBe(false);
    expect(pooledOnDraws(draws, total(25)).pass).toBe(true);
  });

  it("a finishing band on one seed: each draw against the reference's of the same draw, two of three", () => {
    const H = 3600;
    const ref = [4.4 * H, 4.5 * H, 4.3 * H];
    // the expert, no coin: one run against each of the reference's three
    const expert = (t: number) => finishOnDraws('expert', ref.map((r) => ({ finish: t, secs: 5.5 * H, ref: r })));
    // 0.75 of 4.4, 4.5 and 4.3 hours: 3.3, 3.375 and 3.225
    expect(expert(3.4 * H).pass).toBe(true);
    expect(expert(3.35 * H).pass).toBe(true);
    expect(expert(3.35 * H).runs.map((x) => x.pass)).toEqual([true, false, true]);
    expect(expert(3.28 * H).runs.map((x) => x.pass)).toEqual([false, false, true]);
    expect(expert(3.28 * H).pass).toBe(false);
    expect(expert(3.4 * H).runs[0].value).toBe('3:24:00, 0.77x');
    // and never under 3:15, whatever the reference
    expect(finishOnDraws('expert', [5, 5, 5].map(() => ({ finish: 3.24 * H, secs: 5.5 * H, ref: 4.2 * H }))).pass).toBe(false);
    // the no-crew policy flips a coin: its draw d against the reference's draw d
    const nocrew = finishOnDraws('nocrew', [
      { finish: 9.0 * H, secs: 10 * H, ref: ref[0] },
      { finish: null, secs: 10 * H, ref: ref[1] },
      { finish: 8.5 * H, secs: 10 * H, ref: ref[2] },
    ]);
    expect(nocrew.runs).toEqual([
      { value: '2.05x', pass: false },
      { value: 'not by 10:00:00', pass: false },
      { value: '1.98x', pass: true },
    ]);
    expect(nocrew.pass).toBe(false);
    // the crew manager: cut off at its cap, it counts when the cap is twice the reference
    const manager = finishOnDraws('manager', ref.map((r) => ({ finish: null, secs: 10 * H, ref: r })));
    expect(manager.pass).toBe(true);
    // the casual player: its own bell against 6:30, whatever the reference's
    const casual = finishOnDraws('casual', ref.map((r) => ({ finish: 6.4 * H, secs: 7 * H, ref: r })));
    expect(casual.runs.map((x) => x.value)).toEqual(['6:24:00', '6:24:00', '6:24:00']);
    expect(casual.pass).toBe(true);
  });

  it('the report shows the three readings in draw order, a missed one in bold, and how many met it', () => {
    const b = judgeOnDraws([[band('s', '79.7%', true)], [band('s', '81.3%', false)], [band('s', '78.0%', true)]])[0];
    expect(drawnCell(b)).toBe('79.7% · **81.3%** · 78.0% (2 of 3)');
    // a reading's own bold (a falling window) is dropped before the missed run is set in bold
    const w = judgeOnDraws([[band('w', '5 > **4** /s', false)], [band('w', '5 < 6 /s', true)], [band('w', '5 < 6 /s', true)]])[0];
    expect(drawnCell(w)).toBe('**5 > 4 /s** · 5 < 6 /s · 5 < 6 /s (2 of 3)');
    expect(drawnCell(b, (v) => `${v} (missed)`)).toBe('79.7% · 81.3% (missed) · 78.0% (2 of 3)');
  });

  it("its head says how the runs read one at a time, the two rises on a run's own figures among them (D536)", () => {
    // a seed's three runs: which of the four each of them misses; the last band is only shown, whatever it reads
    const ids = ['share.4:00', 'finish', 'removal.rising.seed', 'payback.rise.seed'];
    const seed = (...missed: string[][]) =>
      judgeOnDraws(missed.map((m) => [...ids.map((id) => band(id, 'x', !m.includes(id), !id.endsWith('.seed'))), band('cadence.max', 'x', false, false)]));
    const start = 'Read one run at a time, without the two of three and without the pools, ';
    expect(runByRun([seed([], [], []), seed([], [], [])])).toBe(`${start}6 of the 6 reference runs meet every band.`);
    expect(runByRun([seed(['removal.rising.seed'], ['share.4:00', 'finish'], ['payback.rise.seed', 'removal.rising.seed']), seed(['finish'], [], ['removal.rising.seed'])])).toBe(
      `${start}1 of the 6 reference runs meets every band: 3 miss the removal rate's rise, 1 the payback medians' rise, 2 one of the other bands (each in bold in the first table).`,
    );
    expect(runByRun([seed(['finish'], ['finish'], ['finish'])])).toBe(`${start}none of the 3 reference runs meets every band: 3 miss one of the other bands (each in bold in the first table).`);
  });
});

describe('the players that flip a coin play three draws (D237)', () => {
  // twenty minutes: every player that flips a coin has flipped it by then
  const MINS = 20;
  const players = Object.keys(MODELS) as PolicyId[];

  it('names the reference and the policies that fall back on its random fifth, and the random policy', () => {
    expect([...COIN_PLAYERS].sort()).toEqual(['completionist', 'manager', 'nocrew', 'random', 'rusher', 'saver', 'steady']);
    for (const id of COIN_PLAYERS) expect(players).toContain(id);
  });

  it('a player that flips no coin plays the same run on every draw; the others flip theirs', () => {
    for (const model of players) {
      const a = runModel(HOUSE_SEED, model, MINS * 60, undefined, undefined, 0);
      if (COIN_PLAYERS.has(model)) {
        expect(a.flips, model).toBeGreaterThan(0);
        continue;
      }
      expect(a.flips, model).toBe(0);
      const b = runModel(HOUSE_SEED, model, MINS * 60, undefined, undefined, 1);
      expect(b.draw).toBe(1);
      expect(b.flips, model).toBe(0);
      expect(b.purchases, model).toEqual(a.purchases);
      expect(b.samples, model).toEqual(a.samples);
    }
  });
});
