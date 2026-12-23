/** Everything a player can say to the game, besides pointing at things. */
export type Command =
  | `play${1 | 2 | 3 | 4 | 5}` | `swallow${1 | 2 | 3 | 4 | 5}`
  | 'hand' | 'shake' | 'sold' | 'favour' | 'continue' | 'back' | 'menu' | 'inspect'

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

const letters: Record<string, Command> = { h: 'hand', f: 'favour', i: 'inspect', m: 'menu' }

const labels: Partial<Record<Command, string>> = {
  hand: 'H', shake: 'Space', sold: 'Enter', favour: 'F', continue: 'Space', back: 'Esc', menu: 'M', inspect: 'I',
}

export function readKey(press: KeyPress): { move?: Move; commands: Command[] } {
  if (press.ctrlKey || press.altKey || press.metaKey) return { commands: [] }
  if (press.key === 'Tab') return { move: press.shiftKey ? 'previous' : 'next', commands: [] }
  const move = moves[press.key]
  if (move) return { move, commands: [] }

  // Digits go by their place on the keyboard: Shift and French keyboards change the character, not the place.
  const digit = /^(?:Digit|Numpad)([1-5])$/.exec(press.code)?.[1] as '1' | undefined
  if (digit) return { commands: [press.shiftKey ? `swallow${digit}` : `play${digit}`] }

  // Letters go by what is printed on the key; the place is the second chance (a Turkish I types ı).
  const byPlace = /^Key([A-Z])$/.exec(press.code)?.[1]?.toLowerCase() ?? ''
  const letter = letters[press.key.toLowerCase()] ?? letters[byPlace]
  return { commands: named[press.key] ?? (letter ? [letter] : []) }
}

/** What the key hint says. */
export function keyLabel(command: Command): string {
  const [, kind, digit] = /^(play|swallow)([1-5])$/.exec(command) ?? []
  if (digit) return kind === 'swallow' ? `Shift ${digit}` : digit
  return labels[command] ?? ''
}
