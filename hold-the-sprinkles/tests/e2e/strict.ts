// What a shader may not ask for, because it has no answer, and two ways to catch it (numbers.spec.ts; D481).
//
// One pixel of the glaze, beside the bare dough, once came out as no number at all: the bloom blurs the whole picture,
// so in Firefox and in Safari's engine that one pixel was a black patch 300 pixels across. The graphics
// drivers differ in what they give for such a question, and the one these tests run on gave a harmless number: no
// picture taken here could show the fault. So the shaders are asked themselves:
//
// strayDifferences() and barePowers() read a shader's text. The difference between neighbouring pixels (dFdx, dFdy,
// fwidth) is taken over four pixels at once, and has no answer once one of the four has left the shader or gone the
// other way at a branch: turning() (src/render/glsl.ts) is made for that, everything else has to ask before. And a power
// of less than nothing has no answer: power() and pow5() are made for that.
//
// strictShaders() runs in the page before the game does. Every shader is compiled with its powers, roots, logarithms,
// arcsines, angles and directions wrapped so that each notes when it is asked for what has no answer; and while
// __strict.on is set, every draw call is given once more, into a target of its own, where the notes are written and read
// back. The game's own picture stays as it is.

/** One draw call that asked for something without an answer. */
export interface Fault {
  /** The shader, as its number in Strict.sources. */
  shader: number;
  /** Everything that was asked, and how many pixels hold a note. */
  asked: string[];
  pixels: number;
  /** The first of them, from the picture's left and top. */
  at: [number, number][];
}

export interface Strict {
  on: boolean;
  /** The shaders drawn while it was on, by their numbers, and what was found in them. */
  drawn: number[];
  found: Fault[];
  /** The fragment shaders as the game wrote them, and those that could not be wrapped (none, as long as each says `out vec4`). */
  sources: string[];
  plain: string[];
}

declare global {
  interface Window {
    __strict: Strict;
  }
}

/** The text without comments, and without the parts its own #defines leave out. */
function bare(source: string): string {
  const defined = new Set<string>();
  const taken: boolean[] = [];
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .split('\n')
    .map((l) => l.replace(/\/\/.*$/, ''))
    .filter((l) => {
      const d = /^\s*#\s*(\w+)\s*(\w*)/.exec(l);
      if (!d) return taken.every(Boolean);
      if (d[1] === 'ifdef') taken.push(defined.has(d[2]));
      else if (d[1] === 'ifndef') taken.push(!defined.has(d[2]));
      else if (d[1] === 'else') taken.push(!taken.pop());
      else if (d[1] === 'endif') taken.pop();
      else if (d[1] === 'define' && taken.every(Boolean)) defined.add(d[2]);
      return false;
    })
    .join('\n');
}

/** Where the bracket that opens at `i` closes. */
function closes(s: string, i: number): number {
  const open = s[i];
  const close = open === '(' ? ')' : '}';
  let deep = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === open) deep++;
    else if (s[k] === close && --deep === 0) return k;
  }
  throw new Error('a bracket that never closes: ' + s.slice(i, i + 80));
}

