// UI strings (Turkish default, English). Aviation abbreviations (KT, FT, FPM, HDG, ILS, PAPI, N1,
// GS, DME, RA, AoA …) and the classic cockpit annunciations (PULL UP, STALL, …) stay English in
// both languages — that is how real cockpits read. Every key MUST have both languages
// (enforced by i18n.test.js, which also checks that every t('key') used in src/ui exists).

export const LANGS = ['tr', 'en'];

export const STRINGS = {
  // ---- start menu --------------------------------------------------------------------------
  'menu.subtitle': { tr: "San Francisco Körfezi · SFO'dan kalkış", en: 'San Francisco Bay Area · Departing SFO' },
  'menu.tab.free': { tr: 'Serbest uçuş', en: 'Free flight' },
  'menu.tab.missions': { tr: 'Görevler', en: 'Missions' },
  'menu.tab.settings': { tr: 'Ayarlar', en: 'Settings' },
  'menu.aircraft': { tr: 'Uçak', en: 'Aircraft' },
  'menu.spawn': { tr: 'Başlangıç noktası', en: 'Starting point' },
  'menu.conditions': { tr: 'Koşullar', en: 'Conditions' },
  'menu.fly': { tr: 'UÇUŞA BAŞLA', en: 'FLY' },
  'menu.flyMission': { tr: 'GÖREVE BAŞLA', en: 'START MISSION' },
  'menu.continue': { tr: 'DEVAM ET', en: 'CONTINUE' },
  'menu.newFlight': { tr: 'Yeni uçuş', en: 'New flight' },
  'menu.selected': { tr: 'Seçili', en: 'Selected' },
  'menu.firstFlight': { tr: 'İlk uçuşun mu?', en: 'First flight?' },
  'menu.missionsIntro': {
    tr: 'Halkalardan geç, rekor kır. Her görev uygun başlangıç noktasını kendisi seçer.',
    en: 'Fly through the rings and set records. Each mission picks its own starting point.',
  },
  'menu.freeFlightCard': { tr: 'Görev yok — istediğin yere uç', en: 'No mission — fly anywhere you like' },
  'menu.best': { tr: 'En iyi', en: 'Best' },
  'menu.notFlown': { tr: 'Henüz uçulmadı', en: 'Not flown yet' },
  'menu.difficulty.easy': { tr: 'Kolay', en: 'Easy' },
  'menu.difficulty.medium': { tr: 'Orta', en: 'Medium' },
  'menu.difficulty.hard': { tr: 'Zor', en: 'Hard' },
  'menu.missionSelected': { tr: 'Görev: {name}', en: 'Mission: {name}' },
  'menu.enterToFly': { tr: 'Enter ile başla', en: 'Press Enter to fly' },
  'menu.credits': { tr: 'Veri kaynakları', en: 'Data' },
  'menu.kind.runway': { tr: 'Pistte', en: 'On runway' },
  'menu.kind.gate': { tr: 'Kapıda', en: 'At gate' },
  'menu.kind.air': { tr: 'Havada', en: 'Airborne' },
  'menu.kind.approach': { tr: 'Yaklaşmada', en: 'On approach' },
  'menu.stat.span': { tr: 'Kanat', en: 'Span' },
  'menu.stat.engine': { tr: 'Motor', en: 'Engine' },
  'menu.engine.piston': { tr: 'Pistonlu', en: 'Piston' },
  'menu.engine.jet': { tr: 'Jet', en: 'Jet' },
  'menu.engine.count': { tr: '{n}× {type}', en: '{n}× {type}' },

  // first-flight hint steps
  'hint.throttle': { tr: 'gaz ver (basılı tut)', en: 'throttle up (hold)' },
  'hint.rotate': { tr: '{vr} kt’da burnu kaldır', en: 'rotate at {vr} kt' },
  'hint.rotateMetric': { tr: '{vr} km/sa hızda burnu kaldır', en: 'rotate at {vr} km/h' },
  'hint.gear': { tr: 'iniş takımını topla', en: 'retract the gear' },
  'hint.flaps': { tr: 'flapları topla', en: 'flaps up' },
  'hint.help': { tr: 'tüm kontroller', en: 'all controls' },

  // ---- conditions --------------------------------------------------------------------------
  'cond.time': { tr: 'Günün saati', en: 'Time of day' },
  'cond.sunrise': { tr: 'Gün doğumu', en: 'Sunrise' },
  'cond.sunset': { tr: 'Gün batımı', en: 'Sunset' },
  'cond.fog': { tr: 'Karl the Fog', en: 'Karl the Fog' },
  'cond.fogHint': { tr: 'San Francisco’nun ünlü deniz sisi', en: 'San Francisco’s famous marine fog' },
  'cond.clouds': { tr: 'Bulutlar', en: 'Clouds' },
  'tod.night': { tr: 'Gece', en: 'Night' },
  'tod.dawn': { tr: 'Şafak', en: 'Dawn' },
  'tod.sunrise': { tr: 'Gün doğumu', en: 'Sunrise' },
  'tod.morning': { tr: 'Sabah', en: 'Morning' },
  'tod.noon': { tr: 'Öğle', en: 'Midday' },
  'tod.afternoon': { tr: 'Öğleden sonra', en: 'Afternoon' },
  'tod.golden': { tr: 'Altın saat', en: 'Golden hour' },
  'tod.sunset': { tr: 'Gün batımı', en: 'Sunset' },
  'tod.dusk': { tr: 'Alacakaranlık', en: 'Dusk' },
  'fog.none': { tr: 'Yok', en: 'None' },
  'fog.light': { tr: 'Hafif pus', en: 'Light haze' },
  'fog.moderate': { tr: 'Sis kıyıda', en: 'Fog on the coast' },
  'fog.thick': { tr: 'Yoğun sis', en: 'Thick fog' },
  'fog.karl': { tr: 'Karl geldi!', en: 'Karl is here!' },
  'clouds.clear': { tr: 'Açık', en: 'Clear' },
  'clouds.few': { tr: 'Az bulutlu', en: 'Few' },
  'clouds.scattered': { tr: 'Parçalı bulutlu', en: 'Scattered' },
  'clouds.broken': { tr: 'Çok bulutlu', en: 'Broken' },
  'clouds.overcast': { tr: 'Kapalı', en: 'Overcast' },

  // ---- settings ----------------------------------------------------------------------------
  'set.display': { tr: 'Görüntü', en: 'Display' },
  'set.flying': { tr: 'Uçuş', en: 'Flying' },
  'set.world': { tr: 'Dünya ve ses', en: 'World & sound' },
  'set.quality': { tr: 'Grafik kalitesi', en: 'Graphics quality' },
  'q.low': { tr: 'Düşük', en: 'Low' },
  'q.medium': { tr: 'Orta', en: 'Medium' },
  'q.high': { tr: 'Yüksek', en: 'High' },
  'set.units': { tr: 'Birimler', en: 'Units' },
  'units.imperial': { tr: 'Havacılık (kt)', en: 'Aviation (kt)' },
  'units.metric': { tr: 'Metrik (km/sa)', en: 'Metric (km/h)' },
  'set.lang': { tr: 'Dil', en: 'Language' },
  'set.hud': { tr: 'HUD göster', en: 'Show HUD' },
  'set.hudDesc': { tr: 'Uçuş göstergeleri ve harita (H)', en: 'Flight instruments and map (H)' },
  'set.assist': { tr: 'Uçuş asistanı', en: 'Flight assist' },
  'set.assistDesc': { tr: 'Yatış tutma, otomatik trim, yaw damper', en: 'Bank hold, auto-trim, yaw damper' },
  'set.invert': { tr: 'Pitch ekseni ters', en: 'Invert pitch' },
  'set.invertDesc': { tr: 'Yukarı ok burnu kaldırır', en: 'Up arrow raises the nose' },
  'set.traffic': { tr: 'Trafik', en: 'Traffic' },
  'set.trafficDesc': { tr: 'Uçaklar, tekneler ve araçlar', en: 'Aircraft, boats and cars' },
  'set.callouts': { tr: 'Anonslar', en: 'Callouts' },
  'set.calloutsDesc': { tr: 'Sesli irtifa anonsları ve telsiz', en: 'Spoken altitude callouts and radio' },
  'set.volume': { tr: 'Ses düzeyi', en: 'Volume' },

  // ---- pause -------------------------------------------------------------------------------
  'pause.title': { tr: 'Duraklatıldı', en: 'Paused' },
  'pause.resume': { tr: 'Devam et', en: 'Resume' },
  'pause.restart': { tr: 'Yeniden başla', en: 'Restart' },
  'pause.help': { tr: 'Kontroller', en: 'Controls' },
  'pause.menu': { tr: 'Ana menü', en: 'Main menu' },
  'pause.abort': { tr: 'Görevi bırak', en: 'Abandon mission' },
  'pause.activeMission': { tr: 'Aktif görev', en: 'Active mission' },
  'pause.settings': { tr: 'Ayarlar', en: 'Settings' },

  // ---- help --------------------------------------------------------------------------------
  'help.title': { tr: 'Kontroller', en: 'Controls' },
  'help.close': { tr: 'Kapat', en: 'Close' },
  'help.subtitle': {
    tr: 'Tuşlar klavye düzeninden bağımsızdır (Türkçe Q’da da çalışır).',
    en: 'Keys are layout independent (they work on any keyboard layout).',
  },
  'help.gamepad': { tr: 'Gamepad desteklenir (standart eşleme)', en: 'Gamepads supported (standard mapping)' },
  'help.touch': {
    tr: 'Dokunmatik: sağda sanal kumanda kolu, solda gaz kolu, butonlar kenarda.',
    en: 'Touch: virtual stick on the right, throttle lever on the left, buttons along the edge.',
  },
  'group.flight': { tr: 'Uçuş kontrolleri', en: 'Flight controls' },
  'group.engine': { tr: 'Motor', en: 'Engine' },
  'group.systems': { tr: 'Sistemler', en: 'Systems' },
  'group.camera': { tr: 'Kamera', en: 'Camera' },
  'group.ui': { tr: 'Arayüz', en: 'Interface' },
  'group.sim': { tr: 'Simülasyon', en: 'Simulation' },
  'group.ground': { tr: 'Yerde', en: 'On the ground' },
  'group.gamepad': { tr: 'Gamepad', en: 'Gamepad' },
  'group.other': { tr: 'Diğer', en: 'Other' },
  'key.hud': { tr: 'HUD aç / kapat', en: 'HUD on / off' },
  'key.map': { tr: 'Harita küçük / büyük', en: 'Map small / large' },
  'key.help': { tr: 'Kontroller (bu ekran)', en: 'Controls (this screen)' },
  'key.time': { tr: 'Günün saatini değiştir', en: 'Cycle time of day' },
  'key.pause': { tr: 'Duraklat / menü', en: 'Pause / menu' },
  'key.reset': { tr: 'Başlangıç noktasından yeniden başla', en: 'Restart at the spawn point' },
  'key.camera': { tr: 'Sonraki / önceki kamera', en: 'Next / previous camera' },
  'key.replay': { tr: 'Anlık tekrar (son 30 sn)', en: 'Instant replay (last 30 s)' },
  'key.look': { tr: 'Etrafa bak · yakınlaş · ortala', en: 'Look around · zoom · recentre' },
  'key.mouse': { tr: 'Fare sürükle · tekerlek · çift tık', en: 'Mouse drag · wheel · double-click' },
  'keyname.space': { tr: 'Boşluk', en: 'Space' },
  'keyname.or': { tr: 'veya', en: 'or' },

  // ---- crash -------------------------------------------------------------------------------
  'crash.title': { tr: 'KAZA', en: 'CRASH' },
  'crash.retry': { tr: 'Tekrar dene', en: 'Try again' },
  'crash.replay': { tr: 'Tekrar izle', en: 'Watch replay' },
  'crash.menu': { tr: 'Ana menü', en: 'Main menu' },
  'crash.impactSpeed': { tr: 'Çarpma hızı', en: 'Impact speed' },
  'crash.impactVs': { tr: 'Dikey hız', en: 'Vertical speed' },
  'crash.flightTime': { tr: 'Uçuş süresi', en: 'Flight time' },
  'crash.missionFailed': { tr: 'Görev başarısız', en: 'Mission failed' },
  'crash.replaying': { tr: 'Tekrar oynatılıyor · çıkmak için V', en: 'Replay · press V to exit' },
  'crash.collided': { tr: '{name} ile çarpıştı', en: 'Collided with {name}' },
  'crash.ditchedBay': { tr: 'Körfez’e düştü', en: 'Ditched in the Bay' },
  'crash.ditchedPacific': { tr: 'Pasifik Okyanusu’na düştü', en: 'Ditched in the Pacific' },
  'crash.ditched': { tr: 'Suya düştü ({place})', en: 'Ditched in {place}' },
  'crash.hardLanding': { tr: 'Sert iniş', en: 'Hard landing' },
  'crash.gearUp': { tr: 'İniş takımları kapalı iniş', en: 'Gear-up landing' },
  'crash.terrain': { tr: 'Araziye çarptı', en: 'Flew into terrain' },
  'crash.water': { tr: 'Suya çarptı', en: 'Hit the water' },
  'crash.tailStrike': { tr: 'Kuyruk yere sürttü', en: 'Tail strike' },
  'crash.wingStrike': { tr: 'Kanat ucu yere çarptı', en: 'Wingtip strike' },
  'crash.noseStrike': { tr: 'Burun yere çarptı', en: 'Nose strike' },
  'crash.structural': { tr: 'Yapısal hasar (aşırı yük)', en: 'Structural failure (overstressed)' },
  'crash.tippedOver': { tr: 'Uçak devrildi', en: 'Tipped over' },
  'crash.inverted': { tr: 'Ters dönmüş halde düştü', en: 'Crashed inverted' },
  'crash.propStrike': { tr: 'Pervane yere çarptı', en: 'Prop strike' },
  'crash.enginePod': { tr: 'Motor yere sürttü', en: 'Engine pod struck the ground' },
  'crash.overspeed': { tr: 'Aşırı hız — yapısal hasar', en: 'Overspeed — structural failure' },
  'crash.runway': { tr: 'Pistten çıktı', en: 'Ran off the runway' },
  'crash.bounds': { tr: 'Harita sınırının dışına çıktı', en: 'Left the map' },
  'crash.unknown': { tr: 'Uçak ağır hasar gördü', en: 'The aircraft was destroyed' },

  // ---- toasts ------------------------------------------------------------------------------
  'toast.gearDown': { tr: 'İniş takımı indirildi', en: 'Gear down' },
  'toast.gearUp': { tr: 'İniş takımı toplandı', en: 'Gear up' },
  'toast.flaps': { tr: 'Flap {n} · {deg}°', en: 'Flaps {n} · {deg}°' },
  'toast.flapsUp': { tr: 'Flaplar toplandı', en: 'Flaps up' },
  'toast.stall': { tr: 'Burnu indir, gaz ver', en: 'Lower the nose, add power' },
  'toast.touchdown': { tr: 'Teker koydu', en: 'Touchdown' },
  'toast.hudOn': { tr: 'HUD açık', en: 'HUD on' },
  'toast.hudOff': { tr: 'HUD gizlendi · H ile geri getir', en: 'HUD hidden · press H to restore' },
  'toast.time': { tr: 'Saat {time} · {phase}', en: '{time} · {phase}' },
  'toast.parkOn': { tr: 'Park freni çekildi', en: 'Parking brake set' },
  'toast.parkOff': { tr: 'Park freni bırakıldı', en: 'Parking brake released' },
  'toast.lightsOn': { tr: 'Işıklar açık', en: 'Lights on' },
  'toast.lightsOff': { tr: 'Işıklar kapalı', en: 'Lights off' },
  'toast.speedbrakeOn': { tr: 'Hava freni açık', en: 'Speedbrake extended' },
  'toast.speedbrakeOff': { tr: 'Hava freni kapalı', en: 'Speedbrake retracted' },
  'toast.replayOn': { tr: 'Anlık tekrar', en: 'Instant replay' },
  'toast.replayOff': { tr: 'Canlı görüntü', en: 'Live' },
  'toast.missionStart': { tr: 'Görev: {name}', en: 'Mission: {name}' },
  'toast.ring': { tr: 'Halka {n}/{total}', en: 'Ring {n}/{total}' },
  'toast.ringMissed': { tr: 'Halka kaçtı · +5 sn', en: 'Ring missed · +5 s' },
  'toast.welcome': { tr: 'İyi uçuşlar!', en: 'Have a great flight!' },
  'toast.aircraft': { tr: '{name} hazır', en: '{name} ready' },
  'td.butter': { tr: 'Tereyağı gibi!', en: 'Butter!' },
  'td.smooth': { tr: 'Yumuşak iniş', en: 'Smooth landing' },
  'td.good': { tr: 'İyi iniş', en: 'Good landing' },
  'td.firm': { tr: 'Sert iniş', en: 'Firm landing' },
  'td.hard': { tr: 'Çok sert!', en: 'Hard landing!' },
  'cam.chase': { tr: 'Takip kamerası', en: 'Chase camera' },
  'cam.cockpit': { tr: 'Kokpit', en: 'Cockpit' },
  'cam.orbit': { tr: 'Serbest kamera', en: 'Orbit camera' },
  'cam.tower': { tr: 'Kule kamerası', en: 'Tower camera' },
  'cam.flyby': { tr: 'Geçiş kamerası', en: 'Fly-by camera' },
  'cam.replay': { tr: 'Tekrar', en: 'Replay' },

  // ---- HUD ---------------------------------------------------------------------------------
  'hud.hint': { tr: 'kontroller', en: 'controls' },
  'hud.hintMap': { tr: 'harita', en: 'map' },
  'hud.hintMenu': { tr: 'menü', en: 'menu' },
  'warn.pullUp': { tr: 'Hemen tırman!', en: 'Climb now!' },
  'warn.terrain': { tr: 'Önünde arazi var', en: 'Terrain ahead' },
  'warn.stall': { tr: 'Burnu indir, gaz ver', en: 'Nose down, add power' },
  'warn.overspeed': { tr: 'Gazı azalt', en: 'Reduce power' },
  'warn.sinkRate': { tr: 'Alçalma çok hızlı', en: 'Descending too fast' },
  'warn.gear': { tr: 'İniş takımı kapalı!', en: 'Gear is up!' },
  'warn.bankAngle': { tr: 'Yatış açısı fazla', en: 'Too much bank' },

  // ---- map ---------------------------------------------------------------------------------
  'map.title': { tr: 'Harita', en: 'Map' },
  'map.northUp': { tr: 'Kuzey yukarı', en: 'North up' },
  'map.zoomIn': { tr: 'Yakınlaş', en: 'Zoom in' },
  'map.zoomOut': { tr: 'Uzaklaş', en: 'Zoom out' },
  'map.recenter': { tr: 'Uçağı ortala', en: 'Centre on aircraft' },
  'map.close': { tr: 'Kapat', en: 'Close' },
  'map.you': { tr: 'Sen', en: 'You' },
  'map.traffic': { tr: 'Trafik', en: 'Traffic' },
  'map.ring': { tr: 'Görev halkası', en: 'Mission ring' },
  'map.runway': { tr: 'Pist', en: 'Runway' },
  'map.trail': { tr: 'Uçuş izi', en: 'Flight trail' },
  'map.dragHint': { tr: 'Sürükle: kaydır · tekerlek: yakınlaş', en: 'Drag: pan · wheel: zoom' },

  // ---- missions ----------------------------------------------------------------------------
  'mission.ring': { tr: 'HALKA', en: 'RING' },
  'mission.time': { tr: 'SÜRE', en: 'TIME' },
  'mission.dist': { tr: 'MESAFE', en: 'DIST' },
  'mission.land': { tr: 'İNİŞ', en: 'LAND' },
  'mission.target': { tr: 'Hedef', en: 'Target' },
  'mission.complete': { tr: 'Görev tamamlandı!', en: 'Mission complete!' },
  'mission.failed': { tr: 'Görev başarısız', en: 'Mission failed' },
  'mission.retry': { tr: 'Tekrar dene', en: 'Retry' },
  'mission.continue': { tr: 'Uçmaya devam', en: 'Keep flying' },
  'mission.toMenu': { tr: 'Görevler', en: 'Missions' },
  'mission.newBest': { tr: 'Yeni rekor!', en: 'New record!' },
  'mission.prevBest': { tr: 'Önceki en iyi: {v}', en: 'Previous best: {v}' },
  'res.time': { tr: 'Süre', en: 'Time' },
  'res.rings': { tr: 'Halkalar', en: 'Rings' },
  'res.missed': { tr: 'Kaçan halka', en: 'Missed rings' },
  'res.penalty': { tr: 'Ceza', en: 'Penalty' },
  'res.par': { tr: 'Hedef süre', en: 'Par time' },
  'res.score': { tr: 'Puan', en: 'Score' },
  'res.rate': { tr: 'Teker koyma dikey hızı', en: 'Touchdown sink rate' },
  'res.centreline': { tr: 'Eksen sapması', en: 'Centreline deviation' },
  'res.aim': { tr: 'Nişan noktasına uzaklık', en: 'Distance from aiming point' },
  'res.speed': { tr: 'Hız (Vref’e göre)', en: 'Speed (vs Vref)' },
  'res.long': { tr: 'ileride', en: 'long' },
  'res.short': { tr: 'geride', en: 'short' },
  'fail.crash': { tr: 'Uçak düştü', en: 'The aircraft crashed' },
  'fail.offRunway': { tr: 'Pistin dışına indin', en: 'You touched down off the runway' },
  'fail.wrongRunway': { tr: 'Yanlış piste indin ({rwy})', en: 'Wrong runway ({rwy})' },

  // ---- touch -------------------------------------------------------------------------------
  'touch.gear': { tr: 'Takım', en: 'Gear' },
  'touch.flapsDown': { tr: 'Flap +', en: 'Flaps +' },
  'touch.flapsUp': { tr: 'Flap −', en: 'Flaps −' },
  'touch.brake': { tr: 'Fren', en: 'Brake' },
  'touch.camera': { tr: 'Kamera', en: 'Camera' },
  'touch.map': { tr: 'Harita', en: 'Map' },
  'touch.menu': { tr: 'Menü', en: 'Menu' },
  'touch.throttle': { tr: 'Gaz', en: 'Throttle' },
  'touch.throttleShort': { tr: 'GAZ', en: 'THR' },
  'touch.speedbrake': { tr: 'SPD BRK', en: 'SPD BRK' },
  'touch.stick': { tr: 'Sanal kumanda kolu', en: 'Virtual control stick' },

  // ---- common ------------------------------------------------------------------------------
  'common.close': { tr: 'Kapat', en: 'Close' },
  'common.on': { tr: 'Açık', en: 'On' },
  'common.off': { tr: 'Kapalı', en: 'Off' },
};

