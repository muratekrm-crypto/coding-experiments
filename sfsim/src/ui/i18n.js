// UI strings (English + Turkish). t(key, vars) looks up the current language (settings 'language').
// Static DOM text uses data-i18n="key" (textContent), data-i18n-title / data-i18n-aria / data-i18n-ph;
// applyI18n(root) re-translates after a language change.
const EN = {
  'brand.title': 'San Francisco', 'brand.sub': 'Flight Simulator',
  'load.tip': 'Tip', 'load.fact': 'Did you know?',
  'stage.data': 'Loading terrain and imagery', 'stage.pipeline': 'Preparing the renderer', 'stage.sky': 'Computing the atmosphere',
  'stage.terrain': 'Building terrain', 'stage.water': 'Filling the Bay', 'stage.landmarks': 'Raising the landmarks', 'stage.airport': 'Preparing SFO',
  'stage.city': 'Building the city', 'stage.photoreal': 'Photorealistic tiles', 'stage.clouds': 'Forming clouds', 'stage.traffic': 'Waking up traffic',
  'stage.aircraft': 'Loading aircraft', 'stage.camera': 'Setting up cameras', 'stage.audio': 'Loading sounds', 'stage.warmup': 'Warming up',
  'stage.shaders': 'Compiling shaders', 'stage.ready': 'Ready', 'stage.boot': 'Starting',
  'menu.freeFlight': 'Free flight', 'menu.fly': 'Fly', 'menu.apply': 'Apply & fly', 'menu.preparing': 'Preparing your flight',
  'tab.aircraft': 'Aircraft', 'tab.location': 'Departure', 'tab.conditions': 'Conditions',
  'spec.engine': 'Engine', 'spec.engines': 'Engines', 'spec.cruise': 'Cruise', 'spec.top': 'Top speed', 'spec.seats': 'Seats', 'spec.crew': 'Crew',
  'cat.piston': 'Single-engine piston', 'cat.jet': 'Twin-engine airliner', 'cat.fighter': 'Multirole fighter', 'cat.other': 'Aircraft',
  'spawn.ground': 'On the runway', 'spawn.air': 'Airborne', 'spawn.hdg': 'HDG',
  'cond.time': 'Time of day', 'cond.weather': 'Weather', 'cond.flow': 'Time flow', 'cond.quality': 'Graphics quality',
  'flow.0': 'Frozen', 'flow.1': 'Real time', 'flow.10': '×10', 'flow.60': '×60',
  'tp.sunrise': 'Sunrise', 'tp.morning': 'Morning', 'tp.noon': 'Noon', 'tp.golden': 'Golden hour', 'tp.sunset': 'Sunset', 'tp.night': 'Night',
  'date.long': 'Sunday, 27 September 2026',
  'wx.clear': 'Clear skies, unlimited visibility', 'wx.fewClouds': 'Fair weather cumulus, light breeze', 'wx.scattered': 'Scattered cumulus, moderate wind',
  'wx.overcast': 'Low overcast, gusty westerlies', 'wx.karlFog': 'The marine layer pours through the Golden Gate',
  'wx.wind': 'Wind', 'wx.vis': 'Vis', 'wx.base': 'Base',
  'q.low': 'Low', 'q.medium': 'Medium', 'q.high': 'High', 'q.ultra': 'Ultra', 'q.custom': 'Custom', 'q.off': 'Off',
  'top.settings': 'Settings', 'top.controls': 'Controls', 'top.credits': 'Credits', 'top.language': 'Language',
  'sum.aircraft': 'Aircraft', 'sum.departure': 'Departure', 'sum.time': 'Time', 'sum.weather': 'Weather',
  'pause.title': 'Paused', 'pause.resume': 'Resume flight', 'pause.restart': 'Restart flight', 'pause.newFlight': 'New flight',
  'pause.settings': 'Settings', 'pause.controls': 'Controls', 'pause.credits': 'Credits', 'pause.hint': 'Esc to resume',
  'ui.back': 'Back', 'ui.close': 'Close', 'ui.on': 'On', 'ui.off': 'Off',
  'set.title': 'Settings', 'set.general': 'General', 'set.graphics': 'Graphics', 'set.sound': 'Sound', 'set.flight': 'Flight',
  'set.language': 'Language', 'set.showHud': 'Flight HUD', 'set.hudTapes': 'Instrument tapes in external views', 'set.fps': 'Performance readout',
  'set.preset': 'Quality preset', 'set.advanced': 'Advanced', 'set.renderScale': 'Render scale', 'set.adaptive': 'Adaptive resolution',
  'set.shadows': 'Shadows', 'set.clouds': 'Clouds', 'set.water': 'Water', 'set.ao': 'Ambient occlusion', 'set.aa': 'Anti-aliasing',
  'set.trees': 'Tree density', 'set.traffic': 'Traffic density', 'set.city': 'City detail distance', 'set.terrain': 'Terrain detail',
  'set.postfx': 'Post-processing', 'set.volume': 'Master volume', 'set.mute': 'Mute', 'set.invert': 'Invert pitch axis',
  'set.mouse': 'Mouse look sensitivity', 'set.assistRudder': 'Auto-rudder', 'set.assistTrim': 'Auto-trim', 'set.assistBrakes': 'Steer with differential braking',
  'set.presetNote': 'Changing the preset resets the advanced options.',
  'help.title': 'Controls', 'help.quick': 'Quick reference', 'help.flight': 'Flight', 'help.camera': 'Camera', 'help.sim': 'Simulator',
  'help.gamepad': 'Gamepad', 'help.touch': 'Touch', 'help.close': 'Press H to close',
  'k.pitch': 'Pitch down / up', 'k.roll': 'Roll left / right', 'k.rudder': 'Rudder left / right', 'k.throttle': 'Throttle up / down',
  'k.throttleFull': 'Throttle full / idle', 'k.flaps': 'Flaps up / down', 'k.gear': 'Landing gear', 'k.brakes': 'Wheel brakes (hold)',
  'k.pbrake': 'Parking brake', 'k.speedbrake': 'Speedbrake / spoilers', 'k.trim': 'Elevator trim down / up', 'k.engine': 'Engine auto-start / shut down',
  'k.lights': 'Exterior lights', 'k.ap': 'Autopilot (hold attitude / altitude)', 'k.reset': 'Reset flight',
  'k.views': 'Cockpit · chase · orbit · fly-by · tower · drone', 'k.cycle': 'Next / previous view', 'k.look': 'Look around / orbit',
  'k.zoom': 'Zoom / distance / drone speed', 'k.drone': 'Move the drone camera', 'k.recenter': 'Re-centre the view: press its key again',
  'k.pause': 'Pause / menu', 'k.hud': 'Show / hide HUD', 'k.help': 'Key reference', 'k.mute': 'Mute', 'k.time': 'Time of day −/+ 30 min',
  'k.fps': 'Performance readout',
  'gp.sticks': 'Left stick: roll & pitch · right stick: look', 'gp.throttle': 'Triggers: throttle · bumpers: rudder',
  'gp.buttons': 'A gear · B flaps down · X flaps up · Y brakes', 'gp.views': 'D-pad: views · Back: next view · Start: pause',
  'tc.stick': 'Left pad: stick (roll & pitch)', 'tc.throttle': 'Right slider: throttle', 'tc.buttons': 'Buttons: flaps, gear, view, brakes · ☰ menu',
  'cr.title': 'Credits', 'cr.data': 'Map & terrain data', 'cr.software': 'Software', 'cr.aircraft': 'Aircraft, sounds & flight models',
  'cr.team': 'Built by', 'cr.license': 'Licences apply to each asset; see CREDITS.md.',
  'toast.flaps': 'Flaps {v}', 'toast.flapsUp': 'Flaps up', 'toast.gearDown': 'Gear down', 'toast.gearUp': 'Gear up',
  'toast.pbOn': 'Parking brake set', 'toast.pbOff': 'Parking brake released', 'toast.sbOn': 'Speedbrake extended', 'toast.sbOff': 'Speedbrake retracted',
  'toast.apOn': 'Autopilot engaged', 'toast.apOff': 'Autopilot disengaged', 'toast.muted': 'Sound muted', 'toast.unmuted': 'Sound on',
  'toast.hudOn': 'HUD on', 'toast.hudOff': 'HUD hidden · Tab to show', 'toast.view': '{v} view', 'toast.time': 'Local time {t}',
  'toast.lightsOn': 'Exterior lights on', 'toast.lightsOff': 'Exterior lights off', 'toast.engOn': 'Engine running', 'toast.engOff': 'Engine shut down',
  'view.cockpit': 'Cockpit', 'view.chase': 'Chase', 'view.orbit': 'Orbit', 'view.flyby': 'Fly-by', 'view.tower': 'Tower', 'view.free': 'Drone',
  'crash.title': 'Crashed', 'crash.hint': 'Press R to restart', 'crash.restart': 'Restart', 'crash.newFlight': 'New flight',
  'crash.reason': 'Impact', 'crash.water': 'Ditched in the Bay', 'crash.ground': 'Ground impact', 'crash.building': 'Collision with a building',
  'crash.structure': 'Collision with a structure', 'crash.overspeed': 'Structural overspeed', 'crash.gear': 'Gear collapse',
  'hud.ias': 'IAS', 'hud.alt': 'ALT', 'hud.vs': 'V/S', 'hud.hdg': 'HDG', 'hud.thr': 'THR', 'hud.flaps': 'FLAPS', 'hud.gear': 'GEAR',
  'hud.kt': 'KT', 'hud.ft': 'FT', 'hud.fpm': 'FPM', 'hud.pbrake': 'PARK BRK', 'hud.sbrake': 'SPD BRK', 'hud.ap': 'AP', 'hud.stall': 'STALL',
  'hud.brakes': 'BRAKES', 'hud.down': 'DOWN', 'hud.up': 'UP', 'hud.transit': 'TRANSIT', 'hud.fixed': 'FIXED', 'hud.ab': 'A/B', 'hud.agl': 'AGL',
  'hud.paused': 'PAUSED', 'hud.gs': 'GS', 'hud.auto': 'AUTO',
  'dbg.title': 'Performance',
  'tips': [
    'Press V to cycle camera views, or 1–6 to jump straight to cockpit, chase, orbit, fly-by, tower and drone.',
    'Drag with the mouse to look around; the wheel zooms. In the chase view it sets the distance.',
    'Use [ and ] for the flaps, G for the landing gear and Shift+B for the parking brake.',
    'O and Shift+O move the clock by 30 minutes. Golden hour over the Bay is worth it.',
    'Escape pauses the simulator. Settings, controls and a new flight are all in the pause menu.',
    'Tab hides the HUD for cinematic flying; H brings up a quick key reference.',
    'Karl the Fog, San Francisco’s marine layer, pours through the Golden Gate on summer afternoons.',
    'The Golden Gate Bridge’s towers rise 227 m (746 ft) above the water. Its colour is officially “International Orange”.',
    'SFO’s parallel runways 28L and 28R are only 750 ft apart, among the closest in the world used for simultaneous approaches.',
    'Salesforce Tower is the tallest building in San Francisco at 326 m (1,070 ft).',
    'Alcatraz Island carried the first lighthouse on the US West Coast, lit in 1854.',
    'Sutro Tower, the three-legged antenna above the city, stands 298 m (977 ft) tall.',
    'The Bay Bridge opened in November 1936, six months before the Golden Gate Bridge.',
    'The A320 was the first airliner with digital fly-by-wire flight controls.',
  ],
};

