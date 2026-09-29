// Which frame of a film makes its poster: a hand-picked [scene, fraction], or else the strongest
// wide scene by kit (coverage kits caught in their establishing wide). Shared by stills.js and
// qa-films.js.
const SCORE = { atomic: 10, city: 9.5, battle: 9, naval: 9, air: 9, landing: 9, street: 8.5, flag: 8, train: 7.5, conference: 7, enigma: 6.5, speech: 6, warroom: 5.5, radio: 5, memorial: 4.5, signing: 3, portrait: 3, telegram: 2, map: 1 };
const COVER = { conference: 1, speech: 1, radio: 1, warroom: 1, train: 0 };
const POSTER = {
  '1944-05': [1, 0.62], // the Polish flag over Monte Cassino
  '1945-02': [4, 0.62], // the flag on Suribachi
  '1945-05': [0, 0.6], // the red flag over the Reichstag
  '1945-07': [1, 0.62], // Trinity at dawn
  '1945-08': [1, 0.6], // the cloud over Hiroshima
  '1944-06': [4, 0.3], // Omaha from the surf
};
function pick(id, starts) {
  if (POSTER[id]) return POSTER[id];
  let best = -1, i = 0;
  starts.forEach((s, k) => {
    const sc = (SCORE[s.kit] || 0) - k * 0.01;
    if (sc > best) {
      best = sc;
      i = k;
    }
  });
  return [i, COVER[starts[i].kit] ? 0.05 : 0.5];
}
module.exports = { pick, SCORE, COVER, POSTER };
