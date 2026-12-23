export type Token = { kind: 'word'; text: string } | { kind: 'sign'; id: string } | { kind: 'space'; size: number } | { kind: 'break' }

/** A stretch of words that is drawn in one go, or a cut sign. */
export type Piece = { kind: 'words'; text: string; x: number } | { kind: 'sign'; id: string; x: number }

export interface Line {
  pieces: Piece[]
  width: number
}

/** `+60  [back] 2` becomes words, spaces and signs. A bracket that holds no sign name stays text. */
export function tokenize(text: string): Token[] {
  return [...text.matchAll(/\[([a-z][a-z0-9-]*)\]|(\n)|([^\S\n]+)|((?:(?!\[[a-z][a-z0-9-]*\])\S)+)/g)].map(([, sign, newline, space, word]) => {
    if (sign) return { kind: 'sign', id: sign }
    if (newline) return { kind: 'break' }
    if (space) return { kind: 'space', size: space.length }
    return { kind: 'word', text: word ?? '' }
  })
}

/** Breaks between words where a line gets longer than `limit`. Things without a space between them stay together. */
export function layout(tokens: Token[], measure: (text: string) => number, signWidth: (id: string) => number, limit = Infinity): Line[] {
  const blank = measure('n n') - measure('nn')
  const lines: Line[] = []
  let line: Line = { pieces: [], width: 0 }
  let spaces = 0

  const push = (): void => {
    lines.push(line)
    line = { pieces: [], width: 0 }
    spaces = 0
  }

  for (const block of blocks(tokens)) {
    if (typeof block === 'number') spaces = line.pieces.length ? block : 0
    else if (block === 'break') push()
    else {
      const width = block.reduce((sum, token) => sum + (token.kind === 'word' ? measure(token.text) : signWidth(token.id)), 0)
      if (line.pieces.length && line.width + spaces * blank + width > limit) push()
      for (const token of block) {
        place(line, token, spaces, blank, measure, signWidth)
        spaces = 0
      }
    }
  }
  push()
  return lines
}

function place(line: Line, token: Token, spaces: number, blank: number, measure: (text: string) => number, signWidth: (id: string) => number): void {
  const gap = spaces * blank
  const last = line.pieces.at(-1)
  if (token.kind === 'sign') {
    line.pieces.push({ kind: 'sign', id: token.id, x: line.width + gap })
    line.width += gap + signWidth(token.id)
  } else if (token.kind === 'word') {
    if (last?.kind === 'words') last.text += ' '.repeat(spaces) + token.text
    else line.pieces.push({ kind: 'words', text: token.text, x: line.width + gap })
    const words = line.pieces.at(-1) as Piece & { kind: 'words' }
    line.width = words.x + measure(words.text)
  }
}

/** Words and signs that touch each other, the number of spaces between them, and line breaks. */
function blocks(tokens: Token[]): ((Token & { kind: 'word' | 'sign' })[] | number | 'break')[] {
  const found: ReturnType<typeof blocks> = []
  for (const token of tokens) {
    const last = found.at(-1)
    if (token.kind === 'space') found.push(token.size)
    else if (token.kind === 'break') found.push('break')
    else if (Array.isArray(last)) last.push(token)
    else found.push([token])
  }
  return found
}
