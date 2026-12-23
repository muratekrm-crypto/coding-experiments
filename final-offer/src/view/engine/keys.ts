/** Cards are counted from the left; the tenth is on the key 0. */
type Place = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10

/** Everything a player can say to the game, besides pointing at things. */
export type Command =
  | `play${Place}` | `swallow${Place}`
  | 'hand' | 'shake' | 'sold' | 'favour' | 'pile' | 'continue' | 'back' | 'menu' | 'inspect'

/** What a key does before any scene is asked. */
export type Move = 'next' | 'previous' | 'left' | 'right' | 'up' | 'down'

export interface KeyPress {
  key: string
  code: string
  shiftKey?: boolean
  ctrlKey?: boolean
  altKey?: boolean
  metaKey?: boolean
}

const moves: Record<string, Move> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
}

/** A key may mean several commands. The first one that somebody takes wins. */
const named: Record<string, Command[]> = {
  ' ': ['shake', 'continue'],
  Enter: ['sold', 'continue'],
  Escape: ['back', 'menu'],
  Backspace: ['back'],
}

const letters: Record<string, Command> = { h: 'hand', f: 'favour', d: 'pile', i: 'inspect', m: 'menu' }

const labels: Partial<Record<Command, string>> = {
  hand: 'H', shake: 'Space', sold: 'Enter', favour: 'F', pile: 'D', continue: 'Space', back: 'Esc', menu: 'M', inspect: 'I',
}

export function readKey(press: KeyPress): { move?: Move; commands: Command[] } {
  if (press.ctrlKey || press.altKey || press.metaKey) return { commands: [] }
  if (press.key === 'Tab') return { move: press.shiftKey ? 'previous' : 'next', commands: [] }
  const move = moves[press.key]
  if (move) return { move, commands: [] }

  // Digits go by their place on the keyboard: Shift and French keyboards change the character, not the place.
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(press.code)?.[1]
  if (digit) {
    const place = (Number(digit) || 10) as Place
    return { commands: [press.shiftKey ? `swallow${place}` : `play${place}`] }
  }

  // Letters go by what is printed on the key; the place is the second chance (a Turkish I types ı).
  const byPlace = /^Key([A-Z])$/.exec(press.code)?.[1]?.toLowerCase() ?? ''
  const letter = letters[press.key.toLowerCase()] ?? letters[byPlace]
  return { commands: named[press.key] ?? (letter ? [letter] : []) }
}

/** What the key hint says. */
export function keyLabel(command: Command): string {
  const [, kind, place] = /^(play|swallow)(\d+)$/.exec(command) ?? []
  if (place) return kind === 'swallow' ? `Shift ${Number(place) % 10}` : `${Number(place) % 10}`
  return labels[command] ?? ''
}
