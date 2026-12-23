// Names, start points and the short texts of the sightseeing tour.
// x east, z south in metres from downtown; y in metres above the sea.
export const LANDMARKS = [
  { id: 'gg', name: 'Golden Gate Köprüsü', x: -5159, z: -4412, y: 235, r: 14000, big: 1 },
  { id: 'bb', name: 'Körfez Köprüsü', x: 3712, z: -2019, y: 165, r: 11000, big: 1 },
  { id: 'salesforce', name: 'Salesforce Tower', x: 2033, z: -1085, y: 335, r: 9000 },
  { id: 'transamerica', name: 'Transamerica Piramidi', x: 1516, z: -1683, y: 268, r: 6500 },
  { id: 'coit', name: 'Coit Kulesi', x: 1248, z: -2483, y: 158, r: 5500 },
  { id: 'ferry', name: 'Ferry Building', x: 2340, z: -1724, y: 82, r: 4200 },
  { id: 'alcatraz', name: 'Alcatraz', x: -264, z: -5183, y: 66, r: 9500, big: 1 },
  { id: 'sutro', name: 'Sutro Kulesi', x: -2894, z: 2748, y: 555, r: 10000 },
  { id: 'oracle', name: 'Oracle Park', x: 2674, z: 170, y: 50, r: 5000 },
  { id: 'chase', name: 'Chase Center', x: 2872, z: 1346, y: 45, r: 4000 },
  { id: 'palace', name: 'Güzel Sanatlar Sarayı', x: -2502, z: -2544, y: 55, r: 4200 },
  { id: 'cityhall', name: 'Belediye Sarayı', x: 67, z: 80, y: 110, r: 3800 },
  { id: 'angel', name: 'Angel Adası', x: -881, z: -9102, y: 250, r: 10000 },
  { id: 'treasure', name: 'Treasure Adası', x: 4352, z: -4828, y: 30, r: 7000 },
  { id: 'park', name: 'Golden Gate Parkı', x: -5300, z: 1150, y: 95, r: 6000 },
  { id: 'tam', name: 'Tamalpais Dağı', x: -15549, z: -15938, y: 800, r: 26000 },
  { id: 'coliseum', name: 'Oakland Coliseum', x: 19339, z: 3145, y: 55, r: 5000 },
  { id: 'sfo', name: 'SFO Havalimanı', x: 3900, z: 17800, y: 60, r: 15000 },
  { id: 'oak', name: 'Oakland Havalimanı', x: 17600, z: 6500, y: 60, r: 13000 },
];

// words set on the chart: name, x, z, size class, water?
export const CHART_NAMES = [
  ['San Francisco', -1500, 1250, 3], ['Oakland', 14800, -2200, 2], ['Büyük Okyanus', -15500, 6500, 3, 1], ['San Francisco Körfezi', 10200, 11800, 2, 1], ['Berkeley', 13200, -9800, 1], ['Alameda', 12400, 1400, 1], ['Sausalito', -5900, -8900, 1], ['Daly City', -3900, 8800, 1],
  ['Pasifica', -6200, 17200, 1], ['San Mateo', 9200, 24600, 1], ['Hayward', 28400, 11600, 1], ['Half Moon Bay', -1300, 33000, 1], ['Marin', -10800, -12600, 2], ['Richmond', 6500, -16500, 1], ['San Leandro', 23000, 5600, 1], ['Tamalpais', -15400, -17000, 1],
];

