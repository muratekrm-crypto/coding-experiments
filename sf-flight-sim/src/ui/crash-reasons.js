// Localizes the flight model's English crash sentences ("Collided with Salesforce Tower",
// "Ditched in the Bay", "Hard landing", …) for the crash screen.

// Generic obstacle nouns the flight/world modules may use after "Collided with …".
const NOUNS_TR = {
  'a building': 'bir bina',
  'an obstacle': 'bir engel',
  obstacle: 'bir engel',
  building: 'bir bina',
  buildings: 'binalar',
  terrain: 'arazi',
  'the terrain': 'arazi',
  'the ground': 'zemin',
  ground: 'zemin',
  'a tree': 'bir ağaç',
  trees: 'ağaçlar',
  'a tower': 'bir kule',
  'a crane': 'bir vinç',
  'a ship': 'bir gemi',
  'a boat': 'bir tekne',
  'a ferry': 'bir feribot',
  'an aircraft': 'bir uçak',
  'a parked aircraft': 'park hâlindeki bir uçak',
  'parked aircraft': 'park hâlindeki uçak',
  'a hangar': 'bir hangar',
  'the control tower': 'kontrol kulesi',
  'a bridge': 'bir köprü',
  'a bridge cable': 'bir köprü kablosu',
  'a bridge tower': 'bir köprü kulesi',
  'a power line': 'bir enerji hattı',
  'a mast': 'bir direk',
  'a light pole': 'bir aydınlatma direği',
};

const strip = (s) => s.trim().replace(/[.!]+$/, '');

/**
 * @param {string|null|undefined} reason English sentence from state.crashReason
 * @param {(key:string, vars?:object)=>string} t translator
 * @param {'tr'|'en'} lang
 * @param {Array<{name:{tr,en}}>} [landmarks] ctx.landmarks.list — for localized landmark names
 * @returns {{text:string, kind:string}} kind: collision|building|water|hardLanding|terrain|… (icon/colour hint)
 */
export function localizeCrashReason(reason, t, lang, landmarks = []) {
  const r = classify(reason, t, lang, landmarks);
  // sentences always start with a capital letter ("bir engel ile …" -> "Bir engel ile …")
  r.text = r.text.charAt(0).toLocaleUpperCase(lang === 'tr' ? 'tr' : 'en') + r.text.slice(1);
  return r;
}

function classify(reason, t, lang, landmarks) {
  const raw = strip(String(reason ?? ''));
  if (!raw) return { text: t('crash.generic'), kind: 'generic' };
  const nameOf = (en) => {
    const s = strip(en);
    if (lang !== 'tr') return s;
    const lm = landmarks?.find?.((l) => typeof l?.name === 'object' && l.name.en?.toLowerCase() === s.toLowerCase());
    if (lm) return lm.name.tr ?? s;
    return NOUNS_TR[s.toLowerCase()] ?? s;
  };
  let m;
  // "Crashed on the airfield" (flight model: an impact on runway / taxiway / apron pavement)
  if (/crash(?:ed)? (?:on|at|onto) the (?:airfield|airport|runway|taxiway|apron)/i.test(raw)) return { text: t('crash.airfield'), kind: 'terrain' };
  if ((m = raw.match(/^(?:collided|collision) with (.+)$/i)) || (m = raw.match(/^(?:hit|struck|crashed into|flew into) (.+)$/i))) {
    const what = m[1];
    if (/^(the )?(terrain|ground|hillside|mountain|hill)s?$/i.test(what)) return { text: t('crash.terrain'), kind: 'terrain' };
    if (/^(the )?(water|sea|bay|ocean|pacific)$/i.test(what)) return { text: t('crash.water'), kind: 'water' };
    if (/^(a |the )?buildings?$/i.test(what)) return { text: t('crash.building'), kind: 'building' };
    return { text: t('crash.collidedWith', { name: nameOf(what) }), kind: /building/i.test(what) ? 'building' : 'collision' };
  }
  if ((m = raw.match(/ditched in(?:to)? the (.+)$/i))) {
    const where = m[1].toLowerCase();
    if (where.includes('pacific') || where.includes('ocean')) return { text: t('crash.ditchedPacific'), kind: 'water' };
    if (where.includes('bay')) return { text: t('crash.ditchedBay'), kind: 'water' };
    return { text: t('crash.ditchedWater'), kind: 'water' };
  }
  if (/ditch|water|sea\b|splash/i.test(raw)) return { text: t('crash.ditchedWater'), kind: 'water' };
  if (/hard landing|landed too hard|vertical speed/i.test(raw)) return { text: t('crash.hardLanding'), kind: 'hardLanding' };
  if (/gear[- ]?up|belly/i.test(raw)) return { text: t('crash.bellyLanding'), kind: 'hardLanding' };
  if (/nose ?(gear|wheel)?.*(first|collapse)|nose strike|prop strike|propeller/i.test(raw)) return { text: t('crash.noseStrike'), kind: 'hardLanding' };
  if (/wing ?(tip)? ?strike|wingtip|wing hit/i.test(raw)) return { text: t('crash.wingStrike'), kind: 'hardLanding' };
  if (/building/i.test(raw)) return { text: t('crash.building'), kind: 'building' };
  if (/overstress|over-?g|structural|g[- ]?load|airframe|wing (failure|broke|separated)/i.test(raw)) return { text: t('crash.overstress'), kind: 'overstress' };
  if (/overrun|ran off|runway excursion|off the runway/i.test(raw)) return { text: t('crash.runwayExcursion'), kind: 'terrain' };
  if (/terrain|ground|cfit|mountain|hill/i.test(raw)) return { text: t('crash.terrain'), kind: 'terrain' };
  if (/tree/i.test(raw)) return { text: t('crash.collidedWith', { name: nameOf('a tree') }), kind: 'collision' };
  if (/out of (the )?(map|world|bounds)|left the (map|world)/i.test(raw)) return { text: t('crash.outOfBounds'), kind: 'generic' };
  // unknown sentence: English as-is (it is already human readable)
  return { text: lang === 'tr' ? `${t('crash.generic')} (${raw})` : raw, kind: 'generic' };
}
