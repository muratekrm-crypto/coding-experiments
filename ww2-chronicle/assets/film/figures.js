/* Noir Film engine — figures: parametric historical characters drawn as ink silhouettes
   (the stage's rim-light pass supplies the edge light). Units: 1 unit ≈ 1 cm, feet at (0,0),
   y grows downward, the figure faces +x (flip with face = -1). */
(function () {
  'use strict';
  const NF = window.NF;
  const { clamp, lerp } = NF;
  const TAU = NF.TAU;

  // ---------------------------------------------------------------- character registry
  // head params: nose (length), droop (hook), chin (jut), jowl, brow, skull (roundness), lips
  const C = {};
  const def = (id, o) => (C[id] = Object.assign({ id, build: 'avg', h: 176, hair: 'short', beard: 'none', glasses: 'none', hat: 'none', outfit: 'suit', legs: 'trousers', acc: [], head: {} }, o));

  // leaders & politicians
  def('hitler', { name: { en: 'Adolf Hitler', tr: 'Adolf Hitler' }, h: 175, hair: 'sidepart', beard: 'toothbrush', outfit: 'tunic', legs: 'trousers', hat: 'none', head: { nose: 1.05, chin: 0.1, brow: 0.3 }, acc: ['armband'], tone: '#0d0d0c' });
  def('churchill', { name: { en: 'Winston Churchill', tr: 'Winston Churchill' }, build: 'stout', h: 168, hair: 'wisps', outfit: 'suit', hat: 'none', head: { nose: 0.8, droop: -0.2, chin: -0.2, jowl: 1, skull: 1.1, lips: 1.2 }, acc: ['cigar', 'bowtie'], tone: '#0c0c0e' });
  def('stalin', { name: { en: 'Joseph Stalin', tr: 'Josef Stalin' }, build: 'stocky', h: 168, hair: 'swept', beard: 'walrus', outfit: 'tunic_high', legs: 'boots', head: { nose: 1.0, droop: 0.2, chin: 0.05, brow: 0.4 }, acc: ['pipe_hand'], tone: '#0d0e0c' });
  def('roosevelt', { name: { en: 'Franklin D. Roosevelt', tr: 'Franklin D. Roosevelt' }, build: 'broad', h: 188, hair: 'receding', glasses: 'pince', outfit: 'cape', head: { nose: 1.1, chin: 0.6, brow: 0.2 }, acc: ['holder'], seated: true, tone: '#0c0d0f' });
  def('lenin', { name: { en: 'Vladimir Lenin', tr: 'Vladimir Lenin' }, h: 165, hair: 'bald', beard: 'goatee', outfit: 'suit', hat: 'none', head: { skull: 1.12, nose: 0.95, chin: 0.1 } });
  def('truman', { name: { en: 'Harry S. Truman', tr: 'Harry S. Truman' }, h: 175, hair: 'short_grey', glasses: 'round', outfit: 'suit', head: { nose: 1.0, chin: 0.2 }, acc: ['bowtie'] });
  def('mussolini', { name: { en: 'Benito Mussolini', tr: 'Benito Mussolini' }, build: 'stocky', h: 169, hair: 'bald', outfit: 'tunic', legs: 'boots', hat: 'fez_fascist', head: { nose: 1.0, chin: 1.0, jowl: 0.4, skull: 1.1 }, tone: '#0c0c0c' });
  def('chamberlain', { name: { en: 'Neville Chamberlain', tr: 'Neville Chamberlain' }, build: 'slim', h: 180, hair: 'grey_part', beard: 'small', outfit: 'suit', hat: 'homburg', head: { nose: 1.25, droop: 0.4, chin: 0.1, brow: 0.5 }, acc: ['umbrella', 'wingcollar'] });
  def('daladier', { name: { en: 'Édouard Daladier', tr: 'Édouard Daladier' }, build: 'stocky', h: 170, hair: 'short', outfit: 'suit', hat: 'fedora', head: { nose: 1.0, chin: 0.2, jowl: 0.3 } });
  def('reynaud', { name: { en: 'Paul Reynaud', tr: 'Paul Reynaud' }, build: 'slim', h: 160, hair: 'short', outfit: 'suit', head: { nose: 0.9 } });
  def('petain', { name: { en: 'Philippe Pétain', tr: 'Philippe Pétain' }, h: 176, hair: 'grey', beard: 'walrus_white', outfit: 'tunic', hat: 'kepi', legs: 'boots', head: { nose: 1.0, chin: 0.2 }, acc: ['medals'] });
  def('de_gaulle', { name: { en: 'Charles de Gaulle', tr: 'Charles de Gaulle' }, build: 'tall', h: 196, hair: 'short', beard: 'small', outfit: 'tunic', hat: 'kepi', legs: 'boots', head: { nose: 1.55, droop: 0.3, chin: -0.3, brow: 0.2 } });
  def('laval', { name: { en: 'Pierre Laval', tr: 'Pierre Laval' }, build: 'stocky', h: 165, hair: 'swept', beard: 'small', outfit: 'suit', acc: ['whitetie'] });
  def('molotov', { name: { en: 'Vyacheslav Molotov', tr: 'Vyaçeslav Molotov' }, build: 'stocky', h: 166, hair: 'receding', beard: 'small', glasses: 'pince', outfit: 'suit', head: { nose: 0.9, chin: 0.1, skull: 1.15 } });
  def('ribbentrop', { name: { en: 'Joachim von Ribbentrop', tr: 'Joachim von Ribbentrop' }, h: 180, hair: 'swept', outfit: 'suit', head: { nose: 1.0, chin: 0.4 } });
  def('goering', { name: { en: 'Hermann Göring', tr: 'Hermann Göring' }, build: 'stout', h: 178, hair: 'short', outfit: 'tunic', hat: 'peaked', legs: 'boots', head: { nose: 1.0, jowl: 0.8, chin: 0.2 }, acc: ['baton', 'medals'] });
  def('goebbels', { name: { en: 'Joseph Goebbels', tr: 'Joseph Goebbels' }, build: 'slim', h: 165, hair: 'swept', outfit: 'suit', head: { nose: 1.1, chin: -0.1, brow: 0.3 } });
  def('himmler', { name: { en: 'Heinrich Himmler', tr: 'Heinrich Himmler' }, h: 174, hair: 'short', beard: 'toothbrush', glasses: 'pince', outfit: 'tunic', hat: 'peaked', legs: 'boots', head: { nose: 0.9, chin: -0.3 } });
  def('heydrich', { name: { en: 'Reinhard Heydrich', tr: 'Reinhard Heydrich' }, build: 'tall', h: 191, hair: 'short', outfit: 'tunic', hat: 'peaked', legs: 'boots', head: { nose: 1.3, chin: 0.2 } });
  def('hess', { name: { en: 'Rudolf Hess', tr: 'Rudolf Hess' }, h: 175, hair: 'swept', outfit: 'tunic', legs: 'boots', head: { brow: 0.8, nose: 1.0 } });
  def('bormann', { name: { en: 'Martin Bormann', tr: 'Martin Bormann' }, build: 'stocky', h: 170, hair: 'short', outfit: 'tunic', legs: 'boots' });
  def('speer', { name: { en: 'Albert Speer', tr: 'Albert Speer' }, h: 185, hair: 'swept', outfit: 'suit' });
  def('george6', { name: { en: 'King George VI', tr: 'Kral VI. George' }, build: 'slim', h: 175, hair: 'short', outfit: 'naval', hat: 'naval', head: { nose: 1.0 }, acc: ['medals'] });
  def('attlee', { name: { en: 'Clement Attlee', tr: 'Clement Attlee' }, build: 'slim', h: 173, hair: 'bald', beard: 'small', outfit: 'suit', acc: ['pipe'] });
  def('eden', { name: { en: 'Anthony Eden', tr: 'Anthony Eden' }, build: 'slim', h: 183, hair: 'wavy', beard: 'small', outfit: 'suit', hat: 'homburg' });
  def('halifax', { name: { en: 'Lord Halifax', tr: 'Lord Halifax' }, build: 'tall', h: 196, hair: 'bald', outfit: 'suit', hat: 'bowler' });
  def('hopkins', { name: { en: 'Harry Hopkins', tr: 'Harry Hopkins' }, build: 'slim', h: 178, hair: 'short', outfit: 'suit', hat: 'fedora' });
  def('hull', { name: { en: 'Cordell Hull', tr: 'Cordell Hull' }, h: 178, hair: 'grey', outfit: 'suit' });
  def('byrnes', { name: { en: 'James F. Byrnes', tr: 'James F. Byrnes' }, h: 173, hair: 'receding', outfit: 'suit' });
  def('hirohito', { name: { en: 'Emperor Hirohito', tr: 'İmparator Hirohito' }, build: 'slim', h: 165, hair: 'short', beard: 'small', glasses: 'round', outfit: 'tunic', hat: 'none' });
  def('tojo', { name: { en: 'Hideki Tojo', tr: 'Hideki Tojo' }, h: 164, hair: 'bald', beard: 'small', glasses: 'round', outfit: 'tunic', hat: 'peaked_jp', legs: 'boots', head: { skull: 1.15, chin: 0.1 } });
  def('konoe', { name: { en: 'Fumimaro Konoe', tr: 'Fumimaro Konoe' }, build: 'tall', h: 185, hair: 'short', beard: 'small', outfit: 'suit' });
  def('matsuoka', { name: { en: 'Yōsuke Matsuoka', tr: 'Yōsuke Matsuoka' }, h: 160, hair: 'short', beard: 'small', glasses: 'round', outfit: 'suit' });
  def('suzuki', { name: { en: 'Kantarō Suzuki', tr: 'Kantarō Suzuki' }, h: 170, hair: 'grey', beard: 'walrus_white', outfit: 'suit' });
  def('togo', { name: { en: 'Shigenori Tōgō', tr: 'Shigenori Tōgō' }, h: 170, hair: 'short', beard: 'small', glasses: 'round', outfit: 'suit' });
  def('shigemitsu', { name: { en: 'Mamoru Shigemitsu', tr: 'Mamoru Şigemitsu' }, h: 168, hair: 'short', outfit: 'morning', hat: 'tophat', acc: ['cane'] });
  def('chiang', { name: { en: 'Chiang Kai-shek', tr: 'Çan Kay-şek' }, build: 'slim', h: 170, hair: 'bald', beard: 'small', outfit: 'tunic_high', hat: 'peaked', legs: 'boots', head: { skull: 1.1 } });
  def('mao', { name: { en: 'Mao Zedong', tr: 'Mao Zedong' }, build: 'stocky', h: 180, hair: 'swept', outfit: 'tunic_high' });
  def('zhou_enlai', { name: { en: 'Zhou Enlai', tr: 'Zhou Enlai' }, h: 170, hair: 'swept', outfit: 'tunic_high' });
  def('inonu', { name: { en: 'İsmet İnönü', tr: 'İsmet İnönü' }, build: 'slim', h: 163, hair: 'receding', beard: 'small', outfit: 'suit', hat: 'homburg', head: { nose: 1.15, droop: 0.2, chin: 0.0, brow: 0.3 }, acc: ['overcoat'] });
  def('saracoglu', { name: { en: 'Şükrü Saracoğlu', tr: 'Şükrü Saracoğlu' }, build: 'stocky', h: 170, hair: 'receding', beard: 'small', outfit: 'suit', hat: 'homburg' });
  def('menemencioglu', { name: { en: 'Numan Menemencioğlu', tr: 'Numan Menemencioğlu' }, h: 172, hair: 'bald', glasses: 'round', outfit: 'suit' });
  def('cakmak', { name: { en: 'Fevzi Çakmak', tr: 'Fevzi Çakmak' }, h: 172, hair: 'grey', beard: 'walrus_white', outfit: 'tunic', hat: 'kalpak', legs: 'boots', acc: ['medals'] });
  def('papen', { name: { en: 'Franz von Papen', tr: 'Franz von Papen' }, build: 'slim', h: 180, hair: 'grey_part', beard: 'small', outfit: 'suit', hat: 'homburg' });
  def('tito', { name: { en: 'Josip Broz Tito', tr: 'Josip Broz Tito' }, h: 172, hair: 'swept', outfit: 'tunic', hat: 'peaked', legs: 'boots' });
  def('badoglio', { name: { en: 'Pietro Badoglio', tr: 'Pietro Badoglio' }, h: 170, hair: 'bald', outfit: 'tunic', hat: 'peaked', legs: 'boots' });
  def('victor_emmanuel', { name: { en: 'King Victor Emmanuel III', tr: 'Kral III. Vittorio Emanuele' }, build: 'short', h: 153, hair: 'grey', beard: 'walrus_white', outfit: 'tunic', hat: 'peaked', legs: 'boots' });
  def('horthy', { name: { en: 'Miklós Horthy', tr: 'Miklós Horthy' }, h: 175, hair: 'receding', outfit: 'naval', hat: 'naval' });
  def('antonescu', { name: { en: 'Ion Antonescu', tr: 'Ion Antonescu' }, h: 170, hair: 'short', outfit: 'tunic', hat: 'peaked', legs: 'boots' });
  def('franco', { name: { en: 'Francisco Franco', tr: 'Francisco Franco' }, build: 'short', h: 163, hair: 'receding', beard: 'small', outfit: 'tunic', hat: 'garrison', legs: 'boots' });
  def('mannerheim', { name: { en: 'Carl Gustaf Mannerheim', tr: 'Carl Gustaf Mannerheim' }, build: 'tall', h: 190, hair: 'short', beard: 'small', outfit: 'greatcoat', hat: 'ushanka', legs: 'boots' });
  def('quisling', { name: { en: 'Vidkun Quisling', tr: 'Vidkun Quisling' }, h: 178, hair: 'short', outfit: 'tunic', legs: 'boots' });
  def('beck', { name: { en: 'Józef Beck', tr: 'Józef Beck' }, h: 178, hair: 'short', outfit: 'suit' });
  def('sikorski', { name: { en: 'Władysław Sikorski', tr: 'Władysław Sikorski' }, h: 175, hair: 'short', outfit: 'tunic', hat: 'peaked', legs: 'boots' });
  def('benes', { name: { en: 'Edvard Beneš', tr: 'Edvard Beneš' }, h: 165, hair: 'short', outfit: 'suit' });
  def('hacha', { name: { en: 'Emil Hácha', tr: 'Emil Hácha' }, h: 168, hair: 'bald', outfit: 'suit' });
  def('haakon7', { name: { en: 'King Haakon VII', tr: 'Kral VII. Haakon' }, build: 'tall', h: 190, hair: 'receding', beard: 'small', outfit: 'greatcoat', hat: 'peaked' });
  def('wilhelmina', { name: { en: 'Queen Wilhelmina', tr: 'Kraliçe Wilhelmina' }, h: 160, hair: 'bun', outfit: 'dress', hat: 'lady' });
  def('leopold3', { name: { en: 'King Leopold III', tr: 'Kral III. Leopold' }, h: 180, hair: 'short', outfit: 'tunic', legs: 'boots' });
  def('darlan', { name: { en: 'François Darlan', tr: 'François Darlan' }, h: 168, hair: 'short', outfit: 'naval', hat: 'naval' });
  def('giraud', { name: { en: 'Henri Giraud', tr: 'Henri Giraud' }, build: 'tall', h: 190, hair: 'short', beard: 'small', outfit: 'tunic', hat: 'kepi', legs: 'boots' });
  def('kalinin', { name: { en: 'Mikhail Kalinin', tr: 'Mihail Kalinin' }, h: 168, hair: 'grey', beard: 'goatee', glasses: 'round', outfit: 'suit' });
  def('beria', { name: { en: 'Lavrentiy Beria', tr: 'Lavrenti Beriya' }, build: 'stocky', h: 170, hair: 'bald', glasses: 'pince', outfit: 'suit' });

  // commanders
  const mil = (id, en, tr, o) => def(id, Object.assign({ name: { en, tr }, outfit: 'tunic', legs: 'boots', hat: 'peaked', hair: 'short' }, o || {}));
  mil('rommel', 'Erwin Rommel', 'Erwin Rommel', { head: { nose: 1.0, chin: 0.4 }, acc: ['goggles', 'binoculars'] });
  mil('guderian', 'Heinz Guderian', 'Heinz Guderian', { acc: ['binoculars'] });
  mil('manstein', 'Erich von Manstein', 'Erich von Manstein', { head: { nose: 1.3 } });
  mil('paulus', 'Friedrich Paulus', 'Friedrich Paulus', { build: 'tall', h: 185, outfit: 'greatcoat' });
  mil('keitel', 'Wilhelm Keitel', 'Wilhelm Keitel', { beard: 'small', acc: ['baton', 'monocle'] });
  mil('jodl', 'Alfred Jodl', 'Alfred Jodl', { hair: 'bald' });
  mil('doenitz', 'Karl Dönitz', 'Karl Dönitz', { outfit: 'naval', hat: 'naval', legs: 'trousers' });
  mil('raeder', 'Erich Raeder', 'Erich Raeder', { outfit: 'naval', hat: 'naval', legs: 'trousers' });
  mil('model', 'Walter Model', 'Walter Model', { glasses: 'monocle' });
  mil('rundstedt', 'Gerd von Rundstedt', 'Gerd von Rundstedt', { build: 'slim' });
  mil('kesselring', 'Albert Kesselring', 'Albert Kesselring', {});
  mil('zhukov', 'Georgy Zhukov', 'Georgi Jukov', { build: 'stocky', h: 170, head: { chin: 0.6, jowl: 0.3 }, acc: ['medals'] });
  mil('konev', 'Ivan Konev', 'İvan Konev', { hair: 'bald' });
  mil('rokossovsky', 'Konstantin Rokossovsky', 'Konstantin Rokossovski', { build: 'tall', h: 190 });
  mil('chuikov', 'Vasily Chuikov', 'Vasili Çuykov', { build: 'stocky', hair: 'wavy' });
  mil('vasilevsky', 'Aleksandr Vasilevsky', 'Aleksandr Vasilevski', {});
  mil('timoshenko', 'Semyon Timoshenko', 'Semyon Timoşenko', { hair: 'bald', build: 'stocky' });
  mil('eisenhower', 'Dwight D. Eisenhower', 'Dwight D. Eisenhower', { hair: 'receding', outfit: 'ike', legs: 'trousers', hat: 'garrison', head: { nose: 0.9, chin: 0.3 } });
  mil('montgomery', 'Bernard Montgomery', 'Bernard Montgomery', { build: 'slim', h: 170, hat: 'beret', beard: 'small', outfit: 'sweater', legs: 'trousers', head: { nose: 1.3, droop: 0.2, chin: -0.1 } });
  mil('patton', 'George S. Patton', 'George S. Patton', { build: 'tall', h: 188, hat: 'helmet_us', acc: ['pistols'] });
  mil('bradley', 'Omar Bradley', 'Omar Bradley', { hat: 'helmet_us', legs: 'trousers' });
  mil('marshall', 'George C. Marshall', 'George C. Marshall', { h: 183, legs: 'trousers' });
  mil('macarthur', 'Douglas MacArthur', 'Douglas MacArthur', { h: 183, glasses: 'aviator', hat: 'peaked_us', legs: 'trousers', acc: ['corncob'], head: { nose: 1.2, chin: 0.5 } });
  mil('nimitz', 'Chester Nimitz', 'Chester Nimitz', { outfit: 'naval', hat: 'naval', legs: 'trousers', hair: 'grey' });
  mil('halsey', 'William Halsey', 'William Halsey', { outfit: 'naval', hat: 'naval', legs: 'trousers', head: { brow: 0.8 } });
  mil('spruance', 'Raymond Spruance', 'Raymond Spruance', { outfit: 'naval', hat: 'naval', legs: 'trousers' });
  mil('yamamoto', 'Isoroku Yamamoto', 'İsoroku Yamamoto', { outfit: 'naval_white', hat: 'naval', legs: 'trousers', hair: 'short_grey' });
  mil('nagumo', 'Chūichi Nagumo', 'Çuiçi Nagumo', { outfit: 'naval', hat: 'naval', legs: 'trousers' });
  mil('yamashita', 'Tomoyuki Yamashita', 'Tomoyuki Yamaşita', { build: 'stout', h: 180, hair: 'bald', hat: 'peaked_jp' });
  mil('kurita', 'Takeo Kurita', 'Takeo Kurita', { outfit: 'naval', hat: 'naval', legs: 'trousers' });
  mil('percival', 'Arthur Percival', 'Arthur Percival', { build: 'slim', h: 185, beard: 'small', outfit: 'shorts', legs: 'shorts', hat: 'pith' });
  mil('wavell', 'Archibald Wavell', 'Archibald Wavell', {});
  mil('auchinleck', 'Claude Auchinleck', 'Claude Auchinleck', { build: 'tall' });
  mil('alexander', 'Harold Alexander', 'Harold Alexander', {});
  mil('slim', 'William Slim', 'William Slim', { hat: 'slouch' });
  mil('wainwright', 'Jonathan Wainwright', 'Jonathan Wainwright', { build: 'slim', h: 188, legs: 'trousers' });
  mil('stilwell', 'Joseph Stilwell', 'Joseph Stilwell', { glasses: 'round', hat: 'campaign' });
  mil('mcauliffe', 'Anthony McAuliffe', 'Anthony McAuliffe', { hat: 'helmet_us', legs: 'trousers' });
  mil('dowding', 'Hugh Dowding', 'Hugh Dowding', { beard: 'small', outfit: 'raf', legs: 'trousers' });
  mil('harris', 'Arthur Harris', 'Arthur Harris', { beard: 'small', outfit: 'raf', legs: 'trousers' });
  mil('gort', 'Lord Gort', 'Lord Gort', {});
  mil('ramsay', 'Bertram Ramsay', 'Bertram Ramsay', { outfit: 'naval', hat: 'naval', legs: 'trousers' });
  mil('stauffenberg', 'Claus von Stauffenberg', 'Claus von Stauffenberg', { build: 'tall', h: 185, glasses: 'eyepatch', acc: ['briefcase'] });
  mil('clark', 'Mark W. Clark', 'Mark W. Clark', { build: 'tall', h: 190, legs: 'trousers', head: { nose: 1.35 } });
  mil('leclerc', 'Philippe Leclerc', 'Philippe Leclerc', { hat: 'kepi', acc: ['cane'] });
  mil('anders', 'Władysław Anders', 'Władysław Anders', {});

  // others
  def('oppenheimer', { name: { en: 'J. Robert Oppenheimer', tr: 'J. Robert Oppenheimer' }, build: 'slim', h: 178, hair: 'short', hat: 'porkpie', outfit: 'suit', acc: ['cigarette'] });
  def('groves', { name: { en: 'Leslie Groves', tr: 'Leslie Groves' }, build: 'stout', h: 180, hair: 'short', outfit: 'tunic', legs: 'trousers', beard: 'small' });
  def('einstein', { name: { en: 'Albert Einstein', tr: 'Albert Einstein' }, h: 171, hair: 'wild', beard: 'walrus_white', outfit: 'suit' });
  def('schmidt_interpreter', { name: { en: 'Paul Schmidt', tr: 'Paul Schmidt' }, build: 'stocky', h: 175, hair: 'short', outfit: 'suit' });
  def('stenographer', { name: { en: 'Stenographer', tr: 'Stenograf' }, h: 172, hair: 'short', outfit: 'suit' });
  def('sarper', { name: { en: 'Selim Sarper', tr: 'Selim Sarper' }, h: 175, hair: 'receding', outfit: 'suit', glasses: 'round' });

  // generic
  const sold = (id, en, tr, hat, outfit, o) => def(id, Object.assign({ name: { en, tr }, generic: true, hat, outfit, legs: 'boots', acc: ['rifle', 'pack'] }, o || {}));
  sold('soldier_de', 'German soldier', 'Alman askeri', 'helmet_de', 'fieldcoat');
  sold('soldier_uk', 'British soldier', 'İngiliz askeri', 'helmet_uk', 'battledress', { legs: 'gaiters' });
  sold('soldier_us', 'American soldier', 'Amerikan askeri', 'helmet_us', 'fieldjacket', { legs: 'gaiters' });
  sold('soldier_su', 'Soviet soldier', 'Sovyet askeri', 'helmet_su', 'gymnastyorka');
  sold('soldier_jp', 'Japanese soldier', 'Japon askeri', 'helmet_jp', 'fieldcoat', { legs: 'puttees' });
  sold('soldier_pl', 'Polish soldier', 'Polonyalı asker', 'helmet_pl', 'fieldcoat');
  sold('soldier_fr', 'French soldier', 'Fransız askeri', 'helmet_fr', 'greatcoat');
  sold('soldier_it', 'Italian soldier', 'İtalyan askeri', 'helmet_it', 'fieldcoat');
  sold('soldier_tr', 'Turkish soldier', 'Türk askeri', 'helmet_tr', 'fieldcoat');
  def('sailor', { name: { en: 'Sailor', tr: 'Denizci' }, generic: true, hat: 'sailor', outfit: 'sailor', legs: 'trousers' });
  def('pilot', { name: { en: 'Pilot', tr: 'Pilot' }, generic: true, hat: 'flying', outfit: 'flightjacket', legs: 'boots' });
  def('officer', { name: { en: 'Officer', tr: 'Subay' }, generic: true, hat: 'peaked', outfit: 'tunic', legs: 'boots' });
  def('civilian_man', { name: { en: 'Civilian', tr: 'Sivil' }, generic: true, hat: 'fedora', outfit: 'overcoat', legs: 'trousers' });
  def('civilian_woman', { name: { en: 'Civilian', tr: 'Sivil' }, generic: true, hair: 'bun', hat: 'lady', outfit: 'dress', legs: 'skirt' });
  def('worker', { name: { en: 'Worker', tr: 'İşçi' }, generic: true, hat: 'flatcap', outfit: 'overalls', legs: 'trousers' });
  def('journalist', { name: { en: 'Journalist', tr: 'Gazeteci' }, generic: true, hat: 'fedora', outfit: 'suit', legs: 'trousers', acc: ['camera'] });
  def('narrator', { name: { en: 'Narrator', tr: 'Anlatıcı' }, generic: true, invisible: true });

  // characters added by the film briefs (appearance from the historical record)
  def('gandhi', { name: { en: 'Mahatma Gandhi', tr: 'Mahatma Gandi' }, build: 'slim', h: 164, hair: 'bald', glasses: 'round', outfit: 'cape', legs: 'skirt', head: { ear: 1.4 } });
  def('haile_selassie', { name: { en: 'Haile Selassie', tr: 'Hayle Selasiye' }, build: 'slim', h: 157, hair: 'short', beard: 'goatee', outfit: 'cape' });
  def('anne_frank', { name: { en: 'Anne Frank', tr: 'Anne Frank' }, build: 'slim', h: 150, hair: 'bun', outfit: 'dress', legs: 'skirt' });
  def('sophie_scholl', { name: { en: 'Sophie Scholl', tr: 'Sophie Scholl' }, build: 'slim', h: 160, hair: 'bun', outfit: 'dress', legs: 'skirt' });
  def('hans_scholl', { name: { en: 'Hans Scholl', tr: 'Hans Scholl' }, build: 'slim', h: 178, hair: 'wavy', outfit: 'overcoat', legs: 'trousers' });
  def('trotsky', { name: { en: 'Leon Trotsky', tr: 'Lev Troçki' }, h: 174, hair: 'wild', beard: 'goatee', glasses: 'round', outfit: 'suit' });
  def('khrushchev', { name: { en: 'Nikita Khrushchev', tr: 'Nikita Kruşçev' }, build: 'stout', h: 160, hair: 'bald', outfit: 'tunic', legs: 'boots' });
  def('ho_chi_minh', { name: { en: 'Ho Chi Minh', tr: 'Ho Şi Min' }, build: 'slim', h: 165, hair: 'short', beard: 'goatee', outfit: 'tunic_high' });
  def('ciano', { name: { en: 'Galeazzo Ciano', tr: 'Galeazzo Ciano' }, h: 178, hair: 'swept', outfit: 'suit' });
  def('primo_levi', { name: { en: 'Primo Levi', tr: 'Primo Levi' }, build: 'slim', h: 165, hair: 'short', glasses: 'round', outfit: 'overcoat' });
  def('ulkumen', { name: { en: 'Selahattin Ülkümen', tr: 'Selahattin Ülkümen' }, h: 175, hair: 'short', beard: 'small', outfit: 'suit', hat: 'fedora' });
  def('refik_saydam', { name: { en: 'Refik Saydam', tr: 'Refik Saydam' }, h: 172, hair: 'receding', glasses: 'round', outfit: 'suit' });
  def('knatchbull_hugessen', { name: { en: 'Sir Hughe Knatchbull-Hugessen', tr: 'Sir Hughe Knatchbull-Hugessen' }, build: 'tall', h: 186, hair: 'grey_part', outfit: 'suit', hat: 'homburg' });
  def('massigli', { name: { en: 'René Massigli', tr: 'René Massigli' }, h: 175, hair: 'receding', outfit: 'suit' });
  def('shigemitsu', { name: { en: 'Mamoru Shigemitsu', tr: 'Mamoru Şigemitsu' }, h: 168, hair: 'short', outfit: 'morning', hat: 'tophat', acc: ['cane'] });
  def('umezu', { name: { en: 'Yoshijirō Umezu', tr: 'Yoşijiro Umezu' }, h: 170, hair: 'short', beard: 'small', outfit: 'tunic', hat: 'peaked_jp', legs: 'boots' });
  def('anami', { name: { en: 'Korechika Anami', tr: 'Korechika Anami' }, h: 172, hair: 'short', outfit: 'tunic', hat: 'peaked_jp', legs: 'boots' });
  def('bevin', { name: { en: 'Ernest Bevin', tr: 'Ernest Bevin' }, build: 'stout', h: 170, hair: 'receding', glasses: 'round', outfit: 'suit' });
  def('bevan', { name: { en: 'Aneurin Bevan', tr: 'Aneurin Bevan' }, h: 180, hair: 'swept', outfit: 'suit' });
  def('stimson', { name: { en: 'Henry L. Stimson', tr: 'Henry L. Stimson' }, h: 178, hair: 'grey', beard: 'small', outfit: 'suit' });
  def('forrestal', { name: { en: 'James Forrestal', tr: 'James Forrestal' }, h: 175, hair: 'short', outfit: 'suit' });
  def('robert_jackson', { name: { en: 'Robert H. Jackson', tr: 'Robert H. Jackson' }, h: 178, hair: 'receding', outfit: 'suit' });
  def('eleanor_roosevelt', { name: { en: 'Eleanor Roosevelt', tr: 'Eleanor Roosevelt' }, build: 'tall', h: 180, hair: 'bun', outfit: 'dress', legs: 'skirt', hat: 'lady' });
  def('clemenceau', { name: { en: 'Georges Clemenceau', tr: 'Georges Clemenceau' }, build: 'stocky', h: 168, hair: 'bald', beard: 'walrus_white', outfit: 'morning' });
  def('wilson', { name: { en: 'Woodrow Wilson', tr: 'Woodrow Wilson' }, build: 'slim', h: 180, hair: 'grey_part', glasses: 'pince', outfit: 'morning', head: { chin: 0.6, nose: 1.1 } });
  def('lloyd_george', { name: { en: 'David Lloyd George', tr: 'David Lloyd George' }, h: 168, hair: 'wild', beard: 'walrus_white', outfit: 'morning' });
  def('de_lattre', { name: { en: 'Jean de Lattre de Tassigny', tr: 'Jean de Lattre de Tassigny' }, h: 178, hair: 'short', outfit: 'tunic', hat: 'kepi', legs: 'boots' });
  def('sarper', { name: { en: 'Selim Sarper', tr: 'Selim Sarper' }, h: 175, hair: 'receding', outfit: 'suit', glasses: 'round' });
  def('ota_minoru', { name: { en: 'Minoru Ōta', tr: 'Minoru Ōta' }, h: 170, hair: 'short', outfit: 'naval', hat: 'naval', legs: 'trousers' });
  def('tresckow', { name: { en: 'Henning von Tresckow', tr: 'Henning von Tresckow' }, h: 180, hair: 'short', outfit: 'tunic', hat: 'peaked', legs: 'boots' });
  def('schulenburg', { name: { en: 'Friedrich-Werner von der Schulenburg', tr: 'Friedrich-Werner von der Schulenburg' }, h: 178, hair: 'grey', beard: 'small', outfit: 'suit' });
  def('halder', { name: { en: 'Franz Halder', tr: 'Franz Halder' }, h: 175, hair: 'short', glasses: 'pince', outfit: 'tunic', hat: 'peaked', legs: 'boots' });
  def('falkenhorst', { name: { en: 'Nikolaus von Falkenhorst', tr: 'Nikolaus von Falkenhorst' }, h: 178, hair: 'short', outfit: 'tunic', hat: 'peaked', legs: 'boots' });
  def('yeremenko', { name: { en: 'Andrei Yeryomenko', tr: 'Andrey Yeryomenko' }, build: 'stocky', h: 172, hair: 'short', outfit: 'tunic', hat: 'peaked', legs: 'boots' });
  def('cunningham', { name: { en: 'Andrew Cunningham', tr: 'Andrew Cunningham' }, h: 175, hair: 'short', outfit: 'naval', hat: 'naval', legs: 'trousers' });
  def('oconnor', { name: { en: "Richard O'Connor", tr: "Richard O'Connor" }, build: 'slim', h: 170, hair: 'short', outfit: 'tunic', hat: 'peaked', legs: 'trousers' });
  def('patch', { name: { en: 'Alexander Patch', tr: 'Alexander Patch' }, h: 180, hair: 'short', outfit: 'tunic', hat: 'helmet_us', legs: 'trousers' });
  def('paasikivi', { name: { en: 'Juho Kusti Paasikivi', tr: 'Juho Kusti Paasikivi' }, build: 'stout', h: 175, hair: 'bald', outfit: 'suit' });
  def('ryti', { name: { en: 'Risto Ryti', tr: 'Risto Ryti' }, h: 180, hair: 'receding', outfit: 'suit' });
  def('koht', { name: { en: 'Halvdan Koht', tr: 'Halvdan Koht' }, h: 175, hair: 'grey', beard: 'small', outfit: 'suit' });
  def('eriksen', { name: { en: 'Birger Eriksen', tr: 'Birger Eriksen' }, h: 175, hair: 'short', outfit: 'tunic', hat: 'peaked', legs: 'boots' });
  def('hartenstein', { name: { en: 'Werner Hartenstein', tr: 'Werner Hartenstein' }, h: 176, hair: 'short', outfit: 'naval', hat: 'naval', legs: 'trousers' });
  def('abba_kovner', { name: { en: 'Abba Kovner', tr: 'Abba Kovner' }, build: 'slim', h: 175, hair: 'wild', outfit: 'overcoat' });
  def('rumkowski', { name: { en: 'Chaim Rumkowski', tr: 'Chaim Rumkowski' }, h: 170, hair: 'grey', glasses: 'round', outfit: 'overcoat' });
  def('sandys', { name: { en: 'Duncan Sandys', tr: 'Duncan Sandys' }, h: 180, hair: 'short', outfit: 'suit' });
  def('soldier_fi', { name: { en: 'Finnish soldier', tr: 'Fin askeri' }, generic: true, hat: 'ushanka', outfit: 'greatcoat', legs: 'boots', acc: ['rifle', 'pack'] });

  NF.CHAR = C;
  NF.charName = function (id, lang) {
    const c = C[id];
    if (c && c.name) return c.name[lang] || c.name.en;
    if (NF.EXTRA_CHAR && NF.EXTRA_CHAR[id]) return NF.EXTRA_CHAR[id].name[lang] || NF.EXTRA_CHAR[id].name.en;
    return id.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
  };
  // unknown ids (added by film briefs) get a plausible generic look
  NF.charSpec = function (id) {
    if (C[id]) return C[id];
    const extra = NF.EXTRA_CHAR && NF.EXTRA_CHAR[id];
    const look = ((extra && extra.look) || '').toLowerCase();
    const o = { id, h: 175, build: 'avg', hair: 'short', beard: 'none', glasses: 'none', hat: 'none', outfit: 'suit', legs: 'trousers', acc: [], head: {} };
    if (/uniform|general|officer|marshal|admiral|tunic/.test(look)) Object.assign(o, { outfit: 'tunic', legs: 'boots', hat: 'peaked' });
    if (/admiral|naval/.test(look)) Object.assign(o, { outfit: 'naval', hat: 'naval', legs: 'trousers' });
    if (/bald/.test(look)) o.hair = 'bald';
    if (/moustache|mustache/.test(look)) o.beard = 'small';
    if (/glasses|spectacles/.test(look)) o.glasses = 'round';
    if (/stout|heavy|portly/.test(look)) o.build = 'stout';
    if (/tall/.test(look)) Object.assign(o, { build: 'tall', h: 188 });
    if (/woman|queen|girl|she /.test(look)) Object.assign(o, { hair: 'bun', outfit: 'dress', legs: 'skirt', hat: 'none' });
    if (/hat|homburg|fedora/.test(look)) o.hat = 'homburg';
    C[id] = o;
    return o;
  };

  // ---------------------------------------------------------------- body metrics
  const BUILDS = {
    avg: { sh: 21, chest: 17, waist: 15, hip: 16, arm: 6.2, leg: 7.4, head: 23.5, neck: 6.5, belly: 0 },
    slim: { sh: 19.5, chest: 15.5, waist: 13.5, hip: 15, arm: 5.6, leg: 6.8, head: 23, neck: 6, belly: 0 },
    tall: { sh: 21, chest: 16.5, waist: 14.5, hip: 15.5, arm: 6, leg: 7.2, head: 24, neck: 6.4, belly: 0 },
    stout: { sh: 23, chest: 21, waist: 23, hip: 21, arm: 7.2, leg: 8.6, head: 25.5, neck: 8.5, belly: 1 },
    stocky: { sh: 22.5, chest: 19, waist: 18.5, hip: 18, arm: 7, leg: 8.2, head: 24.5, neck: 7.6, belly: 0.4 },
    broad: { sh: 24, chest: 20, waist: 17, hip: 17, arm: 7, leg: 7, head: 25, neck: 7.5, belly: 0.1 },
    short: { sh: 19, chest: 15.5, waist: 14.5, hip: 15.5, arm: 5.8, leg: 7, head: 22.5, neck: 6.2, belly: 0.1 },
  };

  // ---------------------------------------------------------------- poses
  // arm: [shoulder angle, elbow angle] radians; 0 = hanging down, + = forward (towards face).
  // lean: torso forward tilt. seat: seated. legs: 'stand' | 'walk' | 'sit' | 'kneel' | 'wide'
  const POSES = {
    stand: { f: [0.08, 0.12], b: [-0.05, 0.1], lean: 0, legs: 'stand' },
    attention: { f: [0.02, 0.02], b: [-0.02, 0.02], lean: -0.02, legs: 'stand' },
    behind: { f: [-0.35, 1.3], b: [-0.45, 1.1], lean: 0.02, legs: 'stand', handsBehind: true },
    gesture: { f: [1.05, 0.9], b: [0.1, 0.25], lean: 0.05, legs: 'stand', anim: 'gesture' },
    fist: { f: [2.1, 1.7], b: [0.15, 0.3], lean: 0.06, legs: 'wide', anim: 'fist' },
    point: { f: [1.25, 0.15], b: [0.1, 0.4], lean: 0.2, legs: 'stand' },
    lean_table: { f: [0.75, 0.2], b: [0.6, 0.2], lean: 0.42, legs: 'stand' },
    toast: { f: [1.35, 1.6], b: [0.1, 0.3], lean: 0.02, legs: 'stand', hold: 'glass' },
    handshake: { f: [0.85, 0.35], b: [0.05, 0.15], lean: 0.08, legs: 'stand' },
    salute: { f: [1.95, 2.55], b: [0.02, 0.05], lean: -0.02, legs: 'stand' },
    podium: { f: [0.7, 0.55], b: [0.6, 0.5], lean: 0.06, legs: 'stand', anim: 'gesture_small' },
    paper: { f: [0.75, 1.45], b: [0.7, 1.5], lean: 0.05, legs: 'stand', hold: 'paper' },
    cigar: { f: [0.55, 2.35], b: [0.1, 0.25], lean: 0.0, legs: 'stand' },
    walk: { f: [0.1, 0.2], b: [-0.1, 0.2], lean: 0.05, legs: 'walk', anim: 'walk' },
    march: { f: [0.1, 0.25], b: [-0.2, 0.6], lean: 0.05, legs: 'walk', anim: 'march', rifle: 'shoulder' },
    run: { f: [0.8, 1.3], b: [-0.6, 1.2], lean: 0.3, legs: 'walk', anim: 'run', rifle: 'port' },
    aim: { f: [1.45, 0.25], b: [1.2, 1.2], lean: 0.1, legs: 'kneel', rifle: 'aim' },
    sit: { f: [0.55, 1.15], b: [0.5, 1.1], lean: 0.05, legs: 'sit' },
    sit_write: { f: [0.95, 0.85], b: [0.6, 1.3], lean: 0.32, legs: 'sit', hold: 'pen', anim: 'write' },
    sit_listen: { f: [0.3, 1.3], b: [0.25, 1.2], lean: -0.04, legs: 'sit' },
    sit_talk: { f: [0.9, 1.1], b: [0.5, 1.1], lean: 0.08, legs: 'sit', anim: 'gesture_small' },
    sit_toast: { f: [1.25, 1.55], b: [0.5, 1.1], lean: 0.02, legs: 'sit', hold: 'glass' },
    sit_read: { f: [0.8, 1.5], b: [0.75, 1.5], lean: 0.12, legs: 'sit', hold: 'paper' },
    mourn: { f: [0.2, 0.3], b: [0.15, 0.3], lean: 0.12, head: 0.35, legs: 'stand' },
    cheer: { f: [2.7, 0.3], b: [2.4, 0.35], lean: -0.05, legs: 'stand', anim: 'cheer' },
    carry: { f: [0.6, 1.3], b: [0.55, 1.3], lean: 0.12, legs: 'walk', anim: 'walk', hold: 'bundle' },
  };
  NF.POSES = POSES;

  // ---------------------------------------------------------------- primitive helpers
  function limb(ctx, x1, y1, x2, y2, w1, w2) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L;
    ctx.beginPath();
    ctx.moveTo(x1 + nx * w1, y1 + ny * w1);
    ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
    ctx.arc(x2, y2, w2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true);
    ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
    ctx.arc(x1, y1, w1, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI, true);
    ctx.closePath();
    ctx.fill();
  }
  function blob(ctx, pts) {
    ctx.fill(NF.smoothPath(pts, true));
  }

  // ---------------------------------------------------------------- head (profile, facing +x)
  // origin at the ear; u = head height. Returns nothing; draws silhouette + details.
  function drawHead(ctx, spec, u, o) {
    const hp = Object.assign({ nose: 1, droop: 0, chin: 0, jowl: 0, brow: 0, skull: 1, lips: 1 }, spec.head || {});
    const body = o.body, det = o.detail, hi = o.hi;
    const nose = 0.1 * hp.nose, drp = 0.05 * hp.droop, chin = 0.06 * hp.chin, jowl = hp.jowl, sk = hp.skull;
    const p = new Path2D();
    // crown and forehead
    p.moveTo(-0.08 * u, -0.52 * u * sk);
    p.bezierCurveTo(0.18 * u, -0.56 * u * sk, 0.36 * u, -0.42 * u, 0.39 * u, -0.22 * u);
    // brow ridge
    p.quadraticCurveTo((0.43 + 0.02 * hp.brow) * u, -0.14 * u, 0.405 * u, -0.08 * u);
    // nose bridge → tip → base
    p.quadraticCurveTo((0.42 + nose * 0.3) * u, -0.02 * u, (0.44 + nose) * u, (0.08 + drp) * u);
    p.quadraticCurveTo((0.43 + nose * 0.6) * u, (0.15 + drp * 0.5) * u, 0.4 * u, 0.155 * u);
    // lips
    const lp = 0.012 * hp.lips;
    p.quadraticCurveTo((0.43 + lp) * u, 0.19 * u, (0.425 + lp) * u, 0.225 * u);
    p.lineTo(0.395 * u, 0.26 * u);
    p.quadraticCurveTo((0.425 + lp) * u, 0.285 * u, (0.405 + lp * 0.5) * u, 0.315 * u);
    // chin
    p.quadraticCurveTo(0.37 * u, 0.34 * u, (0.385 + chin) * u, 0.4 * u);
    p.quadraticCurveTo((0.38 + chin * 0.8) * u, 0.48 * u, 0.28 * u, 0.5 * u);
    // jaw & jowl
    p.quadraticCurveTo((0.16 + 0.05 * jowl) * u, (0.53 + 0.07 * jowl) * u, 0.12 * u, (0.6 + 0.04 * jowl) * u);
    // neck front down
    p.lineTo(0.13 * u, 1.05 * u);
    p.lineTo(-0.27 * u, 1.05 * u);
    // nape & back of skull
    p.lineTo(-0.25 * u, 0.42 * u);
    p.quadraticCurveTo(-0.3 * u, 0.25 * u, -0.43 * u * sk, 0.02 * u);
    p.bezierCurveTo(-0.5 * u * sk, -0.25 * u, -0.36 * u * sk, -0.5 * u * sk, -0.08 * u, -0.52 * u * sk);
    p.closePath();
    ctx.fillStyle = body;
    ctx.fill(p);

    // hair
    ctx.fillStyle = body;
    switch (spec.hair) {
      case 'sidepart': // flat, slicked with a forelock over the brow
        ctx.fill(NF.smoothPath([-0.45 * u, -0.05 * u, -0.46 * u, -0.38 * u, -0.1 * u, -0.6 * u, 0.25 * u, -0.52 * u, 0.4 * u, -0.34 * u, 0.44 * u, -0.2 * u, 0.36 * u, -0.22 * u, 0.28 * u, -0.34 * u, -0.1 * u, -0.4 * u, -0.38 * u, -0.1 * u]));
        break;
      case 'swept': // thick hair brushed back
        ctx.fill(NF.smoothPath([-0.5 * u, 0.1 * u, -0.58 * u, -0.3 * u, -0.3 * u, -0.66 * u, 0.12 * u, -0.66 * u, 0.36 * u, -0.46 * u, 0.36 * u, -0.34 * u, 0.1 * u, -0.42 * u, -0.3 * u, -0.2 * u, -0.42 * u, 0.12 * u]));
        break;
      case 'wild':
        ctx.fill(NF.smoothPath([-0.62 * u, 0.2 * u, -0.72 * u, -0.3 * u, -0.4 * u, -0.72 * u, 0.1 * u, -0.74 * u, 0.42 * u, -0.5 * u, 0.36 * u, -0.34 * u, 0.0 * u, -0.4 * u, -0.4 * u, 0.1 * u]));
        break;
      case 'wavy':
      case 'short':
      case 'short_grey':
      case 'grey':
      case 'grey_part':
        ctx.fill(NF.smoothPath([-0.47 * u, 0.02 * u, -0.5 * u, -0.34 * u, -0.1 * u, -0.6 * u, 0.26 * u, -0.5 * u, 0.36 * u, -0.36 * u, 0.2 * u, -0.42 * u, -0.3 * u, -0.2 * u]));
        break;
      case 'receding':
        ctx.fill(NF.smoothPath([-0.47 * u, 0.04 * u, -0.5 * u, -0.3 * u, -0.25 * u, -0.56 * u, 0.02 * u, -0.56 * u, -0.1 * u, -0.46 * u, -0.34 * u, -0.1 * u]));
        break;
      case 'bun':
        ctx.fill(NF.smoothPath([-0.5 * u, 0.1 * u, -0.52 * u, -0.34 * u, -0.1 * u, -0.6 * u, 0.3 * u, -0.5 * u, 0.4 * u, -0.3 * u, 0.2 * u, -0.4 * u, -0.3 * u, -0.1 * u]));
        NF.ellipse(ctx, -0.52 * u, 0.02 * u, 0.16 * u, 0.13 * u);
        ctx.fill();
        break;
      case 'wisps':
        ctx.save();
        ctx.strokeStyle = body;
        ctx.lineWidth = 0.035 * u;
        ctx.beginPath();
        ctx.moveTo(-0.3 * u, -0.46 * u);
        ctx.quadraticCurveTo(-0.05 * u, -0.66 * u, 0.12 * u, -0.56 * u);
        ctx.stroke();
        ctx.restore();
        break;
      default:
        break;
    }
    // facial hair (extends the profile)
    const mx = 0.4 * u;
    switch (spec.beard) {
      case 'toothbrush':
        ctx.fillRect(mx - 0.02 * u, 0.155 * u, 0.065 * u, 0.06 * u);
        break;
      case 'walrus':
      case 'walrus_white':
        ctx.fill(NF.smoothPath([mx - 0.06 * u, 0.15 * u, mx + 0.06 * u, 0.16 * u, mx + 0.08 * u, 0.22 * u, mx + 0.03 * u, 0.29 * u, mx - 0.03 * u, 0.24 * u, mx - 0.12 * u, 0.26 * u]));
        break;
      case 'small':
        ctx.fillRect(mx - 0.03 * u, 0.16 * u, 0.05 * u, 0.045 * u);
        break;
      case 'goatee':
        ctx.fill(NF.smoothPath([mx - 0.04 * u, 0.16 * u, mx + 0.04 * u, 0.17 * u, mx + 0.03 * u, 0.3 * u, mx + 0.0 * u, 0.55 * u, mx - 0.08 * u, 0.45 * u]));
        break;
      default:
        break;
    }
    // hat
    drawHat(ctx, spec.hat, u, body, det, hi);

    // details: ear, eye glint, glasses
    if (!o.tiny) {
      ctx.fillStyle = det;
      NF.ellipse(ctx, -0.04 * u, 0.02 * u, 0.06 * u, 0.1 * u);
      ctx.fill();
      // eye socket shadow + glint
      if (o.face !== false) {
        ctx.fillStyle = hi;
        ctx.globalAlpha *= 0.55;
        ctx.fillRect(0.3 * u, -0.07 * u, 0.045 * u, 0.018 * u);
        ctx.globalAlpha /= 0.55;
      }
      if (spec.glasses === 'round' || spec.glasses === 'pince' || spec.glasses === 'aviator') {
        ctx.save();
        ctx.strokeStyle = hi;
        ctx.lineWidth = Math.max(0.6, 0.018 * u);
        ctx.globalAlpha *= 0.85;
        ctx.beginPath();
        const gr = spec.glasses === 'aviator' ? 0.085 : 0.065;
        ctx.ellipse(0.33 * u, -0.05 * u, gr * 0.55 * u, gr * u, 0, 0, NF.TAU);
        if (spec.glasses !== 'pince') {
          ctx.moveTo(0.3 * u, -0.06 * u);
          ctx.lineTo(-0.05 * u, -0.03 * u);
        }
        ctx.stroke();
        ctx.globalAlpha *= 0.9;
        ctx.fillStyle = hi;
        ctx.fillRect(0.335 * u, -0.1 * u, 0.02 * u, 0.04 * u);
        ctx.restore();
      }
      if (spec.glasses === 'monocle' || (spec.acc || []).includes('monocle')) {
        ctx.save();
        ctx.strokeStyle = hi;
        ctx.lineWidth = Math.max(0.6, 0.02 * u);
        ctx.beginPath();
        ctx.arc(0.33 * u, -0.05 * u, 0.06 * u, 0, NF.TAU);
        ctx.stroke();
        ctx.restore();
      }
      if (spec.glasses === 'eyepatch') {
        ctx.save();
        ctx.fillStyle = '#000';
        ctx.fillRect(0.28 * u, -0.1 * u, 0.1 * u, 0.1 * u);
        ctx.strokeStyle = det;
        ctx.lineWidth = 0.02 * u;
        ctx.beginPath();
        ctx.moveTo(0.3 * u, -0.1 * u);
        ctx.lineTo(-0.3 * u, -0.25 * u);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawHat(ctx, hat, u, body, det, hi) {
    if (!hat || hat === 'none') return;
    ctx.fillStyle = body;
    const X = (v) => v * u;
    const path = (fn) => {
      const p = new Path2D();
      fn(p);
      p.closePath();
      ctx.fill(p);
      return p;
    };
    const visor = (x0, y0, x1, y1, drop = 0.06, th = 0.035) =>
      path((p) => {
        p.moveTo(X(x0), X(y0));
        p.quadraticCurveTo(X((x0 + x1) / 2), X(y0 - 0.01), X(x1), X(y1));
        p.quadraticCurveTo(X(x1 + 0.02), X(y1 + th * 0.6), X(x1 - 0.02), X(y1 + th));
        p.quadraticCurveTo(X((x0 + x1) / 2), X(y0 + th + drop * 0.2), X(x0 - 0.02), X(y0 + th));
      });
    const glint = (x, y, w, h, a = 0.45) => {
      ctx.save();
      ctx.fillStyle = hi;
      ctx.globalAlpha *= a;
      ctx.fillRect(X(x), X(y), X(w), X(h));
      ctx.restore();
      ctx.fillStyle = body;
    };
    switch (hat) {
      case 'peaked': // high-fronted "saddle" service cap
        path((p) => {
          p.moveTo(X(-0.48), X(-0.28));
          p.lineTo(X(0.42), X(-0.33));
          p.lineTo(X(0.44), X(-0.46));
          p.quadraticCurveTo(X(0.62), X(-0.66), X(0.5), X(-0.82));
          p.quadraticCurveTo(X(0.1), X(-0.86), X(-0.3), X(-0.74));
          p.quadraticCurveTo(X(-0.62), X(-0.66), X(-0.56), X(-0.5));
          p.quadraticCurveTo(X(-0.5), X(-0.4), X(-0.48), X(-0.28));
        });
        visor(0.36, -0.34, 0.74, -0.2);
        glint(0.3, -0.63, 0.07, 0.06, 0.5);
        glint(-0.44, -0.46, 0.84, 0.018, 0.25);
        break;
      case 'peaked_us':
        path((p) => {
          p.moveTo(X(-0.5), X(-0.28));
          p.lineTo(X(0.42), X(-0.33));
          p.quadraticCurveTo(X(0.6), X(-0.55), X(0.52), X(-0.68));
          p.quadraticCurveTo(X(0.0), X(-0.8), X(-0.52), X(-0.66));
          p.quadraticCurveTo(X(-0.62), X(-0.5), X(-0.5), X(-0.28));
        });
        visor(0.36, -0.34, 0.8, -0.24, 0.08, 0.04);
        // gold braid ("scrambled eggs") on the visor
        ctx.save();
        ctx.strokeStyle = hi;
        ctx.globalAlpha *= 0.4;
        ctx.lineWidth = X(0.01);
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.arc(X(0.45 + i * 0.07), X(-0.29 + i * 0.012), X(0.02), 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
        ctx.fillStyle = body;
        glint(0.22, -0.58, 0.1, 0.09, 0.45);
        break;
      case 'peaked_jp':
        path((p) => {
          p.moveTo(X(-0.47), X(-0.28));
          p.lineTo(X(0.42), X(-0.33));
          p.quadraticCurveTo(X(0.52), X(-0.5), X(0.46), X(-0.64));
          p.quadraticCurveTo(X(0.0), X(-0.7), X(-0.46), X(-0.62));
          p.quadraticCurveTo(X(-0.54), X(-0.44), X(-0.47), X(-0.28));
        });
        visor(0.36, -0.34, 0.68, -0.25);
        glint(0.3, -0.52, 0.05, 0.05, 0.5);
        break;
      case 'naval':
        path((p) => {
          p.moveTo(X(-0.5), X(-0.28));
          p.lineTo(X(0.43), X(-0.33));
          p.quadraticCurveTo(X(0.62), X(-0.5), X(0.56), X(-0.64));
          p.quadraticCurveTo(X(0.0), X(-0.72), X(-0.58), X(-0.62));
          p.quadraticCurveTo(X(-0.6), X(-0.44), X(-0.5), X(-0.28));
        });
        visor(0.36, -0.34, 0.74, -0.23);
        glint(0.22, -0.5, 0.12, 0.08, 0.45);
        break;
      case 'kepi':
        path((p) => {
          p.moveTo(X(-0.44), X(-0.28));
          p.lineTo(X(0.42), X(-0.33));
          p.lineTo(X(0.38), X(-0.82));
          p.quadraticCurveTo(X(0.0), X(-0.9), X(-0.36), X(-0.86));
          p.closePath();
        });
        visor(0.36, -0.34, 0.66, -0.3, 0.02, 0.03);
        glint(-0.42, -0.46, 0.82, 0.02, 0.3);
        glint(-0.4, -0.6, 0.78, 0.015, 0.2);
        break;
      case 'homburg':
        path((p) => {
          p.moveTo(X(-0.43), X(-0.36));
          p.quadraticCurveTo(X(-0.46), X(-0.72), X(-0.24), X(-0.84));
          p.quadraticCurveTo(X(0.0), X(-0.74), X(0.24), X(-0.86));
          p.quadraticCurveTo(X(0.46), X(-0.74), X(0.42), X(-0.37));
        });
        path((p) => {
          p.moveTo(X(-0.72), X(-0.44));
          p.quadraticCurveTo(X(-0.64), X(-0.34), X(-0.4), X(-0.34));
          p.lineTo(X(0.46), X(-0.38));
          p.quadraticCurveTo(X(0.7), X(-0.38), X(0.76), X(-0.48));
          p.quadraticCurveTo(X(0.74), X(-0.33), X(0.44), X(-0.31));
          p.lineTo(X(-0.42), X(-0.28));
          p.quadraticCurveTo(X(-0.68), X(-0.3), X(-0.72), X(-0.44));
        });
        glint(-0.42, -0.46, 0.86, 0.05, 0.12);
        break;
      case 'fedora':
        path((p) => {
          p.moveTo(X(-0.43), X(-0.36));
          p.quadraticCurveTo(X(-0.46), X(-0.72), X(-0.18), X(-0.82));
          p.quadraticCurveTo(X(0.12), X(-0.72), X(0.4), X(-0.7));
          p.quadraticCurveTo(X(0.46), X(-0.56), X(0.42), X(-0.37));
        });
        path((p) => {
          p.moveTo(X(-0.7), X(-0.3));
          p.quadraticCurveTo(X(-0.5), X(-0.36), X(-0.4), X(-0.35));
          p.lineTo(X(0.5), X(-0.4));
          p.quadraticCurveTo(X(0.72), X(-0.38), X(0.82), X(-0.28));
          p.quadraticCurveTo(X(0.6), X(-0.3), X(0.44), X(-0.33));
          p.lineTo(X(-0.4), X(-0.29));
        });
        glint(-0.42, -0.45, 0.84, 0.05, 0.12);
        break;
      case 'porkpie':
        path((p) => {
          p.moveTo(X(-0.42), X(-0.36));
          p.lineTo(X(-0.4), X(-0.66));
          p.lineTo(X(0.4), X(-0.68));
          p.lineTo(X(0.42), X(-0.38));
        });
        path((p) => {
          p.moveTo(X(-0.66), X(-0.32));
          p.lineTo(X(0.68), X(-0.4));
          p.lineTo(X(0.7), X(-0.34));
          p.lineTo(X(-0.64), X(-0.27));
        });
        break;
      case 'bowler':
        path((p) => {
          p.moveTo(X(-0.42), X(-0.36));
          p.bezierCurveTo(X(-0.46), X(-0.95), X(0.46), X(-0.95), X(0.42), X(-0.38));
        });
        path((p) => {
          p.moveTo(X(-0.64), X(-0.36));
          p.quadraticCurveTo(X(-0.5), X(-0.32), X(-0.4), X(-0.33));
          p.lineTo(X(0.44), X(-0.37));
          p.quadraticCurveTo(X(0.58), X(-0.37), X(0.66), X(-0.42));
          p.quadraticCurveTo(X(0.62), X(-0.3), X(0.44), X(-0.31));
          p.lineTo(X(-0.4), X(-0.27));
          p.quadraticCurveTo(X(-0.6), X(-0.28), X(-0.64), X(-0.36));
        });
        break;
      case 'tophat':
        path((p) => {
          p.moveTo(X(-0.4), X(-0.36));
          p.quadraticCurveTo(X(-0.36), X(-0.8), X(-0.42), X(-1.28));
          p.lineTo(X(0.44), X(-1.3));
          p.quadraticCurveTo(X(0.38), X(-0.8), X(0.42), X(-0.38));
        });
        path((p) => {
          p.moveTo(X(-0.64), X(-0.38));
          p.quadraticCurveTo(X(-0.5), X(-0.32), X(-0.4), X(-0.33));
          p.lineTo(X(0.44), X(-0.37));
          p.quadraticCurveTo(X(0.58), X(-0.37), X(0.66), X(-0.44));
          p.quadraticCurveTo(X(0.62), X(-0.3), X(0.44), X(-0.31));
          p.lineTo(X(-0.4), X(-0.27));
        });
        glint(-0.38, -1.2, 0.04, 0.8, 0.18);
        break;
      case 'beret':
        path((p) => {
          p.moveTo(X(-0.46), X(-0.34));
          p.quadraticCurveTo(X(-0.62), X(-0.56), X(-0.3), X(-0.7));
          p.quadraticCurveTo(X(0.2), X(-0.82), X(0.5), X(-0.58));
          p.quadraticCurveTo(X(0.62), X(-0.46), X(0.4), X(-0.42));
          p.quadraticCurveTo(X(0.0), X(-0.4), X(-0.46), X(-0.34));
        });
        glint(0.12, -0.62, 0.07, 0.07, 0.6);
        glint(0.23, -0.6, 0.06, 0.06, 0.5);
        break;
      case 'garrison':
        path((p) => {
          p.moveTo(X(-0.46), X(-0.36));
          p.lineTo(X(0.44), X(-0.4));
          p.quadraticCurveTo(X(0.5), X(-0.5), X(0.36), X(-0.58));
          p.lineTo(X(-0.4), X(-0.62));
          p.quadraticCurveTo(X(-0.52), X(-0.5), X(-0.46), X(-0.36));
        });
        break;
      case 'fez_fascist':
        path((p) => {
          p.moveTo(X(-0.36), X(-0.36));
          p.lineTo(X(0.36), X(-0.4));
          p.lineTo(X(0.3), X(-0.8));
          p.lineTo(X(-0.3), X(-0.76));
        });
        ctx.fillRect(X(-0.34), X(-0.8), X(0.1), X(0.34));
        break;
      case 'kalpak':
        path((p) => {
          p.moveTo(X(-0.44), X(-0.32));
          p.lineTo(X(0.44), X(-0.36));
          p.quadraticCurveTo(X(0.5), X(-0.6), X(0.44), X(-0.8));
          p.quadraticCurveTo(X(0.0), X(-0.86), X(-0.44), X(-0.78));
          p.quadraticCurveTo(X(-0.5), X(-0.56), X(-0.44), X(-0.32));
        });
        break;
      case 'ushanka':
        path((p) => {
          p.moveTo(X(-0.52), X(0.14));
          p.quadraticCurveTo(X(-0.66), X(-0.5), X(-0.1), X(-0.82));
          p.quadraticCurveTo(X(0.5), X(-0.76), X(0.54), X(-0.36));
          p.lineTo(X(0.32), X(-0.36));
          p.quadraticCurveTo(X(-0.1), X(-0.3), X(-0.3), X(0.12));
        });
        break;
      case 'helmet_de': // Stahlhelm with flared skirt
        path((p) => {
          p.moveTo(X(-0.62), X(0.1));
          p.quadraticCurveTo(X(-0.54), X(-0.06), X(-0.54), X(-0.26));
          p.bezierCurveTo(X(-0.56), X(-0.8), X(0.44), X(-0.84), X(0.48), X(-0.32));
          p.quadraticCurveTo(X(0.56), X(-0.22), X(0.54), X(-0.18));
          p.lineTo(X(0.3), X(-0.24));
          p.quadraticCurveTo(X(-0.1), X(-0.24), X(-0.32), X(-0.08));
          p.quadraticCurveTo(X(-0.44), X(0.06), X(-0.62), X(0.1));
        });
        break;
      case 'helmet_uk': // Brodie: shallow bowl, wide brim
        path((p) => {
          p.moveTo(X(-0.32), X(-0.42));
          p.bezierCurveTo(X(-0.3), X(-0.78), X(0.36), X(-0.78), X(0.36), X(-0.46));
        });
        path((p) => {
          p.moveTo(X(-0.8), X(-0.32));
          p.quadraticCurveTo(X(0.0), X(-0.5), X(0.82), X(-0.44));
          p.lineTo(X(0.8), X(-0.38));
          p.quadraticCurveTo(X(0.0), X(-0.42), X(-0.78), X(-0.26));
        });
        break;
      case 'helmet_us':
        path((p) => {
          p.moveTo(X(-0.6), X(0.04));
          p.bezierCurveTo(X(-0.66), X(-0.86), X(0.52), X(-0.9), X(0.56), X(-0.24));
          p.lineTo(X(0.46), X(-0.2));
          p.quadraticCurveTo(X(0.0), X(-0.26), X(-0.4), X(0.06));
        });
        glint(-0.3, -0.64, 0.3, 0.02, 0.2);
        break;
      case 'helmet_su':
        path((p) => {
          p.moveTo(X(-0.58), X(-0.06));
          p.bezierCurveTo(X(-0.6), X(-0.86), X(0.52), X(-0.88), X(0.56), X(-0.16));
          p.lineTo(X(0.4), X(-0.22));
          p.quadraticCurveTo(X(-0.1), X(-0.24), X(-0.36), X(-0.04));
        });
        break;
      case 'helmet_jp':
        path((p) => {
          p.moveTo(X(-0.54), X(-0.1));
          p.bezierCurveTo(X(-0.56), X(-0.82), X(0.48), X(-0.84), X(0.52), X(-0.2));
          p.lineTo(X(-0.3), X(-0.12));
        });
        glint(0.18, -0.6, 0.06, 0.06, 0.5);
        break;
      case 'helmet_fr':
        path((p) => {
          p.moveTo(X(-0.64), X(-0.2));
          p.quadraticCurveTo(X(-0.5), X(-0.3), X(-0.46), X(-0.44));
          p.bezierCurveTo(X(-0.44), X(-0.9), X(0.44), X(-0.9), X(0.46), X(-0.44));
          p.quadraticCurveTo(X(0.5), X(-0.3), X(0.66), X(-0.24));
          p.lineTo(X(0.2), X(-0.3));
          p.lineTo(X(-0.2), X(-0.26));
        });
        ctx.fillRect(X(-0.04), X(-0.96), X(0.08), X(0.2));
        break;
      case 'helmet_it':
      case 'helmet_pl':
      case 'helmet_tr':
        path((p) => {
          p.moveTo(X(-0.58), X(-0.02));
          p.bezierCurveTo(X(-0.6), X(-0.86), X(0.5), X(-0.88), X(0.54), X(-0.2));
          p.lineTo(X(0.2), X(-0.26));
          p.quadraticCurveTo(X(-0.2), X(-0.22), X(-0.4), X(-0.02));
        });
        break;
      case 'pith':
        path((p) => {
          p.moveTo(X(-0.76), X(-0.2));
          p.quadraticCurveTo(X(-0.56), X(-0.34), X(-0.46), X(-0.5));
          p.bezierCurveTo(X(-0.42), X(-0.92), X(0.46), X(-0.92), X(0.5), X(-0.5));
          p.quadraticCurveTo(X(0.6), X(-0.34), X(0.8), X(-0.26));
          p.quadraticCurveTo(X(0.0), X(-0.36), X(-0.76), X(-0.2));
        });
        break;
      case 'slouch':
        path((p) => {
          p.moveTo(X(-0.44), X(-0.36));
          p.bezierCurveTo(X(-0.46), X(-0.86), X(0.44), X(-0.86), X(0.44), X(-0.38));
        });
        path((p) => {
          p.moveTo(X(-0.9), X(-0.3));
          p.quadraticCurveTo(X(0.0), X(-0.44), X(0.9), X(-0.36));
          p.quadraticCurveTo(X(0.0), X(-0.36), X(-0.86), X(-0.24));
        });
        break;
      case 'campaign':
        path((p) => {
          p.moveTo(X(-0.32), X(-0.4));
          p.lineTo(X(0.0), X(-0.92));
          p.lineTo(X(0.32), X(-0.42));
        });
        path((p) => {
          p.moveTo(X(-0.82), X(-0.34));
          p.lineTo(X(0.84), X(-0.42));
          p.lineTo(X(0.84), X(-0.36));
          p.lineTo(X(-0.82), X(-0.28));
        });
        break;
      case 'sailor':
        path((p) => {
          p.moveTo(X(-0.44), X(-0.36));
          p.quadraticCurveTo(X(0.0), X(-0.72), X(0.44), X(-0.4));
        });
        break;
      case 'flatcap':
        path((p) => {
          p.moveTo(X(-0.48), X(-0.3));
          p.quadraticCurveTo(X(-0.46), X(-0.66), X(0.1), X(-0.68));
          p.quadraticCurveTo(X(0.56), X(-0.6), X(0.74), X(-0.36));
          p.quadraticCurveTo(X(0.5), X(-0.32), X(0.36), X(-0.34));
          p.lineTo(X(-0.48), X(-0.3));
        });
        break;
      case 'flying':
        path((p) => {
          p.moveTo(X(-0.52), X(0.22));
          p.bezierCurveTo(X(-0.66), X(-0.84), X(0.5), X(-0.84), X(0.46), X(-0.3));
          p.lineTo(X(0.12), X(-0.34));
          p.quadraticCurveTo(X(-0.16), X(-0.1), X(-0.2), X(0.18));
        });
        ctx.save();
        ctx.fillStyle = hi;
        ctx.globalAlpha *= 0.35;
        NF.ellipse(ctx, X(0.24), X(-0.5), X(0.12), X(0.06));
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = body;
        break;
      case 'lady':
        path((p) => {
          p.moveTo(X(-0.52), X(-0.34));
          p.quadraticCurveTo(X(-0.36), X(-0.66), X(0.1), X(-0.72));
          p.quadraticCurveTo(X(0.52), X(-0.62), X(0.66), X(-0.4));
          p.quadraticCurveTo(X(0.1), X(-0.44), X(-0.52), X(-0.34));
        });
        break;
      default:
        break;
    }
    if (hat === 'peaked' && ctx.__acc && ctx.__acc.includes('goggles')) {
      ctx.save();
      ctx.fillStyle = hi;
      ctx.globalAlpha *= 0.5;
      NF.ellipse(ctx, X(0.12), X(-0.62), X(0.1), X(0.06));
      ctx.fill();
      NF.ellipse(ctx, X(0.34), X(-0.64), X(0.1), X(0.06));
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = body;
    }
  }

  NF.drawHatProfile = function (ctx, spec, u, body, det, hi) {
    ctx.__acc = spec.acc || [];
    drawHat(ctx, spec.hat, u, body, det, hi);
    ctx.__acc = null;
  };

  // ---------------------------------------------------------------- full figure
  /* opts: { x, y (ground), s (scale: design px per cm), face (1|-1), pose, t, speaking, seed,
             body (fill colour), detail, hi (highlight), tiny (skip details), hold, props } */
  NF.drawFigure = function (ctx, who, opts) {
    const spec = typeof who === 'string' ? NF.charSpec(who) : who;
    if (!spec || spec.invisible) return;
    const o = Object.assign({ x: 0, y: 0, s: 1, face: 1, pose: 'stand', t: 0, speaking: false, seed: 1 }, opts || {});
    const B = Object.assign({}, BUILDS[spec.build] || BUILDS.avg);
    const pose = Object.assign({}, POSES[o.pose] || POSES.stand);
    const body = o.body || spec.tone || '#0b0c0f';
    const det = o.detail || '#181b21';
    const hi = o.hi || 'rgba(170,190,215,0.9)';
    const t = o.t;
    const H0 = spec.h || 176;
    const hk = H0 / 176; // height factor
    const sp = o.speaking ? 1 : 0;
    const ph = t * 1.0 + o.seed * 1.7;

    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(o.s * o.face, o.s);
    ctx.__acc = spec.acc || [];
    ctx.fillStyle = body;
    ctx.strokeStyle = body;

    // --- animation offsets
    let fa = pose.f.slice(), ba = pose.b.slice();
    let lean = pose.lean || 0;
    let headTilt = pose.head || 0;
    const breathe = Math.sin(ph * 1.6) * 0.6;
    if (pose.anim === 'gesture' || (sp && pose.anim === 'gesture_small')) {
      const g = NF.n1(t * 1.3, o.seed) - 0.5;
      fa[0] += g * 0.55 * (sp ? 1 : 0.3);
      fa[1] += (NF.n1(t * 1.7, o.seed + 3) - 0.5) * 0.6 * (sp ? 1 : 0.3);
    }
    if (pose.anim === 'fist') {
      const k = Math.max(0, Math.sin(t * 3.2 + o.seed));
      fa[0] += k * 0.25 * (sp ? 1 : 0.2);
      fa[1] -= k * 0.35 * (sp ? 1 : 0.2);
    }
    if (pose.anim === 'write') {
      fa[1] += Math.sin(t * 7) * 0.05;
      fa[0] += Math.sin(t * 3.1) * 0.03;
    }
    if (pose.anim === 'cheer') {
      fa[0] += Math.sin(t * 5 + o.seed) * 0.25;
      ba[0] += Math.sin(t * 5.4 + o.seed + 1) * 0.25;
    }
    if (sp) {
      headTilt += Math.sin(t * 5.3) * 0.035 + (NF.n1(t * 2.2, o.seed) - 0.5) * 0.08;
    } else {
      headTilt += (NF.n1(t * 0.35, o.seed + 11) - 0.5) * 0.05;
    }
    let walkPh = 0;
    const walking = pose.legs === 'walk';
    if (walking) {
      const spd = pose.anim === 'run' ? 9 : pose.anim === 'march' ? 6.5 : 5.2;
      walkPh = t * spd + o.seed;
      const sw = Math.sin(walkPh);
      if (pose.anim !== 'march' && !pose.hold) {
        fa[0] += sw * 0.35;
        ba[0] -= sw * 0.35;
      }
    }

    // --- skeleton (y up is negative)
    const seated = pose.legs === 'sit';
    const kneel = pose.legs === 'kneel';
    const hipY = seated ? -47 : kneel ? -52 * hk : -93 * hk;
    const bob = walking ? Math.abs(Math.cos(walkPh)) * -2.2 : 0;
    const pelvis = [0, hipY + bob];
    const torsoLen = 55 * hk;
    const shY = pelvis[1] - torsoLen * Math.cos(lean) + breathe * 0.3;
    const shX = pelvis[0] + torsoLen * Math.sin(lean);
    const neck = [shX + 2, shY - 3];
    const u = B.head * (0.96 + 0.04 * hk);

    // --- legs
    const legW = B.leg;
    const boots = spec.legs === 'boots';
    const drawLeg = (hx, hy, kx, ky, ax, ay, front) => {
      ctx.fillStyle = body;
      // thigh (breeches flare for boots)
      if (boots && !seated) {
        limb(ctx, hx, hy, kx, ky, legW * 1.05, legW * 0.8);
        ctx.fill(NF.smoothPath([hx - legW * 0.9, hy + 4, hx - legW * 1.7, (hy + ky) / 2, kx - legW * 0.8, ky - 4, kx + legW * 0.6, ky - 4, hx + legW * 1.2, (hy + ky) / 2, hx + legW, hy + 2]));
      } else {
        limb(ctx, hx, hy, kx, ky, legW, legW * 0.85);
      }
      limb(ctx, kx, ky, ax, ay, legW * (boots ? 0.78 : 0.82), legW * 0.62);
      // foot
      const fl = 25;
      ctx.beginPath();
      ctx.moveTo(ax - 5, ay - 6);
      ctx.quadraticCurveTo(ax + 4, ay - 9, ax + fl * 0.7, ay - 5);
      ctx.quadraticCurveTo(ax + fl, ay - 3, ax + fl * 0.95, ay + 0.5);
      ctx.lineTo(ax - 6, ay + 0.5);
      ctx.closePath();
      ctx.fill();
      if (boots && front && !o.tiny) {
        ctx.fillStyle = hi;
        ctx.globalAlpha *= 0.18;
        limb(ctx, kx + 2, ky + 8, ax + 2, ay - 12, 1.2, 1);
        ctx.globalAlpha /= 0.18;
        ctx.fillStyle = body;
      }
    };
    const skirt = spec.legs === 'skirt';
    if (seated) {
      const kx = 44, ky = hipY - 2;
      drawLeg(-2, hipY, kx, ky, kx + 3, -2, false);
      drawLeg(4, hipY + 1, kx + 6, ky + 1, kx + 9, 0, true);
    } else if (kneel) {
      drawLeg(-2, hipY, -8, -4, -44, -4, false);
      drawLeg(4, hipY, 34, hipY + 2, 36, 0, true);
    } else if (walking) {
      const s1 = Math.sin(walkPh), s2 = Math.sin(walkPh + Math.PI);
      const leg = (s, side) => {
        const hx = side * 3, hy = pelvis[1];
        const thigh = 46 * hk, shin = 44 * hk;
        const a1 = s * (pose.anim === 'run' ? 0.7 : 0.42);
        const kb = Math.max(0, -Math.cos(walkPh + (side > 0 ? 0 : Math.PI))) * (pose.anim === 'run' ? 1.2 : 0.55);
        const kx = hx + Math.sin(a1) * thigh, ky = hy + Math.cos(a1) * thigh;
        const a2 = a1 - kb;
        const ax = kx + Math.sin(a2) * shin, ay = Math.min(0, ky + Math.cos(a2) * shin);
        drawLeg(hx, hy, kx, ky, ax, ay, side > 0);
      };
      leg(s2, -1);
      leg(s1, 1);
    } else {
      const wide = pose.legs === 'wide' ? 9 : 4;
      drawLeg(-wide, hipY, -wide - 1, -48 * hk, -wide - 2, 0, false);
      drawLeg(wide, hipY, wide + 1, -48 * hk, wide + 2, 0, true);
    }

    // --- torso & clothing
    const sh = B.sh, ch = B.chest, wa = B.waist, hp = B.hip, bel = B.belly;
    ctx.fillStyle = body;
    const tx = (y) => lerp(pelvis[0], shX, (pelvis[1] - y) / (pelvis[1] - shY || 1));
    const tp = [];
    const yS = shY, yC = lerp(shY, pelvis[1], 0.3), yW = lerp(shY, pelvis[1], 0.72), yH = pelvis[1] + 4;
    tp.push(tx(yS) - sh * 0.55, yS - 3, tx(yS) - sh, yS + 3, tx(yC) - ch, yC, tx(yW) - wa, yW, tx(yH) - hp, yH);
    tp.push(tx(yH) + hp + bel * 3, yH, tx(yW) + wa + bel * 10, yW - 2, tx(yC) + ch + bel * 5, yC, tx(yS) + sh, yS + 3, tx(yS) + sh * 0.55, yS - 3);
    ctx.fill(NF.smoothPath(tp, true));

    const outfit = spec.outfit;
    const hemY = { greatcoat: -30, overcoat: -42, cape: -60, morning: -52, dress: -34, fieldcoat: -50, tunic: -80, tunic_high: -80, suit: -84, ike: -92, naval: -84, naval_white: -84, raf: -84, battledress: -92, fieldjacket: -86, sailor: -90, flightjacket: -88, overalls: -90, sweater: -86, gymnastyorka: -82, shorts: -88 }[outfit] || -84;
    const acc = spec.acc || [];
    const coatHem = seated ? Math.min(hemY, -40) : hemY * hk;
    if (coatHem > pelvis[1] - 2 || outfit === 'cape') {
      // skirt of coat/tunic
      const flare = outfit === 'greatcoat' || outfit === 'overcoat' || outfit === 'dress' || acc.includes('overcoat') ? 14 : outfit === 'cape' ? 20 : 5;
      const hy = acc.includes('overcoat') && !seated ? -42 : coatHem;
      if (!seated) {
        ctx.fill(NF.smoothPath([tx(yW) - wa - 1, yW, tx(yH) - hp - 2, yH, -hp - flare, hy, hp + flare + bel * 4, hy + 1, tx(yH) + hp + 2 + bel * 3, yH, tx(yW) + wa + bel * 10, yW - 2], true));
      }
    }
    if (outfit === 'cape') {
      // FDR's naval cape draped over the shoulders
      ctx.fill(NF.smoothPath([tx(yS) - sh * 0.6, yS - 6, tx(yS) - sh - 8, yS + 6, tx(yW) - sh - 14, yW + 8, tx(yH) - sh - 10, pelvis[1] + (seated ? 8 : 20), tx(yH) + sh + 14, pelvis[1] + (seated ? 8 : 18), tx(yW) + sh + 16, yW + 4, tx(yS) + sh + 8, yS + 6, tx(yS) + sh * 0.6, yS - 6], true));
    }

    // --- arms
    const arm = (a, side, front) => {
      const sx = tx(yS) + side * sh * 0.72, sy = yS + 5;
      const ua = 31 * hk, fa2 = 27 * hk;
      const s0 = a[0], e0 = a[1];
      const ex = sx + Math.sin(s0) * ua, ey = sy + Math.cos(s0) * ua;
      const s1 = s0 + e0;
      const wx = ex + Math.sin(s1) * fa2, wy = ey + Math.cos(s1) * fa2;
      if (outfit === 'cape' && !front) return [wx, wy];
      ctx.fillStyle = body;
      const aw = B.arm * (outfit === 'greatcoat' || outfit === 'overcoat' ? 1.18 : 1);
      limb(ctx, sx, sy, ex, ey, aw * 1.1, aw * 0.95);
      limb(ctx, ex, ey, wx, wy, aw * 0.95, aw * 0.72);
      // hand
      const hx = wx + Math.sin(s1) * 5, hy = wy + Math.cos(s1) * 5;
      NF.ellipse(ctx, hx, hy, 4.2, 5.4, -s1);
      ctx.fill();
      return [hx, hy, s1];
    };
    const backHand = arm(ba, -1, false);
    // head
    const nx = neck[0], ny = neck[1];
    ctx.save();
    ctx.translate(nx + 2, ny - u * 0.98);
    ctx.rotate(headTilt + lean * 0.4);
    drawHead(ctx, spec, u, { body, detail: det, hi, tiny: o.tiny, face: true });
    // mouth-held accessories
    if (acc.includes('cigar')) {
      ctx.fillStyle = body;
      ctx.save();
      ctx.translate(0.44 * u, 0.25 * u);
      ctx.rotate(0.12);
      ctx.fillRect(0, -0.035 * u, 0.32 * u, 0.07 * u);
      const glow = 0.6 + 0.4 * NF.flicker(t, o.seed + 5, 2.5);
      NF.glow(ctx, 0.33 * u, 0, 0.18 * u, '#ff7a30', glow);
      ctx.fillStyle = `rgba(255,140,60,${0.9 * glow})`;
      ctx.fillRect(0.3 * u, -0.03 * u, 0.035 * u, 0.06 * u);
      ctx.restore();
    }
    if (acc.includes('holder')) {
      ctx.save();
      ctx.strokeStyle = body;
      ctx.lineWidth = 0.035 * u;
      ctx.beginPath();
      ctx.moveTo(0.44 * u, 0.25 * u);
      ctx.lineTo(0.95 * u, -0.05 * u);
      ctx.stroke();
      const glow = 0.6 + 0.4 * NF.flicker(t, o.seed + 7, 2.5);
      NF.glow(ctx, 0.96 * u, -0.06 * u, 0.12 * u, '#ff7a30', glow);
      ctx.restore();
    }
    if (acc.includes('corncob') || acc.includes('pipe')) {
      ctx.save();
      ctx.fillStyle = body;
      ctx.strokeStyle = body;
      ctx.lineWidth = 0.035 * u;
      ctx.beginPath();
      ctx.moveTo(0.42 * u, 0.26 * u);
      ctx.lineTo(0.72 * u, 0.36 * u);
      ctx.stroke();
      ctx.fillRect(0.68 * u, 0.2 * u, 0.1 * u, 0.18 * u);
      ctx.restore();
    }
    if (acc.includes('cigarette')) {
      ctx.save();
      ctx.strokeStyle = 'rgba(210,210,200,0.8)';
      ctx.lineWidth = 0.025 * u;
      ctx.beginPath();
      ctx.moveTo(0.43 * u, 0.26 * u);
      ctx.lineTo(0.62 * u, 0.3 * u);
      ctx.stroke();
      NF.glow(ctx, 0.63 * u, 0.3 * u, 0.08 * u, '#ff7a30', 0.8);
      ctx.restore();
    }
    ctx.restore();

    // collar, lapels, buttons, medals (details on torso)
    if (!o.tiny) {
      ctx.fillStyle = det;
      const cx0 = tx(yS);
      if (outfit === 'suit' || outfit === 'morning' || outfit === 'overcoat') {
        // lapel V and shirt glint
        ctx.beginPath();
        ctx.moveTo(cx0 + sh * 0.2, yS - 2);
        ctx.lineTo(cx0 + sh * 0.55, yS + 26);
        ctx.lineTo(cx0 + sh * 0.75, yS - 1);
        ctx.closePath();
        ctx.fillStyle = 'rgba(200,205,215,0.10)';
        ctx.fill();
        if (acc.includes('bowtie')) {
          ctx.fillStyle = det;
          ctx.fillRect(cx0 + sh * 0.35, yS + 1, 7, 4);
        }
      }
      if (outfit === 'tunic' || outfit === 'tunic_high' || outfit === 'ike' || outfit === 'naval' || outfit === 'raf' || outfit === 'gymnastyorka') {
        ctx.fillStyle = hi;
        ctx.globalAlpha *= 0.28;
        for (let i = 0; i < 4; i++) ctx.fillRect(tx(yS + 12 + i * 11) + sh * 0.45, yS + 12 + i * 11, 1.6, 1.6);
        ctx.globalAlpha /= 0.28;
        // belt
        if (outfit !== 'naval' && outfit !== 'raf') {
          ctx.fillStyle = det;
          ctx.fillRect(tx(yW) - wa - 1, yW - 2, (wa + 1) * 2 + bel * 10, 4);
        }
      }
      if (acc.includes('medals')) {
        ctx.fillStyle = hi;
        ctx.globalAlpha *= 0.35;
        for (let i = 0; i < 5; i++) ctx.fillRect(cx0 + sh * 0.05 + i * 2.6, yS + 14, 2, 4);
        ctx.globalAlpha /= 0.35;
      }
      if (acc.includes('armband')) {
        ctx.fillStyle = 'rgba(120,20,20,0.55)';
        const sx = tx(yS) - sh * 0.72;
        ctx.fillRect(sx - 6 + Math.sin(ba[0]) * 18, yS + 16, 11, 5);
      }
    }
    // front arm last (over torso)
    const frontHand = arm(fa, 1, true);

    // held props
    const hold = o.hold || pose.hold;
    if (hold && frontHand) {
      const [hx, hy, a] = frontHand;
      ctx.save();
      ctx.translate(hx, hy);
      if (hold === 'glass') {
        ctx.fillStyle = 'rgba(210,220,230,0.35)';
        ctx.fillRect(-3, -14, 6, 12);
        ctx.fillRect(-0.6, -2, 1.2, 6);
        ctx.fillRect(-3, 4, 6, 1.2);
        NF.glow(ctx, 0, -10, 6, '#ffe0a0', 0.4);
      } else if (hold === 'pen') {
        ctx.rotate(-a + 2.4);
        ctx.fillStyle = body;
        ctx.fillRect(-0.9, -2, 1.8, 13);
      } else if (hold === 'paper') {
        ctx.rotate(-0.1);
        ctx.fillStyle = 'rgba(225,220,205,0.85)';
        ctx.fillRect(-4, -18, 20, 26);
        ctx.fillStyle = 'rgba(40,40,40,0.5)';
        for (let i = 0; i < 6; i++) ctx.fillRect(-1, -14 + i * 3.8, 14 - (i % 3) * 2, 0.8);
      } else if (hold === 'bundle') {
        ctx.fillStyle = body;
        NF.ellipse(ctx, 6, -4, 14, 10);
        ctx.fill();
      }
      ctx.restore();
    }
    if (acc.includes('umbrella') && !seated) {
      ctx.save();
      ctx.strokeStyle = body;
      ctx.lineWidth = 2.2;
      const [hx, hy] = backHand;
      ctx.beginPath();
      ctx.moveTo(hx, hy - 4);
      ctx.lineTo(hx - 6, -1);
      ctx.stroke();
      ctx.fillStyle = body;
      ctx.fill(NF.smoothPath([hx - 1, hy + 6, hx + 3, hy + 30, hx - 5, hy + 60, hx - 6, hy + 30]));
      ctx.restore();
    }
    if ((acc.includes('cane') || acc.includes('baton')) && !seated && acc.includes('cane')) {
      const [hx, hy] = frontHand;
      ctx.save();
      ctx.strokeStyle = body;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + 10, 0);
      ctx.stroke();
      ctx.restore();
    }
    if (acc.includes('rifle')) {
      const mode = pose.rifle || 'sling';
      ctx.save();
      ctx.fillStyle = body;
      if (mode === 'aim' && frontHand) {
        const [hx, hy] = frontHand;
        ctx.translate(hx, hy);
        ctx.rotate(-0.08);
        ctx.fillRect(-58, -3, 110, 4.5);
        ctx.fillRect(-58, -3, 26, 9);
      } else if (mode === 'port' && frontHand) {
        const [hx, hy] = frontHand;
        ctx.translate(hx, hy);
        ctx.rotate(-0.7);
        ctx.fillRect(-50, -2.5, 110, 4.5);
      } else {
        const sx = tx(yS) - sh * 0.4;
        ctx.translate(sx, yS + 4);
        ctx.rotate(mode === 'shoulder' ? -0.35 : 0.25);
        ctx.fillRect(-2, -34, 4.2, 106);
      }
      ctx.restore();
    }
    if (acc.includes('pack') && !o.tiny) {
      ctx.fillStyle = body;
      const bx = tx(yC) - ch - 6;
      ctx.fillRect(bx, yS + 8, 12, 30);
    }
    ctx.__acc = null;
    ctx.restore();
  };

  // ---------------------------------------------------------------- crowds
  /* Crowd of simplified figures on a band. opts: {x0,x1,y,rows,count,s,seed,t,mood,hats,flags,color} */
  NF.drawCrowd = function (ctx, o) {
    const { x0 = -200, x1 = NF.W + 200, y = NF.H, rows = 4, count = 60, s = 1, seed = 1, t = 0, mood = 'still', color = '#07080a', rowGap = 26, hatSet = ['fedora', 'none', 'lady', 'flatcap', 'none', 'homburg'] } = o;
    const R = NF.rng(seed);
    for (let r = rows - 1; r >= 0; r--) {
      const ys = y - r * rowGap * s;
      const sc = s * (1 - r * 0.06);
      const n = Math.round(count * (1 - r * 0.08));
      for (let i = 0; i < n; i++) {
        const x = NF.lerp(x0, x1, (i + R()) / n);
        const hgt = (150 + R() * 30) * sc;
        const wid = (15 + R() * 6) * sc;
        const bobA = mood === 'celebration' ? 5 : mood === 'riot' ? 4 : 1;
        const bob = Math.sin(t * (2 + R() * 2) + i) * bobA * sc;
        ctx.fillStyle = color;
        // shoulders + torso
        ctx.beginPath();
        ctx.moveTo(x - wid * 1.6, ys);
        ctx.quadraticCurveTo(x - wid * 1.55, ys - hgt * 0.72 + bob, x - wid * 0.9, ys - hgt * 0.8 + bob);
        ctx.lineTo(x + wid * 0.9, ys - hgt * 0.8 + bob);
        ctx.quadraticCurveTo(x + wid * 1.55, ys - hgt * 0.72 + bob, x + wid * 1.6, ys);
        ctx.closePath();
        ctx.fill();
        // head
        const hr = 9.5 * sc;
        const hy = ys - hgt * 0.8 - hr * 1.1 + bob;
        ctx.beginPath();
        ctx.ellipse(x, hy, hr * 0.85, hr, 0, 0, NF.TAU);
        ctx.fill();
        const hat = hatSet[Math.floor(R() * hatSet.length)];
        if (hat === 'fedora' || hat === 'homburg') {
          ctx.fillRect(x - hr * 1.6, hy - hr * 0.55, hr * 3.2, hr * 0.28);
          ctx.fillRect(x - hr * 0.85, hy - hr * 1.45, hr * 1.7, hr);
        } else if (hat === 'flatcap') {
          ctx.beginPath();
          ctx.ellipse(x + hr * 0.3, hy - hr * 0.6, hr * 1.2, hr * 0.45, 0, 0, NF.TAU);
          ctx.fill();
        } else if (hat === 'lady') {
          ctx.beginPath();
          ctx.ellipse(x, hy - hr * 0.7, hr * 1.3, hr * 0.4, -0.2, 0, NF.TAU);
          ctx.fill();
        } else if (hat === 'helmet') {
          ctx.beginPath();
          ctx.ellipse(x, hy - hr * 0.3, hr * 1.25, hr * 0.9, 0, Math.PI, NF.TAU);
          ctx.fill();
        } else if (hat === 'cap') {
          ctx.fillRect(x - hr, hy - hr * 1.2, hr * 2, hr * 0.7);
          ctx.fillRect(x, hy - hr * 0.6, hr * 1.2, hr * 0.2);
        }
        // raised arms / hats / flags
        if (mood === 'celebration' && R() < 0.35) {
          const ax = x + (R() - 0.5) * wid * 2;
          const wave = Math.sin(t * 6 + i * 2) * 8 * sc;
          ctx.strokeStyle = color;
          ctx.lineWidth = 5 * sc;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ax, ys - hgt * 0.72 + bob);
          ctx.lineTo(ax + wave, ys - hgt * 1.12 + bob);
          ctx.stroke();
          if (R() < 0.4) {
            ctx.fillRect(ax + wave - 9 * sc, ys - hgt * 1.2 + bob, 18 * sc, 6 * sc);
          }
        }
        if (o.flags && R() < o.flags) {
          const fx0 = x + wid * 0.5;
          ctx.fillRect(fx0, ys - hgt * 1.5, 2 * sc, hgt * 0.8);
          const fl = 34 * sc, fh = 22 * sc;
          const wv = Math.sin(t * 4 + i) * 4 * sc;
          ctx.beginPath();
          ctx.moveTo(fx0 + 2 * sc, ys - hgt * 1.5);
          ctx.quadraticCurveTo(fx0 + fl * 0.5, ys - hgt * 1.5 + wv, fx0 + fl, ys - hgt * 1.5 + wv * 0.4);
          ctx.lineTo(fx0 + fl, ys - hgt * 1.5 + fh + wv * 0.4);
          ctx.quadraticCurveTo(fx0 + fl * 0.5, ys - hgt * 1.5 + fh + wv, fx0 + 2 * sc, ys - hgt * 1.5 + fh);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  };
})();
