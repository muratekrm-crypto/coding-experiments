/** The renderer's counters in one line of text. */
const count = (value) => value.toLocaleString('en-US');

export function describeLook({ calls, tris, textures, texMB, targetMB, bufferMB }) {
  return `calls ${count(calls)}  triangles ${count(tris)}  textures ${count(textures)}  `
    + `texture MB ${texMB.toFixed(1)} (${targetMB.toFixed(1)} drawn into)  buffer MB ${bufferMB.toFixed(1)}`;
}
