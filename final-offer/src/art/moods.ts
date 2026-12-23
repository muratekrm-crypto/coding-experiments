// The usual way to look curious, tempted, offended, shocked, leaving and delighted, and the usual acts.
// Figures face +x. Arms hang straight down at rest: a negative turn lifts them forward, a positive one back.
import type { Act, MoodId, Pose } from './types.ts'

export const usualMoods: Record<MoodId, Pose> = {
  curious: {
    turn: { stand: 0, body: 3, head: 4, brow: -5, jaw: 0, armA: -14, foreA: -62, armB: -8, foreB: -48 },
    move: { brow: [0, -3] },
    show: { jaw: 'flat', handA: 'open', handB: 'open' },
    lid: 0.12, under: 0, pupil: 1.05, look: [0.75, 0.05],
  },
  tempted: {
    turn: { stand: 2, body: 7, head: 6, brow: -9, jaw: 2, armA: -8, foreA: -104, handA: 18, armB: -52, foreB: -34 },
    move: { brow: [2, -7] },
    show: { jaw: 'smile', handA: 'open', handB: 'open' },
    lid: 0.26, under: 0.16, pupil: 1.35, look: [0.95, 0.5],
  },
  offended: {
    turn: { stand: -2, body: -6, head: -12, brow: 17, jaw: -2, armA: 26, foreA: -96, armB: 18, foreB: -90 },
    move: { brow: [3, 5] },
    show: { jaw: 'frown', handA: 'fist', handB: 'fist' },
    lid: 0.42, under: 0.22, pupil: 0.78, look: [0.55, 0.25],
  },
  shocked: {
    turn: { stand: -4, body: -7, head: -9, brow: -13, jaw: 16, armA: -34, foreA: -72, armB: -146, foreB: -18 },
    move: { brow: [-1, -13] },
    show: { jaw: 'open', handA: 'spread', handB: 'spread' },
    lid: 0, under: 0, pupil: 0.52, look: [0.35, 0],
  },
  leaving: {
    turn: { stand: -9, body: -5, head: 7, brow: -14, jaw: 0, armA: 22, foreA: -20, armB: -84, foreB: -58 },
    move: { brow: [0, -1] },
    show: { jaw: 'flat', handA: 'open', handB: 'open' },
    lid: 0.5, under: 0, pupil: 0.95, look: [0.85, 0.3],
  },
  delighted: {
    turn: { stand: 0, body: -3, head: -9, brow: -8, jaw: 9, armA: -48, foreA: -30, handA: -16, armB: -138, foreB: -26 },
    move: { brow: [0, -9] },
    show: { jaw: 'grin', handA: 'open', handB: 'spread' },
    lid: 0.08, under: 0.46, pupil: 1.2, look: [0.6, -0.15],
  },
}