let current = 'tr';

/** Sets the active UI language ('tr' | 'en'); unknown values fall back to Turkish. */
export function setLang(lang) {
  current = LANGS.includes(lang) ? lang : 'tr';
  return current;
}

export function getLang() {
  return current;
}

/**
 * Translates `key` into the active language. `{name}` placeholders are filled from `params`.
 * Missing keys return the key itself (visible in screenshots, caught by the test).
 */
export function t(key, params) {
  const entry = STRINGS[key];
  let str = entry ? (entry[current] ?? entry.en) : key;
  if (params) str = str.replace(/\{(\w+)\}/g, (m, k) => (params[k] != null ? String(params[k]) : m));
  return str;
}

/** Localizes a `{tr, en}` object or passes a plain string through. */
export function tl(value, lang = current) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return value[lang] ?? value.en ?? value.tr ?? Object.values(value)[0] ?? '';
}

/** Upper-cases with Turkish rules when the UI is Turkish (i → İ, ı → I). */
export function upper(str, lang = current) {
  return lang === 'tr' ? str.toLocaleUpperCase('tr-TR') : str.toUpperCase();
}

// ---- crash reasons -------------------------------------------------------------------------
// The flight model reports English sentences ("Collided with Salesforce Tower", "Ditched in the Bay",
// "Hard landing", "Gear-up landing", …). Map them to localized text; unknown sentences are shown
// as-is (they are still informative).
const CRASH_RULES = [
  [/^collided with (.+?)\.?$/i, (m, name) => ['crash.collided', { name: name(m[1]) }]],
  [/ditched in (?:the )?(?:san francisco )?bay|\bbay\b(?! bridge)/i, () => ['crash.ditchedBay']],
  [/ditched in (?:the )?pacific|\bpacific\b/i, () => ['crash.ditchedPacific']],
  [/ditched in (?:the )?(.+?)\.?$/i, (m) => ['crash.ditched', { place: m[1] }]],
  [/gear[- ]?up|belly/i, () => ['crash.gearUp']],
  [/tipped|overturn|flipped|nose.?over/i, () => ['crash.tippedOver']],
  [/inverted|upside/i, () => ['crash.inverted']],
  [/prop(?:eller)? ?strike/i, () => ['crash.propStrike']],
  [/engine (?:pod|nacelle)/i, () => ['crash.enginePod']],
  [/hard landing/i, () => ['crash.hardLanding']],
  [/tail ?strike/i, () => ['crash.tailStrike']],
  [/wing ?(?:tip)? ?strike|wingtip/i, () => ['crash.wingStrike']],
  [/nose/i, () => ['crash.noseStrike']],
  [/overspeed|vne/i, () => ['crash.overspeed']],
  [/structur|overstress|over-?g|g[- ]?limit|wing(?:s)? (?:failed|broke|folded)/i, () => ['crash.structural']],
  [/runway|overrun|excursion/i, () => ['crash.runway']],
  [/out of bounds|left the (?:map|world)|edge of the (?:map|world)/i, () => ['crash.bounds']],
  [/water|sea|ocean/i, () => ['crash.water']],
  [/terrain|ground|hill|mountain|cliff|crashed into/i, () => ['crash.terrain']],
];

/**
 * Localizes a crash reason sentence.
 * @param {string} reason English sentence from the flight model
 * @param {(name:string)=>string} [localizeName] maps an English obstacle/landmark name to the UI language
 * @returns {string}
 */
export function translateCrashReason(reason, localizeName = (n) => n) {
  if (!reason || typeof reason !== 'string') return t('crash.unknown');
  const r = reason.trim();
  // English UI: the flight model's sentence is already English (and the most precise wording)
  if (current === 'en') return r;
  for (const [re, fn] of CRASH_RULES) {
    const m = r.match(re);
    if (!m) continue;
    const [key, params] = fn(m, localizeName);
    let text = t(key, params);
    // keep numeric details the flight model appended, e.g. "Hard landing (−1450 fpm)"
    const detail = r.match(/\(([^)]*\d[^)]*)\)\s*$/);
    if (detail && key !== 'crash.collided' && key !== 'crash.ditched') text += ` (${detail[1]})`;
    return text;
  }
  return current === 'en' ? r : `${t('crash.unknown')} — ${r}`;
}
