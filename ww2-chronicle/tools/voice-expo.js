// Ship the exposure each radio/speech set measured on itself, so the player can skip the probe
// renders when a set is built. Input: the voice_expo.json written by tools/qa-films.js.
// Usage: node tools/voice-expo.js <voice_expo.json>  -> assets/film/voice3d_expo.js
const fs = require('fs');
const src = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const keys = Object.keys(src).sort();
const body = keys.map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(src[k])},`).join('\n');
fs.writeFileSync(
  'assets/film/voice3d_expo.js',
  `/* WW2 Chronicle — exposures of the radio and speech sets, measured once by rendering each camera
   set-up (tools/qa-films.js, tools/voice-expo.js). voice3d.js uses them instead of probing again;
   a set whose set-ups no longer match is probed as before. */
window.NF = window.NF || {};
window.NF.VOICE_EXPO = {
${body}
};
`
);
console.log(keys.length, 'sets -> assets/film/voice3d_expo.js');