export const usualActs: Record<string, Act> = {
  hop: {
    length: 0.5,
    beats: [
      { at: 0, hop: 26, push: { stand: 170, body: 80, head: 210, armA: 260, armB: -240, legA: 260, legB: -260 } },
      { at: 0.28, push: { stand: -130, body: 50, head: 200, hat: -140 } },
    ],
  },
  lean: {
    length: 0.9,
    beats: [{ at: 0, pose: { turn: { stand: 6, body: 13, head: 7, brow: -10 }, lid: 0.2, look: [1, 0.35] }, push: { body: 40 } }],
  },
  nod: {
    length: 0.7,
    beats: [
      { at: 0, pose: { turn: { head: 17 }, lid: 0.5 }, push: { head: 260 } },
      { at: 0.2, pose: { turn: { head: -3 } } },
      { at: 0.36, pose: { turn: { head: 13 }, lid: 0.4 }, push: { head: 160 } },
      { at: 0.54, pose: {} },
    ],
  },
  shake: {
    length: 0.8,
    beats: [
      { at: 0, pose: { turn: { head: -13 }, lid: 0.7, look: [-0.8, 0] }, push: { head: -300, hat: 200 } },
      { at: 0.2, pose: { turn: { head: 10 }, lid: 0.7, look: [0.9, 0] }, push: { head: 340 } },
      { at: 0.4, pose: { turn: { head: -10 }, lid: 0.7, look: [-0.8, 0] }, push: { head: -300 } },
      { at: 0.6, pose: {} },
    ],
  },
  gasp: {
    length: 0.95,
    beats: [{ at: 0, mood: 'shocked', hop: 14, push: { body: -120, head: -170, hat: -80, armA: -200, armB: -260 } }],
  },
  shrug: {
    length: 0.85,
    beats: [
      {
        at: 0, push: { armA: -200, armB: -220 },
        pose: {
          turn: { body: -4, head: -7, brow: -14, armA: -20, foreA: -112, armB: -26, foreB: -118, handA: 34, handB: 34 },
          move: { armA: [0, -8], armB: [0, -8], head: [0, 4], brow: [0, -9] },
          show: { handA: 'open', handB: 'open' }, lid: 0.45,
        },
      },
    ],
  },
  sip: {
    length: 1.3,
    beats: [
      { at: 0, pose: { turn: { armA: -52, foreA: -128, head: 4 }, show: { handA: 'hold' }, lid: 0.45, look: [0.7, 0.9] } },
      { at: 0.4, pose: { turn: { armA: -66, foreA: -138, head: -15, body: -4 }, show: { handA: 'hold' }, lid: 0.95, under: 0.3 } },
      { at: 0.95, pose: { turn: { armA: -40, foreA: -100, head: 3 }, show: { handA: 'hold' }, lid: 0.3, under: 0.4 } },
    ],
  },
  shout: {
    length: 0.9,
    beats: [
      { at: 0, pose: { turn: { body: -7, head: -10 }, lid: 0.3 } },
      {
        at: 0.16, hop: 7, push: { head: 200, body: 160, armB: -300 },
        pose: { turn: { stand: 4, body: 10, head: 4, jaw: 21, brow: 10, armB: -128, foreB: -30 }, show: { jaw: 'open', handB: 'spread' }, lid: 0.1, look: [1, 0] },
      },
    ],
  },
  laugh: {
    length: 1.2,
    beats: [0, 0.2, 0.4, 0.6, 0.8].map((at, i) => ({
      at, mood: 'delighted' as const, push: { body: i % 2 ? 80 : -110, head: i % 2 ? 90 : -120, jaw: 130 },
      pose: { turn: { body: i % 2 ? -3 : -8, head: i % 2 ? -8 : -15, jaw: i % 2 ? 8 : 18, brow: -8 }, move: { brow: [0, -8] as const }, show: { jaw: 'grin' }, lid: 0.7, under: 0.75 },
    })),
  },
  wave: {
    length: 1.3,
    beats: [0, 0.22, 0.44, 0.66, 0.88].map((at, i) => ({
      at, pose: { turn: { armB: -118, foreB: i % 2 ? -64 : -22, handB: i % 2 ? -22 : 22, head: 3 }, show: { handB: 'spread' } },
    })),
  },
  bow: {
    length: 1.1,
    beats: [{ at: 0, pose: { turn: { body: 24, head: 14, armA: -30, foreA: -96 }, lid: 0.8, look: [0.6, 1] } }],
  },
  stagger: {
    length: 1.1,
    beats: [
      { at: 0, hop: 9, pose: { turn: { stand: -11, body: -8, head: 9, armA: -64, foreA: -24, armB: -118, foreB: -20 }, lid: 0.1, pupil: 0.6 }, push: { hat: 300 } },
      { at: 0.32, hop: 6, pose: { turn: { stand: 7, body: 8, head: -8, armA: -34, foreA: -40, armB: 40, foreB: -30 }, lid: 0.3, pupil: 0.7 } },
      { at: 0.62, pose: { turn: { stand: -4, body: -3, head: 4 }, lid: 0.5 } },
    ],
  },
  faint: {
    length: 1.7,
    beats: [
      { at: 0, pose: { turn: { stand: -5, body: -5, head: -14, armB: -126, foreB: -88 }, lid: 0.6, look: [0, -1] } },
      { at: 0.45, pose: { turn: { stand: -30, body: -16, head: -26, armA: 34, armB: 44, foreA: -6, foreB: -6, jaw: 9 }, lid: 1 } },
    ],
  },
}

/** How loosely a part hangs unless it says otherwise, by the beginning of its role. */
const looseness: [start: string, loose: number][] = [
  ['stand', 0.4], ['body', 0.42], ['neck', 0.5], ['head', 0.5], ['jaw', 0.2], ['brow', 0.12], ['arm', 0.52], ['fore', 0.58],
  ['hand', 0.6], ['leg', 0.5], ['hat', 0.78], ['hair', 0.72], ['prop', 0.62],
]
export const usualLoose = (role: string): number => looseness.find(([start]) => role.startsWith(start))?.[1] ?? 0.5
