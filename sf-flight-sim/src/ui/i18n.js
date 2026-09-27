// Turkish (default) + English dictionary for every UI string. Weather / spawn labels already
// carry {tr,en} in core/env.js and core/spawns.js — reused directly, not duplicated here.
//
// pick(lang) -> dictionary (falls back to 'tr')

export const STRINGS = {
  tr: {
    appTitle: 'San Francisco Flight',
    tagline: 'SFO’dan kalkış · gerçek şehir, gerçek gökyüzü',
    stage: {
      data: 'Coğrafi veri yükleniyor', pipeline: 'Render hattı hazırlanıyor', sky: 'Gökyüzü hesaplanıyor',
      terrain: 'Arazi oluşturuluyor', water: 'Su yüzeyleri', landmarks: 'Simge yapılar', airport: 'SFO havalimanı',
      city: 'Şehir inşa ediliyor', clouds: 'Bulutlar', traffic: 'Trafik', aircraft: 'Uçak hazırlanıyor',
      camera: 'Kameralar', audio: 'Ses motoru', warmup: 'Isınma', shaders: 'Gölgelendiriciler derleniyor', ready: 'Hazır',
    },
    tips: [
      'Golden Gate Köprüsü’nün gerçek rengi "International Orange" olarak bilinir.',
      'Kamera modları arasında geçmek için C tuşuna, doğrudan seçmek için 1-5 tuşlarına basın.',
      'San Francisco’nun yaz sisine yerliler "Karl the Fog" der.',
      'SFO’da manyetik sapma yaklaşık 12,9° Doğu’dur; pusula bunu otomatik hesaplar.',
      'HUD’ı açıp kapatmak için U, büyük haritayı görmek için M tuşunu kullanın.',
      'Fare ile sürükleyerek kokpitte etrafa bakabilir, tekerlekle yakınlaştırabilirsiniz.',
      'Alcatraz Adası 1963’e kadar federal bir hapishaneydi, şimdi bir müze.',
      'Duraklatma menüsü için Esc veya P tuşuna basın; uçuş orada donar.',
      'Serbest kamerada WASD ile hareket edin, Q/E ile alçalıp yükselin, Shift ile hızlanın.',
      'Sutro Kulesi şehrin en yüksek noktalarından Twin Peaks üzerinde yükselir.',
      'İniş takımını G, flapları F/V tuşlarıyla kontrol edin.',
      'Otomatik pilot mevcut irtifa ve rotayı korumak için Z tuşuyla devreye girer.',
    ],
    menu: {
      aircraft: 'Uçak', startLocation: 'Başlangıç Noktası', timeWeather: 'Zaman ve Hava',
      graphics: 'Grafik', view: 'Kamera', language: 'Dil', fly: 'UÇ',
      credits: 'Veri: Overture Maps (© OpenStreetMap katkıcıları), Copernicus Sentinel-2, AWS Terrain Tiles/USGS',
      viewNames: { chase: 'Takip', cockpit: 'Kokpit', orbit: 'Yörünge', free: 'Serbest' },
      quality: { low: 'Düşük', medium: 'Orta', high: 'Yüksek', ultra: 'Ultra' },
      acSpecs: {
        c172: 'Dört koltuklu pilotaj eğitim uçağı · pistonlu',
        a320: 'Kısa-orta menzil dar gövde yolcu uçağı · turbofan',
        f18: 'Çift motorlu deniz avcı uçağı · Blue Angels',
      },
    },
    pause: {
      title: 'DURAKLATILDI', resume: 'Devam Et', restart: 'Uçuşu Yeniden Başlat', changeFlight: 'Uçak / Konum / Zaman / Hava',
      graphics: 'Grafik Kalitesi', volume: 'Ses Düzeyi', timeFlow: 'Zaman Akışı', timeFlowNames: { 0: 'Donmuş', 1: 'Gerçek Zaman', 4: 'Hızlandırılmış' },
      invertPitch: 'Ters Yunuslama (Pitch)', language: 'Dil', help: 'Kontroller / Yardım', backToMenu: 'Ana Menü',
      apply: 'Uygula ve Uç', close: 'Kapat', assists: 'Uçuş Yardımcıları',
      assistNames: { autoTrim: 'Otomatik Trim', bankHold: 'Yatış Tutma', autoRudder: 'Otomatik Rudder' },
    },
    hud: { radioAlt: 'RA', gs: 'GS', wind: 'RÜZGAR', ap: 'OP', trim: 'TRIM' },
    warn: { stall: 'STALL', pullUp: 'PULL UP', overspeed: 'OVERSPEED', gear: 'GEAR' },
    help: {
      title: 'Kontroller', close: 'Kapat (H)',
      groups: [
        { title: 'Uçuş', rows: [
          ['↑ / ↓', 'Yunuslama (burun aşağı / yukarı)'], ['← / →', 'Yatış (roll)'], ['A / D', 'Rot (rudder) + burun tekeri'],
          ['W / S (basılı tut)', 'Gaz artır / azalt — Shift: tam gaz / rölanti'], ['F / V', 'Flap +1 / −1 kademe'], ['G', 'İniş takımı'],
          ['Boşluk (basılı tut)', 'Tekerlek freni'], ['Shift+Boşluk', 'Park freni'], ['T / Y', 'Trim burun aşağı / yukarı'],
          ['B', 'Spoiler / hava freni'], ['Z', 'Otomatik pilot (irtifa+rota)'], ['L', 'İniş + taksi ışıkları'],
          ['Shift+L', 'Nav / anti-çakışma / strobe'], ['Shift+E', 'Motor çalıştır / durdur'], ['Shift+R', 'Uçuşu sıfırla'],
        ] },
        { title: 'Kamera & Arayüz', rows: [
          ['C', 'Kamerayı değiştir'], ['1–5', 'Kokpit / Takip / Yörünge / Geçiş / Serbest'],
          ['Fare sürükle', 'Bak / yörüngele'], ['Tekerlek', 'Yakınlaştır'], ['Çift tık', 'Kamerayı ortala'],
          ['WASD (serbest kamera)', 'Hareket'], ['Q / E (serbest kamera)', 'Aşağı / yukarı'], ['Shift (serbest kamera)', 'Hızlı'],
          ['H', 'Bu yardım penceresi'], ['Esc / P', 'Duraklatma menüsü'], ['M', 'Büyük harita'], ['U', 'HUD aç/kapat'],
          ['O / Shift+O', 'Günün saati +/−30 dk'],
        ] },
        { title: 'Oyun Kolu', rows: [
          ['Sol çubuk', 'Yatış / yunuslama'], ['LB / RB', 'Rot'], ['RT / LT', 'Gaz artır / azalt'], ['A', 'İniş takımı'],
          ['B (basılı tut)', 'Fren'], ['X / Y', 'Flap aşağı / yukarı'], ['D-pad ↑/↓', 'Trim'],
          ['Sağ çubuk', 'Kamera bak'], ['View', 'Kamera değiştir'], ['Menu', 'Duraklat'], ['L3', 'HUD'], ['R3', 'Kamerayı ortala'],
        ] },
      ],
    },
    map: { title: 'Harita', close: 'Kapat (M)' },
    crash: { title: 'ÇARPTINIZ', restart: 'Tekrar Dene', menu: 'Ana Menüye Dön' },
    toast: { paused: 'Duraklatıldı', resumed: 'Devam ediyor', hudOn: 'HUD açık', hudOff: 'HUD kapalı', cameraMode: 'Kamera' },
  },

  en: {
    appTitle: 'San Francisco Flight',
    tagline: 'departing SFO · real city, real sky',
    stage: {
      data: 'Loading geographic data', pipeline: 'Preparing render pipeline', sky: 'Computing sky',
      terrain: 'Building terrain', water: 'Water surfaces', landmarks: 'Landmarks', airport: 'SFO airport',
      city: 'Building the city', clouds: 'Clouds', traffic: 'Traffic', aircraft: 'Preparing aircraft',
      camera: 'Cameras', audio: 'Audio engine', warmup: 'Warming up', shaders: 'Compiling shaders', ready: 'Ready',
    },
    tips: [
      'The Golden Gate Bridge’s real colour is officially called "International Orange".',
      'Press C to cycle camera modes, or 1-5 to pick one directly.',
      'San Francisco’s summer fog is affectionately nicknamed "Karl the Fog" by locals.',
      'Magnetic variation at SFO is about 12.9° East; the compass tape accounts for it.',
      'Press U to toggle the HUD, and M to open the big map.',
      'Drag with the mouse to look around the cockpit, scroll to zoom.',
      'Alcatraz Island was a federal prison until 1963 — now a museum.',
      'Press Esc or P for the pause menu; the flight freezes while it’s open.',
      'In free camera, use WASD to move, Q/E to descend/climb, Shift to go fast.',
      'Sutro Tower rises from Twin Peaks, one of the city’s highest points.',
      'Control the landing gear with G, flaps with F/V.',
      'The autopilot holds altitude and heading — engage it with Z.',
    ],
    menu: {
      aircraft: 'Aircraft', startLocation: 'Start Location', timeWeather: 'Time & Weather',
      graphics: 'Graphics', view: 'Camera', language: 'Language', fly: 'FLY',
      credits: 'Data: Overture Maps (© OpenStreetMap contributors), Copernicus Sentinel-2, AWS Terrain Tiles/USGS',
      viewNames: { chase: 'Chase', cockpit: 'Cockpit', orbit: 'Orbit', free: 'Free' },
      quality: { low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' },
      acSpecs: {
        c172: 'Four-seat piston trainer',
        a320: 'Short/medium-haul narrow-body airliner',
        f18: 'Twin-engine carrier fighter · Blue Angels',
      },
    },
    pause: {
      title: 'PAUSED', resume: 'Resume', restart: 'Restart Flight', changeFlight: 'Aircraft / Location / Time / Weather',
      graphics: 'Graphics Quality', volume: 'Volume', timeFlow: 'Time Flow', timeFlowNames: { 0: 'Frozen', 1: 'Real-time', 4: 'Accelerated' },
      invertPitch: 'Invert Pitch', language: 'Language', help: 'Controls / Help', backToMenu: 'Main Menu',
      apply: 'Apply & Fly', close: 'Close', assists: 'Flight Assists',
      assistNames: { autoTrim: 'Auto-Trim', bankHold: 'Bank Hold', autoRudder: 'Auto-Rudder' },
    },
    hud: { radioAlt: 'RA', gs: 'GS', wind: 'WIND', ap: 'AP', trim: 'TRIM' },
    warn: { stall: 'STALL', pullUp: 'PULL UP', overspeed: 'OVERSPEED', gear: 'GEAR' },
    help: {
      title: 'Controls', close: 'Close (H)',
      groups: [
        { title: 'Flight', rows: [
          ['↑ / ↓', 'Pitch (nose down / up)'], ['← / →', 'Roll'], ['A / D', 'Rudder + nosewheel steer'],
          ['W / S (hold)', 'Throttle up / down — Shift: full / idle'], ['F / V', 'Flaps +1 / −1 notch'], ['G', 'Landing gear'],
          ['Space (hold)', 'Wheel brakes'], ['Shift+Space', 'Parking brake'], ['T / Y', 'Trim nose down / up'],
          ['B', 'Spoilers / speed brake'], ['Z', 'Autopilot (alt+hdg)'], ['L', 'Landing + taxi lights'],
          ['Shift+L', 'Nav / beacon / strobe'], ['Shift+E', 'Engine start / stop'], ['Shift+R', 'Reset flight'],
        ] },
        { title: 'Camera & UI', rows: [
          ['C', 'Cycle camera'], ['1–5', 'Cockpit / Chase / Orbit / Flyby / Free'],
          ['Mouse drag', 'Look / orbit'], ['Wheel', 'Zoom'], ['Double-click', 'Recenter camera'],
          ['WASD (free cam)', 'Move'], ['Q / E (free cam)', 'Down / up'], ['Shift (free cam)', 'Fast'],
          ['H', 'This help window'], ['Esc / P', 'Pause menu'], ['M', 'Big map'], ['U', 'HUD on/off'],
          ['O / Shift+O', 'Time of day +/−30 min'],
        ] },
        { title: 'Gamepad', rows: [
          ['Left stick', 'Roll / pitch'], ['LB / RB', 'Rudder'], ['RT / LT', 'Throttle up / down'], ['A', 'Landing gear'],
          ['B (hold)', 'Brakes'], ['X / Y', 'Flaps down / up'], ['D-pad ↑/↓', 'Trim'],
          ['Right stick', 'Camera look'], ['View', 'Cycle camera'], ['Menu', 'Pause'], ['L3', 'HUD'], ['R3', 'Recenter camera'],
        ] },
      ],
    },
    map: { title: 'Map', close: 'Close (M)' },
    crash: { title: 'CRASHED', restart: 'Restart', menu: 'Back to Menu' },
    toast: { paused: 'Paused', resumed: 'Resumed', hudOn: 'HUD on', hudOff: 'HUD off', cameraMode: 'Camera' },
  },
};

export function pick(lang) { return STRINGS[lang] || STRINGS.tr; }
