/** The graphics card can take everything away: another program needs it, or the computer slept. The page gets a new one soon. */

const KINDS = ['Buffer', 'Framebuffer', 'Program', 'Renderbuffer', 'Shader', 'Texture', 'VertexArray'] as const;

/**
 * Three.js frees old things when they are replaced, also those that went with a lost context, and the browser complains
 * about each of them. After the first loss only what is still there is freed.
 */
export function freeOnlyWhatIsThere(gl: WebGL2RenderingContext): void {
  const own = gl as unknown as Record<string, (thing: unknown) => unknown>;
  for (const kind of KINDS) {
    const free = own[`delete${kind}`] as (thing: unknown) => unknown;
    const isThere = own[`is${kind}`] as (thing: unknown) => unknown;
    own[`delete${kind}`] = (thing) => {
      if (thing && isThere.call(gl, thing)) free.call(gl, thing);
    };
  }
}
