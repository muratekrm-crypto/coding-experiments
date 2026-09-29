// Which frame of a film makes its poster: a hand-picked [scene, fraction], or else the strongest
// wide scene by kit (coverage kits caught in their establishing wide). Shared by stills.js and
// qa-films.js.
const SCORE = { atomic: 10, city: 9.5, battle: 9, naval: 9, air: 9, landing: 9, street: 8.5, flag: 8, train: 7.5, conference: 7, enigma: 6.5, speech: 6, warroom: 5.5, radio: 5, memorial: 4.5, signing: 3, portrait: 3, telegram: 2, map: 1 };
const COVER = { conference: 1, speech: 1, radio: 1, warroom: 1, train: 0 };
const POSTER = {
  '1939-09': [2, 0.03], // the Reichstag session in the Kroll Opera House
  '1939-12': [3, 0.5], // Suomussalmi, the snowbound forest road
  '1940-01': [1, 0.5], // the Winter War: Finnish ski troops and the motti
  '1940-04': [4, 0.5], // Narvik fjord
  '1940-05': [6, 0.5], // the beaches of Dunkirk
  '1940-06': [5, 0.5], // the Compiègne carriage
  '1940-08': [2, 0.8], // the Battle of Britain over a Kent harvest field
  '1940-10': [1, 0.5], // Hendaye: Hitler meets Franco at the station
  '1941-01': [2, 0.8], // HMS Illustrious hit
  '1941-03': [5, 0.8], // Matapan under searchlights
  '1941-04': [0, 0.5], // Belgrade burning
  '1941-05': [3, 0.8], // paratroopers over Crete
  '1942-04': [5, 0.5], // the Doolittle raid over Tokyo
  '1942-05': [2, 0.8], // the Shoho burning in the Coral Sea
  '1942-06': [2, 0.8], // a Japanese carrier burning at Midway
  '1942-09': [6, 0.5], // Pavlov's House
  '1942-10': [1, 0.25], // the A4 launch at Peenemünde
  '1942-12': [1, 0.05], // Chicago Pile-1
  '1943-04': [4, 0.7], // Yamamoto shot down over Bougainville
  '1943-05': [4, 0.8], // the Dams raid
  '1943-06': [1, 0.5], // Cologne across the Rhine
  '1943-08': [2, 0.3], // Ploiești at treetop height
  '1944-02': [1, 0.5], // Big Week
  '1944-03': [4, 0.3], // the Chindwin crossing
  '1944-04': [6, 0.8], // Lyme Bay
  '1944-05': [1, 0.62], // the Polish flag over Monte Cassino
  '1944-06': [3, 0.5], // the D-Day armada
  '1944-07': [5, 0.5], // Majdanek liberated
  '1944-09': [4, 0.3], // Market Garden
  '1944-11': [2, 0.8], // the Tirpitz at Tromsø
  '1944-12': [2, 0.5], // the Ardennes in snow
  '1945-02': [4, 0.62], // the flag on Suribachi
  '1945-05': [0, 0.6], // the red flag over the Reichstag
  '1945-07': [1, 0.62], // Trinity at dawn
  '1945-08': [1, 0.6], // the cloud over Hiroshima
  '1945-09': [1, 0.05], // the surrender on the Missouri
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