const TR = {
  'brand.title': 'San Francisco', 'brand.sub': 'Uçuş Simülatörü',
  'load.tip': 'İpucu', 'load.fact': 'Biliyor muydunuz?',
  'stage.data': 'Arazi ve uydu görüntüleri yükleniyor', 'stage.pipeline': 'Görüntü motoru hazırlanıyor', 'stage.sky': 'Atmosfer hesaplanıyor',
  'stage.terrain': 'Arazi oluşturuluyor', 'stage.water': 'Körfez dolduruluyor', 'stage.landmarks': 'Simge yapılar yerleştiriliyor', 'stage.airport': 'SFO hazırlanıyor',
  'stage.city': 'Şehir inşa ediliyor', 'stage.photoreal': 'Fotogerçekçi karolar', 'stage.clouds': 'Bulutlar oluşuyor', 'stage.traffic': 'Trafik başlatılıyor',
  'stage.aircraft': 'Uçak yükleniyor', 'stage.camera': 'Kameralar ayarlanıyor', 'stage.audio': 'Sesler yükleniyor', 'stage.warmup': 'Isınma turu',
  'stage.shaders': 'Gölgelendiriciler derleniyor', 'stage.ready': 'Hazır', 'stage.boot': 'Başlatılıyor',
  'menu.freeFlight': 'Serbest uçuş', 'menu.fly': 'Uç', 'menu.apply': 'Uygula ve uç', 'menu.preparing': 'Uçuşunuz hazırlanıyor',
  'tab.aircraft': 'Uçak', 'tab.location': 'Kalkış', 'tab.conditions': 'Koşullar',
  'spec.engine': 'Motor', 'spec.engines': 'Motorlar', 'spec.cruise': 'Seyir', 'spec.top': 'Azami hız', 'spec.seats': 'Koltuk', 'spec.crew': 'Mürettebat',
  'cat.piston': 'Tek motorlu pistonlu', 'cat.jet': 'Çift motorlu yolcu uçağı', 'cat.fighter': 'Çok rollü savaş uçağı', 'cat.other': 'Uçak',
  'spawn.ground': 'Pistte', 'spawn.air': 'Havada', 'spawn.hdg': 'BAŞ',
  'cond.time': 'Günün saati', 'cond.weather': 'Hava durumu', 'cond.flow': 'Zaman akışı', 'cond.quality': 'Grafik kalitesi',
  'flow.0': 'Durdurulmuş', 'flow.1': 'Gerçek zaman', 'flow.10': '×10', 'flow.60': '×60',
  'tp.sunrise': 'Gün doğumu', 'tp.morning': 'Sabah', 'tp.noon': 'Öğle', 'tp.golden': 'Altın saat', 'tp.sunset': 'Gün batımı', 'tp.night': 'Gece',
  'date.long': '27 Eylül 2026 Pazar',
  'wx.clear': 'Açık gökyüzü, sınırsız görüş', 'wx.fewClouds': 'Az kümülüs, hafif esinti', 'wx.scattered': 'Parçalı kümülüs, orta kuvvette rüzgâr',
  'wx.overcast': 'Alçak kapalı bulut, sert batı rüzgârı', 'wx.karlFog': 'Deniz sisi Golden Gate’ten içeri akıyor',
  'wx.wind': 'Rüzgâr', 'wx.vis': 'Görüş', 'wx.base': 'Taban',
  'q.low': 'Düşük', 'q.medium': 'Orta', 'q.high': 'Yüksek', 'q.ultra': 'Ultra', 'q.custom': 'Özel', 'q.off': 'Kapalı',
  'top.settings': 'Ayarlar', 'top.controls': 'Kontroller', 'top.credits': 'Emeği geçenler', 'top.language': 'Dil',
  'sum.aircraft': 'Uçak', 'sum.departure': 'Kalkış', 'sum.time': 'Saat', 'sum.weather': 'Hava',
  'pause.title': 'Duraklatıldı', 'pause.resume': 'Uçuşa devam et', 'pause.restart': 'Uçuşu yeniden başlat', 'pause.newFlight': 'Yeni uçuş',
  'pause.settings': 'Ayarlar', 'pause.controls': 'Kontroller', 'pause.credits': 'Emeği geçenler', 'pause.hint': 'Devam etmek için Esc',
  'ui.back': 'Geri', 'ui.close': 'Kapat', 'ui.on': 'Açık', 'ui.off': 'Kapalı',
  'set.title': 'Ayarlar', 'set.general': 'Genel', 'set.graphics': 'Grafik', 'set.sound': 'Ses', 'set.flight': 'Uçuş',
  'set.language': 'Dil', 'set.showHud': 'Uçuş göstergeleri (HUD)', 'set.hudTapes': 'Dış görünümlerde gösterge şeritleri', 'set.fps': 'Performans göstergesi',
  'set.preset': 'Kalite ön ayarı', 'set.advanced': 'Gelişmiş', 'set.renderScale': 'Çözünürlük ölçeği', 'set.adaptive': 'Uyarlanabilir çözünürlük',
  'set.shadows': 'Gölgeler', 'set.clouds': 'Bulutlar', 'set.water': 'Su', 'set.ao': 'Ortam perdelemesi', 'set.aa': 'Kenar yumuşatma',
  'set.trees': 'Ağaç yoğunluğu', 'set.traffic': 'Trafik yoğunluğu', 'set.city': 'Şehir detay mesafesi', 'set.terrain': 'Arazi detayı',
  'set.postfx': 'Son işleme', 'set.volume': 'Ana ses seviyesi', 'set.mute': 'Sessiz', 'set.invert': 'Yunuslama eksenini ters çevir',
  'set.mouse': 'Fare ile bakış hassasiyeti', 'set.assistRudder': 'Otomatik istikamet dümeni', 'set.assistTrim': 'Otomatik trim', 'set.assistBrakes': 'Diferansiyel frenle yönlendirme',
  'set.presetNote': 'Ön ayarı değiştirmek gelişmiş seçenekleri sıfırlar.',
  'help.title': 'Kontroller', 'help.quick': 'Hızlı başvuru', 'help.flight': 'Uçuş', 'help.camera': 'Kamera', 'help.sim': 'Simülatör',
  'help.gamepad': 'Oyun kumandası', 'help.touch': 'Dokunmatik', 'help.close': 'Kapatmak için H',
  'k.pitch': 'Burun aşağı / yukarı', 'k.roll': 'Sola / sağa yatış', 'k.rudder': 'Sol / sağ dümen', 'k.throttle': 'Gazı artır / azalt',
  'k.throttleFull': 'Tam gaz / rölanti', 'k.flaps': 'Flap yukarı / aşağı', 'k.gear': 'İniş takımı', 'k.brakes': 'Tekerlek frenleri (basılı tut)',
  'k.pbrake': 'Park freni', 'k.speedbrake': 'Hava freni / spoiler', 'k.trim': 'İrtifa trimi aşağı / yukarı', 'k.engine': 'Motoru otomatik çalıştır / durdur',
  'k.lights': 'Dış ışıklar', 'k.ap': 'Otopilot (yönelim / irtifa tutma)', 'k.reset': 'Uçuşu sıfırla',
  'k.views': 'Kokpit · takip · yörünge · geçiş · kule · drone', 'k.cycle': 'Sonraki / önceki görünüm', 'k.look': 'Etrafa bak / döndür',
  'k.zoom': 'Yakınlaştır / mesafe / drone hızı', 'k.drone': 'Drone kamerasını hareket ettir', 'k.recenter': 'Görüşü ortalamak için tuşuna tekrar basın',
  'k.pause': 'Duraklat / menü', 'k.hud': 'HUD göster / gizle', 'k.help': 'Tuş başvurusu', 'k.mute': 'Sesi kapat', 'k.time': 'Saat −/+ 30 dk',
  'k.fps': 'Performans göstergesi',
  'gp.sticks': 'Sol çubuk: yatış ve yunuslama · sağ çubuk: bakış', 'gp.throttle': 'Tetikler: gaz · omuz tuşları: dümen',
  'gp.buttons': 'A iniş takımı · B flap aşağı · X flap yukarı · Y fren', 'gp.views': 'Yön tuşları: görünümler · Back: sonraki görünüm · Start: duraklat',
  'tc.stick': 'Sol ped: kumanda (yatış ve yunuslama)', 'tc.throttle': 'Sağ kaydırıcı: gaz', 'tc.buttons': 'Düğmeler: flap, iniş takımı, görünüm, fren · ☰ menü',
  'cr.title': 'Emeği geçenler', 'cr.data': 'Harita ve arazi verileri', 'cr.software': 'Yazılım', 'cr.aircraft': 'Uçaklar, sesler ve uçuş modelleri',
  'cr.team': 'Geliştiren', 'cr.license': 'Her varlık kendi lisansına tabidir; ayrıntılar CREDITS.md dosyasında.',
  'toast.flaps': 'Flaplar {v}', 'toast.flapsUp': 'Flaplar yukarıda', 'toast.gearDown': 'İniş takımı aşağıda', 'toast.gearUp': 'İniş takımı yukarıda',
  'toast.pbOn': 'Park freni çekildi', 'toast.pbOff': 'Park freni bırakıldı', 'toast.sbOn': 'Hava freni açıldı', 'toast.sbOff': 'Hava freni kapandı',
  'toast.apOn': 'Otopilot devrede', 'toast.apOff': 'Otopilot devre dışı', 'toast.muted': 'Ses kapatıldı', 'toast.unmuted': 'Ses açıldı',
  'toast.hudOn': 'HUD açık', 'toast.hudOff': 'HUD gizlendi · göstermek için Tab', 'toast.view': '{v} görünümü', 'toast.time': 'Yerel saat {t}',
  'toast.lightsOn': 'Dış ışıklar açık', 'toast.lightsOff': 'Dış ışıklar kapalı', 'toast.engOn': 'Motor çalışıyor', 'toast.engOff': 'Motor durduruldu',
  'view.cockpit': 'Kokpit', 'view.chase': 'Takip', 'view.orbit': 'Yörünge', 'view.flyby': 'Geçiş', 'view.tower': 'Kule', 'view.free': 'Drone',
  'crash.title': 'Kaza', 'crash.hint': 'Yeniden başlamak için R tuşuna basın', 'crash.restart': 'Yeniden başlat', 'crash.newFlight': 'Yeni uçuş',
  'crash.reason': 'Çarpma', 'crash.water': 'Körfeze düştünüz', 'crash.ground': 'Yere çarpma', 'crash.building': 'Binaya çarpma',
  'crash.structure': 'Bir yapıya çarpma', 'crash.overspeed': 'Yapısal hız aşımı', 'crash.gear': 'İniş takımı çöktü',
  'hud.ias': 'HIZ', 'hud.alt': 'İRTİFA', 'hud.vs': 'DİKEY', 'hud.hdg': 'BAŞ', 'hud.thr': 'GAZ', 'hud.flaps': 'FLAP', 'hud.gear': 'TEKER',
  'hud.kt': 'KT', 'hud.ft': 'FT', 'hud.fpm': 'FT/DK', 'hud.pbrake': 'PARK FRENİ', 'hud.sbrake': 'HAVA FRENİ', 'hud.ap': 'OTOPİLOT', 'hud.stall': 'STALL',
  'hud.brakes': 'FREN', 'hud.down': 'AŞAĞI', 'hud.up': 'YUKARI', 'hud.transit': 'HAREKETTE', 'hud.fixed': 'SABİT', 'hud.ab': 'A/Y', 'hud.agl': 'YER',
  'hud.paused': 'DURAKLATILDI', 'hud.gs': 'YH', 'hud.auto': 'OTO',
  'dbg.title': 'Performans',
  'tips': [
    'Kamera görünümleri arasında geçiş için V tuşuna, doğrudan kokpit, takip, yörünge, geçiş, kule ve drone için 1–6 tuşlarına basın.',
    'Etrafa bakmak için fareyle sürükleyin; tekerlek yakınlaştırır. Takip görünümünde mesafeyi ayarlar.',
    'Flaplar için [ ve ], iniş takımı için G, park freni için Shift+B kullanın.',
    'O ve Shift+O saati 30 dakika ileri ya da geri alır. Körfez üzerinde altın saat görülmeye değer.',
    'Esc simülatörü duraklatır. Ayarlar, kontroller ve yeni uçuş duraklatma menüsündedir.',
    'Sinematik uçuş için Tab HUD’u gizler; H hızlı tuş başvurusunu açar.',
    'San Francisco’nun deniz sisi “Karl the Fog” yaz öğleden sonraları Golden Gate’ten içeri akar.',
    'Golden Gate Köprüsü’nün kuleleri sudan 227 m (746 ft) yükselir. Resmî rengi “International Orange”dır.',
    'SFO’nun paralel pistleri 28L ve 28R arasında yalnızca 750 ft vardır; eşzamanlı yaklaşmalarda dünyanın en yakın pistlerindendir.',
    'Salesforce Tower 326 m (1.070 ft) ile San Francisco’nun en yüksek binasıdır.',
    'Alcatraz Adası, ABD batı kıyısının 1854’te yakılan ilk deniz fenerine ev sahipliği yaptı.',
    'Şehrin üzerindeki üç ayaklı anten Sutro Tower 298 m (977 ft) yüksekliğindedir.',
    'Bay Bridge, Golden Gate Köprüsü’nden altı ay önce, Kasım 1936’da açıldı.',
    'A320, dijital fly-by-wire uçuş kumandalarına sahip ilk yolcu uçağıdır.',
  ],
};

const STRINGS = { en: EN, tr: TR };
let lang = 'en';

export function setLang(l) { lang = STRINGS[l] ? l : 'en'; if (typeof document !== 'undefined') document.documentElement.lang = lang; }
export function getLang() { return lang; }
export function t(key, vars) {
  let s = STRINGS[lang][key] ?? EN[key] ?? key;
  if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return s;
}
/** Pick a localized value from {en, tr} objects (spawn labels, weather labels) or plain strings. */
export function loc(v) { return v && typeof v === 'object' ? (v[lang] ?? v.en ?? Object.values(v)[0]) : (v ?? ''); }

export function applyI18n(root) {
  if (!root) return;
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
}

/** Locale-aware number formatting with grouping (1,070 / 1.070). */
export function fmtInt(n) {
  const v = Math.round(n);
  const s = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'tr' ? '.' : ',');
  return (v < 0 ? '−' : '') + s;
}
export function fmtTime(hours) {
  let h = ((hours % 24) + 24) % 24, m = Math.round((h - Math.floor(h)) * 60);
  h = Math.floor(h); if (m === 60) { m = 0; h = (h + 1) % 24; }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
