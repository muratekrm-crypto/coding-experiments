// Best-effort localStorage (private windows / sandboxed iframes may throw on every access).

export function loadJSON(key, fallback) {
  try {
    const s = globalThis.localStorage?.getItem(key);
    if (!s) return fallback;
    const v = JSON.parse(s);
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
