// Small floating toast notifications, stacked above the HUD strip.
export function createToaster(engine, root) {
  const wrap = document.createElement('div');
  wrap.className = 'toast-wrap';
  root.appendChild(wrap);

  function toast(text, { ms = 2200, kind = 'info' } = {}) {
    const el = document.createElement('div');
    el.className = `toast glass${kind && kind !== 'info' ? ` ${kind}` : ''}`;
    el.textContent = text;
    wrap.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 300);
    }, ms);
    // Keep at most 4 stacked.
    while (wrap.children.length > 4) wrap.removeChild(wrap.firstChild);
  }

  return { toast, el: wrap };
}