const DIFFERENCE = /\b(?:fwidth|dFdx|dFdy)\s*\(/;

/** The functions of a shader: name, and what stands between the braces. */
function functions(text: string): { name: string; body: string }[] {
  const all: { name: string; body: string }[] = [];
  for (const m of text.matchAll(/^\s*(?:void|bool|u?int|float|[iub]?vec[234]|mat[234]|[A-Z]\w*)\s+(\w+)\s*\([^)]*\)\s*\{/gm)) {
    const open = m.index + m[0].length - 1;
    all.push({ name: m[1], body: text.slice(open + 1, closes(text, open)) });
  }
  return all;
}

/**
 * The places of a fragment shader that take the difference between pixels where one of the four may be gone: after a
 * return or a discard that only some pixels come to, or in a branch that only some of them take. A branch is one for all
 * of them when nothing but uniforms and constants decides it.
 */
export function strayDifferences(source: string): string[] {
  const text = bare(source);
  const all = functions(text);
  const steady = new Set(['true', 'false', 'float', 'int', 'uint', 'bool', 'length', 'max', 'min', 'abs']);
  for (const m of text.matchAll(/\b(?:uniform|const)\s+(?:highp\s+|mediump\s+)?\w+\s+(\w+)/g)) steady.add(m[1]);
  /** The functions that take a difference themselves, or call one that does. */
  const takes = new Set<string>();
  const asks = (code: string): boolean => DIFFERENCE.test(code) || [...code.matchAll(/\b(\w+)\s*\(/g)].some((m) => takes.has(m[1]));
  for (let n = -1; n !== takes.size; ) {
    n = takes.size;
    for (const f of all) if (f.name !== 'turning' && asks(f.body)) takes.add(f.name);
  }
  const stray: string[] = [];
  for (const { name, body } of all) {
    if (name === 'turning') continue;
    let left = false;
    /** One statement at `i`; `some`: only some pixels come here. Returns where the next one starts. */
    const statement = (s: string, i: number, some: boolean, own: ReadonlySet<string>): number => {
      while (/\s|;/.test(s[i] ?? '')) i++;
      if (i >= s.length) return i;
      const say = (code: string): void => {
        if ((some || left) && asks(code)) stray.push(`${name}: ${code.trim().replace(/\s+/g, ' ')}`);
      };
      const rest = s.slice(i);
      if (rest[0] === '{') {
        const end = closes(s, i);
        const inner = s.slice(i + 1, end);
        for (let k = 0; k < inner.length; ) k = statement(inner, k, some, own);
        return end + 1;
      }
      const head = /^(if|for|while)\s*\(/.exec(rest);
      if (head) {
        const open = i + head[0].length - 1;
        const end = closes(s, open);
        const test = s.slice(open + 1, end);
        say(test);
        const mine = new Set(own);
        for (const m of test.matchAll(/\b(?:int|uint|float)\s+(\w+)\s*=/g)) mine.add(m[1]);
        const names = test.replace(/\b\d[\w.]*|\.\w+/g, ' ').match(/[A-Za-z_]\w*/g) ?? [];
        const split = some || !names.every((x) => steady.has(x) || mine.has(x));
        const next = statement(s, end + 1, split, mine);
        const other = /^\s*else\b/.exec(s.slice(next));
        return head[1] === 'if' && other ? statement(s, next + other[0].length, split, mine) : next;
      }
      const end = s.indexOf(';', i);
      const line = s.slice(i, end < 0 ? s.length : end);
      say(line);
      if (some && /^(?:return|discard)\b/.test(line)) left = true;
      return end < 0 ? s.length : end + 1;
    };
    for (let k = 0; k < body.length; ) k = statement(body, k, false, new Set());
  }
  return stray;
}

/** The places of a shader that call pow() themselves. */
export function barePowers(source: string): string[] {
  return functions(bare(source))
    .filter((f) => f.name !== 'power')
    .flatMap((f) => f.body.split('\n').filter((l) => /\bpow\s*\(/.test(l)).map((l) => `${f.name}: ${l.trim()}`));
}

/**
 * For Page.addInitScript(): every shader wrapped, and every draw call given twice while __strict.on is set. It stands on
 * its own, as it runs in the page.
 */
export function strictShaders(): void {
  // What may be asked for, one bit each. The last three are notes on what comes out: a light that is no number or has no
  // end, one below nothing (by more than the last pass's half step of noise), and a point of the vertex shader's that is
  // no number.
  const KINDS = ['a power of less than nothing', 'the root of less than nothing', 'the logarithm of nothing or less', 'an arcsine past one', 'the direction of nothing', 'the angle of nothing', 'light that is no number', 'light below nothing', 'a point that is no number'];
  // (a hair under nothing is what power() is there for; a whole step under it is a mistake that it would hide)
  const NOTES = `
uint notes_ = 0u;
void note_(bool b, uint k) { if (b) notes_ |= 1u << k; }
float power_(float x, float y) { note_(!(x > -1e-3), 0u); return power(x, y); }
vec3 power_(vec3 x, vec3 y) { note_(!(min(x.x, min(x.y, x.z)) > -1e-3), 0u); return power(x, y); }
float sqrt_(float x) { note_(!(x >= 0.0), 1u); return sqrt(x); }
vec2 sqrt_(vec2 x) { note_(!(min(x.x, x.y) >= 0.0), 1u); return sqrt(x); }
vec3 sqrt_(vec3 x) { note_(!(min(x.x, min(x.y, x.z)) >= 0.0), 1u); return sqrt(x); }
float inversesqrt_(float x) { note_(!(x > 0.0), 1u); return inversesqrt(x); }
float log_(float x) { note_(!(x > 0.0), 2u); return log(x); }
float log2_(float x) { note_(!(x > 0.0), 2u); return log2(x); }
vec2 log2_(vec2 x) { note_(!(min(x.x, x.y) > 0.0), 2u); return log2(x); }
float asin_(float x) { note_(!(abs(x) <= 1.0), 3u); return asin(x); }
float acos_(float x) { note_(!(abs(x) <= 1.0), 3u); return acos(x); }
vec2 normalize_(vec2 v) { note_(!(dot(v, v) > 0.0), 4u); return normalize(v); }
vec3 normalize_(vec3 v) { note_(!(dot(v, v) > 0.0), 4u); return normalize(v); }
float atan_(float y, float x) { note_(x == 0.0 && y == 0.0, 5u); return atan(y, x); }
float atan_(float x) { return atan(x); }
`;
  const strict: Strict = { on: false, drawn: [], found: [], sources: [], plain: [] };
  window.__strict = strict;
  const proto = WebGL2RenderingContext.prototype;
  const { createShader, shaderSource, attachShader } = proto;
  const vertex = new WeakSet<WebGLShader>();
  const shaders = new WeakMap<WebGLShader, number>();
  const programs = new WeakMap<WebGLProgram, number>();
  proto.createShader = function (type) {
    const s = createShader.call(this, type);
    if (s && type === this.VERTEX_SHADER) vertex.add(s);
    return s;
  };
  proto.shaderSource = function (shader, source) {
    const isVertex = vertex.has(shader);
    if (!isVertex) {
      if (!strict.sources.includes(source)) strict.sources.push(source);
      shaders.set(shader, strict.sources.indexOf(source));
    }
    // power() stands in every shader of the game (src/render/glsl.ts, HEADER); what follows its definitions is wrapped
    const head = /vec3 power\(vec3 x, vec3 y\)[^\n]*\n/.exec(source);
    const out = /\bout vec4 (\w+)\s*;/.exec(source)?.[1];
    if (!head || !/void main\s*\(\s*\)/.test(source) || (!isVertex && !out)) {
      strict.plain.push(source);
      shaderSource.call(this, shader, source);
      return;
    }
    const cut = head.index + head[0].length;
    const body = source
      .slice(cut)
      .replace(/\b(power|sqrt|inversesqrt|log2?|asin|acos|normalize|atan)(?=\s*\()/g, '$1_')
      .replace(/void main\s*\(\s*\)/, 'void main_()');
    const end = isVertex
      ? 'void main() { main_(); note_(any(isnan(gl_Position)) || any(isinf(gl_Position)), 8u); vNotes_ = float(notes_); }'
      : `void main() {
  main_();
  if (uNotes_ < 0.5) return;
  vec4 c = ${out};
  bool none = any(isnan(c)) || any(isinf(c));
  note_(none, 6u);
  note_(!none && min(c.r, min(c.g, c.b)) < -2.5e-3, 7u);
  uint all = notes_ | uint(vNotes_ + 0.5);
  ${out} = vec4(all & 1u, (all >> 1) & 15u, all >> 5, all == 0u ? 0.0 : 1.0);
}`;
    // (what the vertex shader noted is the same at the three corners in all but a few pixels: a share of it is rounded)
    shaderSource.call(this, shader, `${source.slice(0, cut)}${isVertex ? 'out float vNotes_;' : 'in float vNotes_;\nuniform float uNotes_;'}\n${NOTES}${body}\n${end}\n`);
  };
  proto.attachShader = function (program, shader) {
    const n = shaders.get(shader);
    if (n !== undefined) programs.set(program, n);
    attachShader.call(this, program, shader);
  };

  interface Target {
    /** Where it is drawn, with as many samples as the game's own target, and where it is read. */
    draw: WebGLFramebuffer;
    read: WebGLFramebuffer;
    texels: Float32Array;
  }
  const targets = new Map<string, Target>();
  const target = (gl: WebGL2RenderingContext, w: number, h: number, samples: number): Target => {
    const key = [w, h, samples].join();
    const made = targets.get(key);
    if (made) return made;
    const before = { tex: gl.getParameter(gl.TEXTURE_BINDING_2D), rb: gl.getParameter(gl.RENDERBUFFER_BINDING) };
    const read = gl.createFramebuffer();
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    gl.bindTexture(gl.TEXTURE_2D, before.tex);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, read);
    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    let draw = read;
    if (samples > 0) {
      draw = gl.createFramebuffer();
      const rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h);
      gl.bindRenderbuffer(gl.RENDERBUFFER, before.rb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw);
      gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    }
    const t = { draw, read, texels: new Float32Array(w * h * 4) };
    targets.set(key, t);
    return t;
  };

  const places = new WeakMap<WebGLProgram, WebGLUniformLocation | null>();
  const again = (gl: WebGL2RenderingContext, issue: () => void): void => {
    const program = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null;
    if (!program) return;
    if (!places.has(program)) places.set(program, gl.getUniformLocation(program, 'uNotes_'));
    const place = places.get(program);
    if (!place) return;
    const shader = programs.get(program) ?? -1;
    if (!strict.drawn.includes(shader)) strict.drawn.push(shader);
    const view = gl.getParameter(gl.VIEWPORT) as Int32Array;
    const [w, h] = [view[0] + view[2], view[1] + view[3]];
    const drawn = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    const readFrom = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    const pack = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
    const tests = [gl.DEPTH_TEST, gl.SCISSOR_TEST, gl.STENCIL_TEST, gl.SAMPLE_ALPHA_TO_COVERAGE, gl.BLEND].filter((c) => gl.isEnabled(c));
    const equation = [gl.getParameter(gl.BLEND_EQUATION_RGB), gl.getParameter(gl.BLEND_EQUATION_ALPHA)] as const;
    const colours = gl.getParameter(gl.COLOR_WRITEMASK) as [boolean, boolean, boolean, boolean];
    const depths = gl.getParameter(gl.DEPTH_WRITEMASK) as boolean;
    const clear = gl.getParameter(gl.COLOR_CLEAR_VALUE) as Float32Array;
    const t = target(gl, w, h, gl.getParameter(gl.SAMPLES) as number);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.draw);
    for (const c of tests) gl.disable(c);
    gl.depthMask(false);
    gl.colorMask(true, true, true, true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    // the largest note stays, whatever else is drawn over that pixel
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.uniform1f(place, 1);
    issue();
    gl.uniform1f(place, 0);
    gl.disable(gl.BLEND);
    gl.blendEquationSeparate(...equation);
    if (t.draw !== t.read) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.draw);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.read);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.read);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, t.texels);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, readFrom);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, drawn);
    for (const c of tests) gl.enable(c);
    gl.depthMask(depths);
    gl.colorMask(...colours);
    gl.clearColor(clear[0], clear[1], clear[2], clear[3]);

    const px = t.texels;
    let notes = 0;
    let pixels = 0;
    const at: [number, number][] = [];
    for (let i = 0; i < px.length; i += 4) {
      const share = px[i + 3];
      if (share === 0) continue;
      pixels++;
      // (with several samples to a pixel some may have noted nothing: what is read is their mean)
      notes |= Math.ceil(px[i] / share - 0.01) | (Math.ceil(px[i + 1] / share - 0.01) << 1) | (Math.ceil(px[i + 2] / share - 0.01) << 5);
      if (at.length < 3) at.push([(i / 4) % w, h - 1 - Math.floor(i / 4 / w)]);
    }
    if (pixels > 0) strict.found.push({ shader, asked: KINDS.filter((_, k) => (notes >> k) & 1), pixels, at });
  };
  // (a call with nothing in it, such as a pool of sparks with none in the air, draws nothing and shows nothing)
  const { drawElements, drawArrays, drawElementsInstanced, drawArraysInstanced } = proto;
  proto.drawElements = function (...a) {
    drawElements.apply(this, a);
    if (strict.on && a[1] > 0) again(this, () => drawElements.apply(this, a));
  };
  proto.drawArrays = function (...a) {
    drawArrays.apply(this, a);
    if (strict.on && a[2] > 0) again(this, () => drawArrays.apply(this, a));
  };
  proto.drawElementsInstanced = function (...a) {
    drawElementsInstanced.apply(this, a);
    if (strict.on && a[1] > 0 && a[4] > 0) again(this, () => drawElementsInstanced.apply(this, a));
  };
  proto.drawArraysInstanced = function (...a) {
    drawArraysInstanced.apply(this, a);
    if (strict.on && a[2] > 0 && a[3] > 0) again(this, () => drawArraysInstanced.apply(this, a));
  };
}
