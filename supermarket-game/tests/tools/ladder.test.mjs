/** One economy, whoever adds to it: what exists in the data costs what the plan of the first year says, and that plan works out. */
import { describe, expect, it } from 'vitest';
import { economy } from '../../src/data/economy';
import { furniture, lines, rooms } from '../../src/data/index';
import * as plan from '../../tools/lib/ladder.mjs';

const house = Object.fromEntries(rooms.all.map((room) => [room.id, room]));
const list = plan.wares(house, economy.weeklyRentCentsPerSquareMetre);

describe('prices in the data', () => {
  it.each(lines.all.filter(({ fee }) => fee > 0).map((line) => [line.name, line]))('%s costs and comes as planned', (_, { id, fee, from }) => {
    expect(plan.lines[id], `${id} is not in tools/lib/ladder.mjs`).toBeDefined();
    expect(fee / 100).toBe(plan.lines[id].fee);
    // Without a day it is somebody's favour, and the plan only guesses when.
    if (from !== null) expect(from).toBe(plan.lines[id].day);
  });
  it('are those of the plan for rooms', () => {
    const cents = Object.fromEntries(Object.entries(plan.rooms).map(([id, { price }]) => [id, price * 100]));
    expect(economy.roomCents).toEqual({ shop: null, back: null, ...cents });
  });
  it('are those of the plan for furniture', () => {
    for (const { id, price } of furniture.all) if (price !== null) expect(`${id} ƒ${price / 100}`).toBe(`${id} ƒ${plan.furniture[id]}`);
  });
});

describe('the first year', () => {
  const year = (skill) => plan.playYear(list, { skill });

  it('holds what content.md promises', () => {
    expect(Object.keys(plan.lines)).toHaveLength(38);
    expect(Object.values(plan.lines).reduce((sum, { goods }) => sum + goods, 0)).toBe(180 - 8);
    expect(Object.keys(plan.upgrades)).toHaveLength(24);
    for (const { id, after, day } of list) if (after) expect(list.find((other) => other.id === after).day, `${id} after ${after}`).toBeLessThanOrEqual(day);
  });
  it('always has something in reach for the average player, and something new every few days', () => {
    const { rows, have } = year(1);
    expect(rows.filter(({ inReach }) => inReach.length < 2).map(({ day }) => day)).toEqual([]);
    expect(plan.longestWait(rows)).toBeLessThanOrEqual(3);
    for (const { id, name, day, isBig } of list) if (isBig && day < 45) expect((have.get(id) ?? 99) - day, name).toBeLessThanOrEqual(10);
  });
  it('gives a good player everything, and a poor one still something every week', () => {
    expect(year(1.3).have.size).toBe(list.length);
    expect(plan.longestWait(year(0.55).rows)).toBeLessThan(7);
  });
});