// Free-flight start points. rwy: on the threshold; otherwise in the air.
export const STARTS = [
  { id: 'gg', name: 'Golden Gate', note: 'Havada, okyanustan köprüye doğru', at: { x: -8300, y: 330, z: -3560, hdg: 104, speed: 55 }, orbit: { x: -5159, z: -4412, y: 120, r: 1500, h: 330, a: 3.6 } },
  { id: 'sehir', name: 'Şehir merkezi', note: 'Havada, gökdelenlerin karşısında', at: { x: 5200, y: 380, z: -200, hdg: 291, speed: 54 }, orbit: { x: 1750, z: -1350, y: 130, r: 1900, h: 430, a: 1.0 } },
  { id: 'sfo28', name: 'SFO, pist 28R', note: 'Yerden kalkış, yolcu uçaklarının arasında', rwy: ['KSFO', '28R'], orbit: { x: 3700, z: 17700, y: 10, r: 1900, h: 330, a: 0.8 } },
  { id: 'sfo01', name: 'SFO, pist 01R', note: 'Yerden kalkış, şehir tam karşıda', rwy: ['KSFO', '01R'], orbit: { x: 3900, z: 18200, y: 10, r: 1700, h: 300, a: 2.9 } },
  { id: 'oak', name: 'Oakland, pist 28R', note: 'Küçük uçakların meydanı', rwy: ['KOAK', '28R'], orbit: { x: 18000, z: 6000, y: 10, r: 1500, h: 280, a: 1.9 } },
  { id: 'hmb', name: 'Half Moon Bay, pist 30', note: 'Okyanus kıyısında sakin bir pist', rwy: ['KHAF', '30'], orbit: { x: -7150, z: 29600, y: 20, r: 1500, h: 260, a: 4.4 } },
  { id: 'sql', name: 'San Carlos, pist 30', note: 'Körfezin güneyi, tuz havuzlarının yanı', rwy: ['KSQL', '30'], orbit: { x: 15000, z: 29700, y: 10, r: 1300, h: 240, a: 0.6 } },
  { id: 'alcatraz', name: 'Alcatraz', note: 'Havada, adaya alçaktan yaklaşma', at: { x: 2900, y: 210, z: -6500, hdg: 293, speed: 54 }, orbit: { x: -264, z: -5183, y: 25, r: 720, h: 190, a: 2.2 } },
  { id: 'tam', name: 'Tamalpais Dağı', note: 'Havada, Marin sırtlarının üstünde', at: { x: -11800, y: 760, z: -12300, hdg: 300, speed: 54 }, orbit: { x: -15549, z: -15938, y: 600, r: 2900, h: 1050, a: 2.4 } },
];

// Stops of the sightseeing flight. near: how close (metres, seen from above) counts as a visit.
export const TOUR = [
  { name: 'Körfez Köprüsü', x: 3712, z: -2019, y: 380, near: 1000, text: '1936’da, Golden Gate’ten altı ay önce açıldı. Doğu yakası 2013’te baştan yapıldı.' },
  { name: 'Ferry Building', x: 2340, z: -1724, y: 380, near: 900, text: '1898’den beri ayakta. 75 metrelik saat kulesi 1906 ve 1989 depremlerinden sağ çıktı.' },
  { name: 'Salesforce Tower', x: 2033, z: -1085, y: 430, near: 900, text: '326 metreyle şehrin en yüksek binası. 2018’de açıldı.' },
  { name: 'Coit Kulesi', x: 1248, z: -2483, y: 330, near: 850, text: 'Telegraph Tepesi’nde, 1933 yapımı. 64 metre boyunda.' },
  { name: 'Alcatraz', x: -264, z: -5183, y: 300, near: 950, text: '1934–1963 arasında federal hapishaneydi. Bugün müze, martılar da ev sahibi.' },
  { name: 'Golden Gate Köprüsü', x: -5159, z: -4412, y: 360, near: 1000, text: '1937’de açıldığında dünyanın en uzun açıklığıydı: 1.280 metre. Rengi “uluslararası turuncu”.' },
  { name: 'Güzel Sanatlar Sarayı', x: -2502, z: -2544, y: 320, near: 900, text: '1915 Dünya Fuarı için yapıldı; fuardan geriye yerinde kalan son büyük yapı.' },
  { name: 'Sutro Kulesi', x: -2894, z: 2748, y: 640, near: 1100, text: '298 metrelik verici kulesi. Sisli günlerde şehirden yalnız onun ucu görünür.' },
  { name: 'Oracle Park', x: 2674, z: 170, y: 340, near: 1000, text: 'Giants’ın stadı. Uzun atışlar tribünü aşıp körfeze düşer.' },
];

// Air-race gates over open water: x, z, heading to fly through (degrees true)
export const GATES = [
  [5420, -1530, 310.4], [4185, -2575, 310.4], [2850, -3560, 300], [1250, -4080, 280], [-560, -4420, 283], [-1500, -5060, 322], [-900, -5850, 60], [300, -5950, 118], [420, -5000, 215], [-900, -4560, 272], [-3100, -4560, 268], [-5159, -4412, 264.7], [-6500, -4230, 262],
];
