// Some static hosts (claude.ai artifacts) refuse to serve .bin files, so the artifact build ships
// each binary as base64 text: data/x.bin -> data/x.bin.b64.txt. This shim keeps every loader's
// fetch('…/x.bin') working unchanged. Enabled only in builds made with VITE_BIN_AS_B64=1.

function base64ToBytes(b64) {
  const bin = atob(b64.replace(/\s+/g, ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function installBase64BinFetch() {
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input?.url;
    if (!url || !/\.bin(\?|$)/.test(url)) return original(input, init);
    const res = await original(url.replace(/\.bin(\?|$)/, '.bin.b64.txt$1'), init);
    if (!res.ok) return res;
    const bytes = base64ToBytes(await res.text());
    return new Response(bytes, {
      status: 200,
      headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(bytes.length) },
    });
  };
}
