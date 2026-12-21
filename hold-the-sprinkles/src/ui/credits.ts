// The credits page on the title screen: who made the game (a marked placeholder
// for the maker's name; no studio or person is invented), and the libraries,
// typefaces and tools it is made with, with their licences.

import { CREDITS, CREDIT_GROUPS, type CreditGroup } from '../content/credits.ts';
import { t, type StrKey } from '../i18n/index.ts';
import type { UiNav } from '../platform/input.ts';
import { el, setText } from './dom.ts';
import { focusFirst } from './focusnav.ts';

const GROUP_KEYS: Record<CreditGroup, StrKey> = { code: 'credits.code', type: 'credits.type', tools: 'credits.tools' };

export class CreditsScreen {
  readonly root: HTMLElement;
  private readonly list: HTMLElement;
  private readonly heads: { el: HTMLElement; key: StrKey }[] = [];
  private readonly title: HTMLElement;
  private readonly maker: HTMLElement;
  private readonly handmade: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;

  constructor(parent: HTMLElement, host: { close(): void }) {
    this.root = el('div', 'screen credits hidden', parent);
    this.root.setAttribute('role', 'dialog');
    const menu = el('div', 'menu credits-menu', this.root);
    const head = el('div', 'menu-head', menu);
    this.title = el('div', 'menu-title', head);
    this.title.id = 'credits-title';
    this.root.setAttribute('aria-labelledby', this.title.id);
    this.list = el('div', 'menu-list credits-body', menu);
    const made = el('section', 'credit-section', this.list);
    const madeHead = el('h3', 'group-title', made);
    this.heads.push({ el: madeHead, key: 'credits.made' });
    this.maker = el('p', 'credit-maker', made);
    for (const g of CREDIT_GROUPS) {
      const sec = el('section', 'credit-section', this.list);
      const h = el('h3', 'group-title', sec);
      this.heads.push({ el: h, key: GROUP_KEYS[g] });
      const ul = el('ul', 'credit-list', sec);
      for (const c of CREDITS.filter((x) => x.group === g)) {
        const li = el('li', 'credit-line', ul);
        // proper names and licence names: the same in every language
        const name = el('span', 'credit-name', li);
        name.textContent = c.name;
        name.translate = false;
        const licence = el('span', 'credit-licence', li);
        licence.textContent = c.licence;
        licence.translate = false;
      }
    }
    this.handmade = el('p', 'credit-note', this.list);
    const foot = el('div', 'menu-foot', menu);
    el('div', 'menu-help', foot);
    this.closeBtn = el('button', 'menu-close tag', foot);
    this.closeBtn.type = 'button';
    this.closeBtn.addEventListener('click', () => host.close());
    this.relabel();
  }

  relabel(): void {
    setText(this.title, t('credits.title'));
    setText(this.maker, t('credits.maker'));
    setText(this.handmade, t('credits.handmade'));
    setText(this.closeBtn, t('ui.close'));
    for (const h of this.heads) setText(h.el, t(h.key));
  }

  show(): void {
    this.root.classList.remove('hidden');
    this.list.scrollTop = 0;
    focusFirst(this.root, this.closeBtn);
  }

  hide(): void {
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  nav(n: UiNav): void {
    if (n === 'up') this.list.scrollTop -= 80;
    else if (n === 'down') this.list.scrollTop += 80;
    else if (n === 'accept') this.closeBtn.click();
  }
}
