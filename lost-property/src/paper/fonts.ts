/** The type case. Every face the papers use, by job, and one call that makes them ready in a page or a worker. */
import { FONT_FILES, type FontFile } from './fonts.data.ts';
import type { FaceId } from './types.ts';

export { FONT_FILES };
export const FACES: Record<FaceId, string> = {
  form: 'form', formItalic: 'form-italic', formBold: 'form-bold', formCaps: 'form-caps', typewriter: 'typewriter', sign: 'sign', enamel: 'enamel', ticket: 'ticket', ticketBold: 'ticket-bold',
  news: 'form', newsItalic: 'form-italic', newsBold: 'form-bold', newsHead: 'news-head', newsFat: 'news-fat', masthead: 'masthead', stencil: 'stencil', ui: 'ui', uiBold: 'ui-bold',
};
/** What *bold*, _italic_ and ^small capitals^ turn a face into. */
export const VARIANTS: Partial<Record<FaceId, { i?: FaceId; b?: FaceId; c?: FaceId }>> = {
  form: { i: 'formItalic', b: 'formBold', c: 'formCaps' }, formItalic: { i: 'form', b: 'formBold', c: 'formCaps' }, formBold: { i: 'formItalic', c: 'formCaps' }, formCaps: { i: 'formItalic', b: 'formBold' },
  news: { i: 'newsItalic', b: 'newsBold', c: 'formCaps' }, newsItalic: { i: 'news', b: 'newsBold', c: 'formCaps' }, newsBold: { i: 'newsItalic', c: 'formCaps' }, ticket: { b: 'ticketBold' }, ui: { b: 'uiBold' },
};
const byId = new Map(FONT_FILES.map(f => [f.id, f]));
export const fontFile = (id: string): FontFile => { const f = byId.get(id); if (!f) throw new Error(`no font ${id}`); return f; };
/** The name under which a font is known to the browser. */
export const family = (id: string) => `paper-${id}`;
/** For the `font` of a canvas or a style sheet. */
export const cssFont = (id: string, px: number) => `${+px.toFixed(3)}px "paper-${id}"`;
/** A face by job, ready for `Kit.text` or a style sheet. */
export const faceFont = (face: FaceId, px: number) => cssFont(FACES[face], px);

interface FontScope { fonts?: FontFaceSet; document?: { fonts: FontFaceSet }; location?: { href: string } }
const loaded = new WeakMap<object, Map<string, Promise<void>>>();
/**
 * Load fonts into the page or the worker this is called in. Resolves when they can be drawn.
 * `from` is the folder, or a function that gives an address or the bytes for a file name (for bundles that carry their files inside).
 */
export async function loadFonts(o: { from?: string | ((file: string) => string | ArrayBuffer | Promise<string | ArrayBuffer>); ids?: string[]; scope?: unknown } = {}): Promise<void> {
  const sc = (o.scope ?? globalThis) as FontScope, set = sc.document?.fonts ?? sc.fonts; if (!set) throw new Error('no font set in this scope');
  let done = loaded.get(set); if (!done) loaded.set(set, (done = new Map()));
  const from = o.from ?? new URL('assets/fonts/', (sc.location ?? globalThis.location).href).href;
  await Promise.all((o.ids ?? FONT_FILES.map(f => f.id)).map(id => {
    let p = done.get(id);
    if (!p) { const file = fontFile(id).id + '.woff2'; p = (async () => { const src = typeof from === 'string' ? from + file : await from(file); const f = new FontFace(family(id), typeof src === 'string' ? `url(${JSON.stringify(src)})` : src); set.add(f); await f.load(); })(); done.set(id, p); p.catch(() => done.delete(id)); }
    return p;
  }));
}
