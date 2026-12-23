/** A sheet of real paper on the page, for text that goes in or out: the one thing a canvas cannot do. */
export interface Letter {
  title: string
  words: string
  /** Text to take along. Without it the player writes or pastes something. */
  text?: string
  /** What the button does with pasted text. Returns what was wrong with it, or nothing. */
  hand?(text: string): string | undefined
}

export function openLetter(parent: HTMLElement, { title, words, text, hand }: Letter): void {
  const sheet = document.createElement('dialog')
  sheet.className = 'letter'
  const field = document.createElement('textarea')
  field.readOnly = text !== undefined
  field.value = text ?? ''
  field.spellcheck = false
  field.setAttribute('aria-label', title)
  const answer = element('p', words)
  const main = button(text === undefined ? 'Open it' : 'Copy', () => {
    if (text !== undefined) return void copy(field, answer)
    const wrong = hand?.(field.value.trim())
    if (wrong) answer.textContent = wrong
    else sheet.close()
  })
  const buttons = document.createElement('div')
  buttons.append(main, button('Close', () => sheet.close()))
  sheet.append(element('h2', title), answer, field, buttons)
  // Keys belong to the letter while it is open, not to the hand of cards behind it.
  sheet.addEventListener('keydown', (event) => event.stopPropagation())
  sheet.addEventListener('close', () => sheet.remove())
  parent.append(sheet)
  sheet.showModal()
  field.focus()
  field.select()
}

/** The clipboard may be locked inside a frame. Then the text is selected and the player's own keys do it. */
async function copy(field: HTMLTextAreaElement, answer: HTMLElement): Promise<void> {
  field.focus()
  field.select()
  const done = await navigator.clipboard?.writeText(field.value).then(() => true, () => false)
  answer.textContent = done || document.execCommand('copy') ? 'Copied. Keep it somewhere dry.' : 'This page may not copy. The text is marked: press Ctrl C, or ⌘ C.'
}

function element(tag: 'h2' | 'p', words: string): HTMLElement {
  const node = document.createElement(tag)
  node.textContent = words
  return node
}

function button(words: string, press: () => void): HTMLButtonElement {
  const node = document.createElement('button')
  node.type = 'button'
  node.textContent = words
  node.addEventListener('click', press)
  return node
}
