/**
 * Every word of the listening room (`listen.html`), in Turkish and in English: which tapes stand on
 * which shelf, what each should make you think of, and what to listen for. How they are made to sound
 * is in `src/listen/`; the ids tie the two together, and they also stand in the notes people copy.
 */

export type Lang = 'tr' | 'en';
export type Both = Readonly<Record<Lang, string>>;

export interface Choice {
  id: string;
  name: Both;
}

/** Something the game turns up and down as well. */
export interface Dial {
  name: Both;
  from: number;
  to: number;
  at: number;
  step: number;
  /** What its two ends are called. */
  ends: readonly [Both, Both];
}

export interface Tape {
  id: string;
  name: Both;
  /** What it should make you think of. */
  sense: Both;
  /** The one thing to pay attention to. */
  mind: Both;
  /** Whoever built it doesn't trust it, and says so. */
  doubt?: Both;
  /** Versions of it, each with an opinion of its own. The one in the middle, or the only one, comes first. */
  choices?: readonly Choice[];
  first?: string;
  /** Two that run side by side: what this tape is about, and what it is held against. */
  sides?: readonly [Both, Both];
  dial?: Dial;
  /** Where one can stand to hear it. The first is where one stands to begin with. */
  ears?: readonly EarId[];
}

export interface Shelf {
  id: string;
  name: Both;
  tapes: readonly Tape[];
}

export type EarId = 'front' | 'seat' | 'behind' | 'rod' | 'shop' | 'street';

const both = (tr: string, en: string): Both => ({ tr, en });
type Pair = readonly [tr: string, en: string];

function tape<const Id extends string>(id: Id, name: Pair, sense: Pair, mind: Pair, more: Omit<Tape, 'id' | 'name' | 'sense' | 'mind'> = {}): Tape & { id: Id } {
  return { id, name: both(...name), sense: both(...sense), mind: both(...mind), ...more };
}

export const EARS: Readonly<Record<EarId, Both>> = {
  front: both('kaputun başından', 'at the bonnet'),
  seat: both('koltuktan', 'from the seat'),
  behind: both('arkadan', 'from behind'),
  rod: both('demir çubukla', 'through the rod'),
  shop: both('dükkândan', 'from the shop'),
  street: both('sokaktan', 'from the street'),
};

// ---- What many tapes have in common

const STANDING = ['front', 'seat', 'behind', 'rod'] as const;
const REVS: Dial = { name: both('gaz', 'gas'), from: 800, to: 4200, at: 800, step: 50, ends: [both('rölanti', 'idle'), both('bağırt', 'floor it')] };
const HOW_BAD: readonly Choice[] = [
  { id: 'hardly', name: both('belli belirsiz', 'hardly there') },
  { id: 'clear', name: both('belli', 'clear') },
  { id: 'bad', name: both('azıtmış', 'bad') },
];
const ILL: readonly [Both, Both] = [both('arızalı', 'ill'), both('sağlam', 'healthy')];
/** A trouble one hears beside a car that stands and runs. */
const TROUBLE = { choices: HOW_BAD, first: 'clear', sides: ILL, dial: REVS, ears: STANDING };
/** One that needs a key turned, and no foot. */
const STARTING = { choices: HOW_BAD, first: 'clear', sides: ILL, ears: STANDING };
/** One that needs a road. */
const DRIVEN = { choices: HOW_BAD, first: 'clear', sides: ILL, ears: ['seat'] } as const;
const BESIDE = { sides: ILL, dial: REVS, ears: STANDING };
const much = (name: Pair, low: Pair, high: Pair, at = 0.5): Dial => ({ name: both(...name), from: 0, to: 1, at, step: 0.01, ends: [both(...low), both(...high)] });
const HURRY = much(['el', 'hand'], ['ağır', 'slow'], ['hızlı', 'quick']);
const FLOW = much(['akış', 'flow'], ['ip gibi', 'a thread'], ['bol', 'plenty']);
const FORCE = much(['kuvvet', 'force'], ['usulca', 'gently'], ['küt', 'slammed']);

const MOUTHS: readonly Choice[] = [
  { id: 'zeki', name: both('Zeki yapıyor', 'Zeki does it') },
  { id: 'fikret', name: both('Fikret yapıyor', 'Fikret does it') },
  { id: 'gulizar', name: both('Gülizar yapıyor', 'Gülizar does it') },
];
const IMPRESSION = { choices: MOUTHS, first: 'fikret', sides: [both('ağızla', 'by mouth'), both('arabanın kendisi', 'the car itself')] } as const;

export const SHELVES = [
  {
    id: 'engine', name: both('Motor', 'The engine'),
    tapes: [
      tape('start_cold', ['Soğuk marş', 'Cold start'], ['Sabahın ilk marşı: marş motoru inler, motor yakalar, birazcık bağırır, oturur.', 'The first start of the morning: the starter moans, the engine catches, shouts a little, settles.'],
        ['Yakaladığı an tek bir an olmalı. Teyp açılır gibi değil.', 'It has to catch in one moment, not fade in like a radio.'], { ears: STANDING }),
      tape('idle', ['Rölanti', 'Idle'], ['Kaputu açık, kendi halinde çalışan yorgun bir 1300.', 'A tired 1300 with its bonnet open, minding its own business.'],
        ['Soğukken biraz yüksek döner, ısındıkça iner ve yumuşar.', 'Cold it runs a little fast. As it warms it drops and gets softer.'],
        { ears: STANDING, dial: { name: both('motor', 'engine'), from: 14, to: 85, at: 14, step: 1, ends: [both('soğuk', 'cold'), both('sıcak', 'warm')] } }),
      tape('idle_warm', ['Sıcak rölanti', 'Warm idle'], ['Yoldan yeni gelmiş, ısınmış, rahatlamış.', 'Just in from the road, warm and at ease.'],
        ['Dört silindir eşit atmalı. Topallıyorsa yanlıştır.', 'All four cylinders fire alike. If it limps, it is wrong.'], { ears: STANDING }),
      tape('revs', ['Devir', 'Revs'], ['Birinin ayağı gazda, ağır ağır basıyor.', 'Somebody with a foot on the gas, pressing slowly.'],
        ['Devir çıkarken ses kalınlaşıp dolmalı, vızıltıya dönmemeli.', 'Going up it has to get fuller, never turn into a buzz.'], { ears: STANDING, dial: REVS }),
      tape('blip', ['Gaz dokunuşu', 'A dab of gas'], ['Ustanın kaputun altından gaza bir dokunup bırakması.', 'How a mechanic reaches in, gives it one dab and lets go.'],
        ['Çabuk çıkar, daha yavaş iner.', 'Quick on the way up, slower on the way down.'], { ears: STANDING }),
      tape('switch_off', ['Kontak kapatma', 'Switching off'], ['Kontağı çevirirsin, motor birkaç kez daha döner, durur.', 'You turn the key, it goes round a few times more, and stops.'],
        ['Son bir silkinme olmalı, sonra dükkânın sessizliği.', 'One last shake, and then the quiet of the shop.'], { ears: STANDING }),
      tape('seat', ['Koltuktan', 'From the seat'], ['Kapılar kapalı, sen direksiyondasın.', 'Doors shut, and you behind the wheel.'],
        ['Tiz gider, uğultu kalır. Yine de aynı motor olduğu anlaşılmalı.', 'The bright part goes and the hum stays. It must still be the same engine.'], { ears: ['seat'], dial: REVS }),
      tape('behind', ['Egzozdan', 'From the tailpipe'], ['Arabanın arkasında durmuş, egzozu dinliyorsun.', 'You stand behind it and listen to the exhaust.'],
        ['Patlamalar burada en yuvarlak. Motorun tıkırtısı uzakta kalır.', 'The beats are roundest here, and the clatter far away.'], { ears: ['behind'], dial: REVS }),
      tape('rod', ['Demir çubukla', 'Through the rod'], ['Uzun tornavidanın ucu motorda, sapı kulağının arkasında.', 'The blade of a long screwdriver on the engine, its handle behind your ear.'],
        ['Hava yok, oda yok. Ses kafanın içinde olmalı.', 'No air and no room. It has to be inside your head.'], { ears: ['rod'], dial: REVS, first: 'rocker', choices: [
          { id: 'rocker', name: both('külbütör kapağı', 'rocker cover') }, { id: 'sump', name: both('karter', 'sump') }, { id: 'alternator', name: both('alternatör', 'alternator') },
        ] }),
      tape('driving', ['Yolda', 'On the road'], ['Mahallede bir tur: vites, gaz, viraj, hepsi oyunun kendi yolu.', 'Once round the block: gears, gas and bends, on the road of the game.'],
        ['Vites değişirken motor bir nefes almalı.', 'It has to draw breath between two gears.'], { ears: ['seat'] }),
    ],
  },
  {
    id: 'troubles', name: both('Keklik’in dertleri', 'What ails the Keklik'),
    tapes: [
      tape('ill_belt', ['Kayış gevşek', 'Slack belt'], ['Soğuk sabahta bütün sokağı uyandıran o ıslık.', 'The shriek that wakes the whole street on a cold morning.'],
        ['Farlar yanıkken bağırır, gaza basınca azar.', 'The lights are on, so it complains, and more so with some gas.'], TROUBLE),
      tape('ill_alternator', ['Alternatör rulmanı', 'Alternator bearing'], ['Kuru rulman: içinde kum var gibi homurdanır.', 'A dry bearing: it growls as if there were sand in it.'],
        ['Devirle beraber tizleşmeli, ama motorun atışına uymamalı.', 'It climbs with the revs but never quite keeps time with the engine.'], TROUBLE),
      tape('ill_pump', ['Devirdaim rulmanı', 'Water pump bearing'], ['Aynı homurtu, daha kalın, motorun tam burnunda.', 'The same growl, only deeper, right at the nose of the engine.'],
        ['Alternatörünkinden kalın olmalı. İkisini arka arkaya dinle.', 'It should be deeper than the alternator’s. Try them one after the other.'], TROUBLE),
      tape('ill_tappet', ['Sübap ayarı açık', 'Loose tappet'], ['Külbütör kapağının altında dikiş makinesi.', 'A sewing machine under the rocker cover.'],
        ['Tık, motorun iki turunda bir gelir. Gaza basınca birazcık topallamalı.', 'One tick for every two turns. It must limp a little when you rev it.'], TROUBLE),
      tape('ill_manifold', ['Manifold contası yanık', 'Burnt manifold gasket'], ['Soğukken pıt pıt pıt: sübaba benzer ama nefeslidir.', 'Puff, puff, puff when cold: like a tappet, but with breath in it.'],
        ['Sübabın tıkı kuru, bununki havalı olmalı.', 'A tappet is dry. This one has air in it.'], TROUBLE),
      tape('ill_plug', ['Buji kurumlu', 'Fouled plug'], ['Tek silindir atlıyor, tekliyor.', 'One cylinder has gone missing: bup, bup, bup, nothing.'],
        ['Boşluk hep aynı yere düşmeli. Azıtınca iki silindir birden gider.', 'The gap comes at the same place every time. At its worst two cylinders are gone.'], TROUBLE),
      tape('ill_lead', ['Buji kablosu çatlak', 'Cracked plug lead'], ['Islak havada kıvılcım kaçıyor: çıt, çıt, çıt.', 'Sparks jumping where they shouldn’t in the wet: snap, snap, snap.'],
        ['Çıt sesi kuru ve keskin olmalı, motor da teklemeli.', 'The snap has to be dry and sharp, and the engine misses along with it.'], TROUBLE),
      tape('ill_points', ['Platin yanmış', 'Worn points'], ['Uzun uzun marş basar, zor alır, gazı bırakınca egzoz pat eder.', 'Cranks forever, catches grudgingly, and pops when you lift off.'],
        ['Marş uzadıkça sabrın tükenmeli.', 'While it cranks you should be running out of patience.'], STARTING),
      tape('ill_clamp', ['Kutup başı oksitli', 'Green battery clamps'], ['Kontağı çevirdin, motor dönmüyor: tak tak tak tak.', 'You turn the key and it won’t turn: clack-clack-clack.'],
        ['Hafifken marş yorgun döner, ağırken yalnız otomatik takırdar.', 'At first the starter is only tired. Later there is nothing but its clacking.'], STARTING),
      tape('ill_hose', ['Hortum yarık', 'Split hose'], ['Motor sıcak, bir yerden tıss diye buhar kaçıyor.', 'The engine is hot, and somewhere steam is getting out: tsss.'],
        ['Devirle değişmemeli. Basınç neyse o.', 'It doesn’t care about the revs, only about the pressure.'], TROUBLE),
      tape('ill_vacuum', ['Vakum kaçağı', 'Vacuum leak'], ['İnce bir ıslıkla hava emiyor, rölanti kararsız.', 'It sucks air with a thin hiss, and the idle can’t make up its mind.'],
        ['Rölantide duyulur, gaza basınca kaybolur gibi olmalı.', 'You hear it at idle. With some gas it should all but go away.'], TROUBLE),
      tape('ill_cap', ['Radyatör kapağı kaçırıyor', 'Weak radiator cap'], ['Yokuştan yeni çıkmış, su kaynıyor, kapaktan buhar fokurduyor.', 'Just up the hill, and it is boiling: steam bubbles out past the cap.'],
        ['Hortum gibi ince değil, kaba ve ıslak. Oyunda bunun azı çoğu yok, tek hali var.', 'Coarse and wet, not thin like the hose. The game knows only one strength of it.'], { sides: ILL, dial: REVS, ears: STANDING }),
      tape('ill_hanger', ['Egzoz lastiği kopuk', 'Broken exhaust hanger'], ['Mazgaldan geçince egzoz tabana vuruyor.', 'Over the grating, and the exhaust knocks on the floor.'],
        ['Tok ve boş bir borunun sesi olmalı, arkadan gelmeli.', 'It has to be a hollow pipe, and it has to come from behind you.'], DRIVEN),
      tape('ill_roller', ['Bagajda bir şey yuvarlanıyor', 'Something rolls in the boot'], ['Her virajda bagajda bir şey öbür tarafa gidiyor.', 'In every bend something in the boot goes over to the other side.'],
        ['Önce yuvarlanır, sonra vurur. Belirsizi misket, bellisi şişe, azıtmışı boya tenekesi.', 'It rolls first, and then it hits. A marble, a bottle, and at worst a tin of paint.'], DRIVEN),
      tape('ill_tin', ['Sac gevşek', 'Loose tin'], ['Isı sacının vidası gevşemiş, zangırdıyor.', 'The heat shield has worked its screws loose, and buzzes.'],
        ['Yalnız dar bir devirde zangırdamalı, altında üstünde susmalı.', 'Only in one narrow band of revs. Below and above it is quiet.'], TROUBLE),
      tape('ill_tool', ['Kaputta unutulmuş anahtar', 'A tool left under the bonnet'], ['Son usta anahtarını içeride unutmuş; virajda kayıp vuruyor.', 'The last mechanic is missing a spanner. It slides in the bends, and hits.'],
        ['Çelik saca vurur: ince ve sert. Bagajdakiyle karışmamalı.', 'Steel on tin: thin and hard. You shouldn’t take it for something in the boot.'], DRIVEN),
    ],
  },
  {
    id: 'noises', name: both('On iki ses', 'The twelve noises'),
    tapes: [
      tape('noise_tick', ['Tık', 'Tick'], ['İnce demire minik bir çekiç.', 'A tiny hammer on thin iron.'], ['Kuru ve kısa. Çınlıyorsa yanlış.', 'Dry and short. If it rings, it is wrong.'], BESIDE),
      tape('noise_knock', ['Tok', 'Knock'], ['Yatak vuruntusu: derinden, ağır.', 'A big end bearing: heavy, from deep down.'], ['Tıktan çok daha kalın olmalı. Şimdilik hiçbir araba bunu kendi yapmıyor.', 'Much deeper than the tick. No car in the game does this one by itself yet.'], BESIDE),
      tape('noise_squeal', ['Cıyk', 'Squeal'], ['Kayan lastik kayış.', 'Rubber slipping on steel.'], ['Kulağını biraz acıtmalı.', 'It should hurt your ears a little.'], BESIDE),
      tape('noise_growl', ['Hırr', 'Growl'], ['Kuru rulman.', 'A bearing without grease.'], ['Pürüzlü olmalı, düz uğultu olmamalı.', 'It has to be rough, not a plain hum.'], BESIDE),
      tape('noise_hiss', ['Tıss', 'Hiss'], ['İnce bir delikten geçen hava.', 'Air through a small hole.'], ['Kesintisiz ve havalı. Boş teyp hışırtısı gibi olmamalı.', 'Without a break, and airy. Not like an empty tape.'], BESIDE),
      tape('noise_hum', ['Vuuu', 'Hum'], ['Teker rulmanı, hızla beraber büyüyor.', 'A wheel bearing that grows with the speed.'], ['Arabanın hızına uyar, motorun devrine değil.', 'It follows the speed of the car, not the engine.'], { sides: ILL, ears: ['seat'] }),
      tape('noise_whine', ['Vınn', 'Whine'], ['Fazla gerilmiş kayış.', 'A belt that is too tight.'], ['Tek, temiz bir ton; ıslıktan daha uysal.', 'One clean note, better behaved than the squeal.'], BESIDE),
      tape('noise_clunk', ['Tak', 'Clunk'], ['Bir şey yerinden oynayıp vurdu.', 'Something moved, and hit something.'], ['Bir kere, ağır, sonra bitti.', 'Once, heavy, and over.'], { sides: ILL, ears: ['seat'] }),
      tape('noise_rattle', ['Zangır', 'Rattle'], ['Gevşek teneke.', 'A loose piece of tin.'], ['Sık sık çarpan ince sac; gazla girip çıkar.', 'Thin tin hitting fast. It comes and goes with the gas.'], BESIDE),
      tape('noise_scrape', ['Gırç', 'Scrape'], ['Demirin saca sürtmesi.', 'Iron dragged over tin.'], ['Hırrdan daha kuru, daha tiz olmalı.', 'Drier and brighter than the growl.'], { sides: ILL, ears: ['seat'] }),
      tape('noise_pop', ['Pat', 'Pop'], ['Gazı bıraktın, egzozda benzin patladı.', 'You lift off, and petrol goes bang in the exhaust.'], ['Arkadan gelir ve hiç aynı gelmez.', 'From behind, and never twice the same.'], { sides: ILL, ears: ['behind', 'front', 'seat'] }),
      tape('noise_miss', ['Tek-tek', 'Miss'], ['Dört silindirden biri yok.', 'One of the four is gone.'], ['Boşluğu saymadan duymalısın.', 'You should hear the gap without counting.'], BESIDE),
    ],
  },
  {
    id: 'hands', name: both('El işi', 'Hands'),
    tapes: [
      tape('bolt_undo', ['Cıvata sökme', 'Undoing a bolt'], ['Anahtarı takarsın, gerilir, çat diye bırakır, döner, tepsiye düşer.', 'Spanner on, it strains, cracks loose, spins out and drops into the tray.'],
        ['Çat sesi için canın bir daha sökmek istemeli.', 'That crack should make you want to undo another one.'], { dial: { name: both('cıvata', 'bolt'), from: 0.2, to: 1.4, at: 1, step: 0.05, ends: [both('gevşek', 'easy'), both('paslı', 'rusted')] } }),
      tape('bolt_tight', ['Cıvata sıkma', 'Doing it up'], ['Boşta döner, oturur, sonra anahtarla sıkılır.', 'It spins in, seats, and then the spanner takes over.'],
        ['Tam kıvamına geldiğini gözün kapalı anlamalısın.', 'With your eyes shut you should know when it is tight enough.'], { dial: { name: both('sıkma', 'pull'), from: 0.3, to: 1.3, at: 1, step: 0.05, ends: [both('az', 'a little'), both('fazla', 'too much')] } }),
      tape('bolt_strip', ['Diş sıyırma', 'Stripping the thread'], ['Bir tur fazla sıktın, elinde kaldı.', 'One pull too many, and it gives.'],
        ['Son anda gıcırtı titremeli: bırak demeli.', 'Just before, the creak starts to shake. It is telling you to stop.']),
      tape('spanner_slip', ['Anahtar kaçırma', 'The spanner slips'], ['Anahtar somundan kurtuldu, parmaklar gitti.', 'It jumps off the nut, and there go your knuckles.'], ['Yüzünü buruşturmalısın.', 'You should wince.']),
      tape('ratchet', ['Cırcır', 'Ratchet'], ['Cırcır kolu geri giderken.', 'A ratchet on its way back.'], ['Dişler tek tek sayılabilmeli.', 'You could count its teeth.'], { dial: HURRY }),
      tape('clip', ['Klips', 'Clip'], ['Plastik klips: önce direnir, sonra çıt.', 'A plastic clip: first it won’t, then it snaps.'], ['Kırılmış gibi değil, çıkmış gibi olmalı.', 'It has come off. It hasn’t broken.']),
      tape('part_off', ['Parça çıkarma', 'A part comes off'], ['Contasına yapışmış parça üçüncü oynatışta kurtulur.', 'Stuck to its gasket, it comes free at the third wiggle.'], ['Parça büyüdükçe ses kalınlaşmalı.', 'The bigger the part, the deeper.'],
        { dial: { name: both('parça', 'part'), from: 0.05, to: 0.6, at: 0.25, step: 0.01, ends: [both('küçük', 'small'), both('büyük', 'big')] } }),
      tape('drop_spanner', ['Anahtar düştü', 'Dropped spanner'], ['Beton zemine düşen çelik anahtar.', 'A steel spanner on a concrete floor.'], ['Bir iki sekip yatmalı.', 'It bounces once or twice and lies still.']),
      tape('knock_iron', ['Eli demire vurma', 'Knuckles on iron'], ['Yol kapalı: parmağın demire tosluyor.', 'No way through: your knuckles meet the metal.'], ['Demir, sac ve plastik birbirinden ayrılmalı.', 'You can tell iron from tin from plastic.'],
        { first: 'iron', choices: [{ id: 'iron', name: both('demir', 'iron') }, { id: 'sheet', name: both('sac', 'tin') }, { id: 'plastic', name: both('plastik', 'plastic') }] }),
      tape('wipe', ['Bezle silme', 'Wiping'], ['Üstüpüyle bir aşağı bir yukarı.', 'A rag, up and down.'], ['Yağ yapışkan, boya kaygan, cam gıcırdak.', 'Grease sticks, paint slides, glass squeaks.'], { dial: HURRY, first: 'grease', choices: [
        { id: 'grease', name: both('yağ', 'grease') }, { id: 'paint', name: both('boya', 'paint') }, { id: 'glass', name: both('cam', 'glass') }, { id: 'iron', name: both('döküm', 'cast iron') },
      ] }),
      tape('cloth', ['Bez silkeleme', 'Shaking out the cloth'], ['Bezi alıp bir kere silkeliyorsun.', 'You take the rag and shake it once.'], ['Yumuşak olmalı, hışırtı değil.', 'Soft, and not a rustle.']),
      tape('tape', ['Bant çekme', 'Tape off the roll'], ['Rulodan bant çekip bastırıyorsun.', 'You pull tape off the roll and press it down.'], ['Hızla çekince tizleşmeli.', 'The faster you pull, the higher it goes.'], { dial: HURRY }),
      tape('wire', ['Tel burma', 'Twisting wire'], ['Penseyle tel buruyorsun, her turda biraz daha sıkı.', 'You twist wire with the pliers, tighter each time.'], ['Son burma ilkinden gergin olmalı.', 'The last twist is tenser than the first.']),
      tape('gasket', ['Conta kazıma', 'Scraping a gasket'], ['Eski contayı ıspatulayla kazıyorsun.', 'A scraper on an old gasket.'], ['Kâğıt değil, taşlaşmış conta.', 'Not paper: it has turned to stone.'], { dial: HURRY }),
      tape('belt_on', ['Kayış takma', 'Walking the belt on'], ['Kayışı kasnağın kenarından atlatıyorsun.', 'You walk the belt over the rim of the pulley.'], ['Gergin lastik gıcırdar.', 'Rubber under tension creaks.'], { dial: HURRY }),
      tape('hose_twist', ['Hortum çevirme', 'Twisting a hose'], ['Yapışmış hortumu yerinde çeviriyorsun.', 'A hose that has grown onto its pipe.'], ['Kuru lastiğin inadı duyulmalı.', 'You should hear how stubborn dry rubber is.']),
    ],
  },
  {
    id: 'wet', name: both('Su, yağ, hava', 'Water, oil, air'),
    tapes: [
      tape('drip', ['Damla', 'A drip'], ['Arabanın altında tek tek damlıyor.', 'One drop after the other under the car.'], ['Nereye düştüğü belli olmalı.', 'You can tell what it lands on.'], { first: 'concrete', choices: [
        { id: 'concrete', name: both('betona', 'on concrete') }, { id: 'tin', name: both('tenekeye', 'on tin') }, { id: 'water', name: both('suya', 'into water') },
      ] }),
      tape('splash', ['Su sıçraması', 'Splash'], ['Bir avuç ya da bir kova su.', 'A handful of water, or a bucket.'], ['Avuç şap der, kova şarp.', 'A handful slaps, a bucket crashes.'], { dial: much(['su', 'water'], ['avuç', 'handful'], ['kova', 'bucket']) }),
      tape('pour_water', ['Radyatöre su', 'Filling the radiator'], ['Bidondan radyatöre su dolduruyorsun.', 'Water from a can into the radiator.'], ['Doldukça sesi incelmeli.', 'As it fills, its note has to climb.'], { dial: FLOW }),
      tape('pour_oil', ['Yağ dökme', 'Pouring oil'], ['Motora yağ koyuyorsun, koyu ve sessiz.', 'Oil into the engine, thick and quiet.'], ['Su gibi şırıldıyorsa yanlış.', 'If it babbles like water, it is wrong.'], { dial: FLOW }),
      tape('gurgle', ['Yağ boşaltma', 'Draining'], ['Tapa çıktı, karter lık lık boşalıyor.', 'The plug is out, and the sump gulps itself empty.'], ['Hava içeri girerken yutkunmalı.', 'It swallows as the air gets in.'], { dial: FLOW }),
      tape('hose_lets_go', ['Hortum patladı', 'A hose lets go'], ['Basınçlı hortum pat diye açılır, su fışkırır, biter.', 'It bursts under pressure, gushes, and runs dry.'], ['Yerinden sıçramalısın.', 'You should jump.']),
      tape('boil', ['Çay suyu', 'The kettle'], ['Ocakta çaydanlık.', 'The kettle on its flame.'], ['Önce şarkı söyler, sonra susar, sonra fokurdar.', 'First it sings, then it goes quiet, then it rolls.'], { dial: much(['ateş', 'heat'], ['ılık', 'lukewarm'], ['fokur', 'rolling'], 1) }),
      tape('tap', ['Musluk', 'The tap'], ['Köşedeki lavabo.', 'The sink in the corner.'], ['Metal lavaboya çarpan su.', 'Water on a metal sink.'], { dial: FLOW }),
      tape('tea', ['Çay', 'Tea'], ['Şeref bardağı koyar, çayı döker, sen karıştırırsın.', 'Şeref puts down a glass and pours. You stir.'], ['İnce belli bardak çınlamalı, kupa değil.', 'That is a small thin glass, not a mug.']),
      tape('air_leak', ['Hava kaçağı', 'Leaking air'], ['Lastikten ya da hortumdan hava kaçıyor.', 'Air out of a tyre or a line.'], ['Basınç düştükçe pesleşir.', 'The less pressure, the lower it gets.'],
        { dial: { name: both('basınç', 'pressure'), from: 0.2, to: 6, at: 2, step: 0.1, ends: [both('az', 'low'), both('6 bar', '6 bar')] } }),
      tape('steam', ['Buhar', 'Steam'], ['Kızgın radyatörün kapağı açıldı.', 'Somebody has opened the cap of a hot radiator.'], ['Havadan daha kalın, daha tehlikeli.', 'Thicker than air, and more dangerous.'], { dial: much(['buhar', 'steam'], ['tüter', 'a wisp'], ['fışkırır', 'a geyser']) }),
      tape('air_gun', ['Hava tabancası', 'Air gun'], ['Parçayı basınçlı havayla temizliyorsun.', 'You blow a part clean.'], ['Yaklaştırınca çığlık atmalı.', 'Held close, it screams.'],
        { dial: { name: both('uzaklık', 'distance'), from: 5, to: 150, at: 80, step: 1, ends: [both('dibinde', 'close'), both('uzak', 'far')] } }),
      tape('wheel_gun', ['Bijon tabancası', 'Wheel gun'], ['Karşı lastikçi bijon söküyor: vırrr, tır tır tır.', 'The tyre man down the road takes off a wheel.'], ['Dört beş kısa atım, sokağın öbür ucundan.', 'Four or five short bursts, from the far end of the street.'],
        { doubt: both('Yapan bu atımlardan emin değil; en çok senin kulağın lazım.', 'Its builder isn’t sure of these bursts. Your ear helps most here.') }),
      tape('compressor', ['Kompresör', 'Compressor'], ['Köşede kompresör devreye giriyor.', 'The compressor in the corner cuts in.'], ['Rahatsız etmeli, ama üstünden konuşulabilmeli.', 'A nuisance, but you can still talk.']),
      tape('breath', ['Nefes', 'Breath'], ['Sıkı bir cıvatanın başında senin nefesin.', 'Your own breath over a tight bolt.'], ['İnsan olmalı, rüzgâr değil.', 'A person, not the wind.'], { dial: much(['zorluk', 'effort'], ['rahat', 'easy'], ['zor', 'hard']) }),
    ],
  },
  {
    id: 'street', name: both('Dükkân ve sokak', 'Shop and street'),
    tapes: [
      ...([
        tape('morning', ['Sabah, sekize on var', 'Morning, ten to eight'], ['Kepenkler açılıyor, serçeler, ilk süpürge.', 'Shutters go up, sparrows, the first broom.'], ['Sokak uyanıyor: aralar uzun olmalı.', 'The street is waking up. There should be long gaps.']),
        tape('noon', ['Öğle', 'Noon'], ['Herkes yemekte, çekiçler sustu.', 'Everybody eats, and the hammers have stopped.'], ['Sabahtan boş, geceden dolu.', 'Emptier than the morning, fuller than the night.']),
        tape('evening', ['Akşam, altı buçuk', 'Evening, half past six'], ['Dükkânlar kapanıyor, millet eve gidiyor.', 'The shops close, and people go home.'], ['Yorgun bir günün sonu gibi olmalı.', 'It should feel like the end of a long day.']),
        tape('night', ['Gece', 'Night'], ['Kepenk inik, arada uzaktan bir köpek.', 'The shutter is down. Now and then a dog, far away.'], ['Sokakta çıt çıkmaz, biraz bekle. Sessizlik bile bir şey söylemeli.', 'Hardly a sound in the street, so wait a little. Even the silence has something to say.']),
        tape('rain', ['Damda yağmur', 'Rain on the roof'], ['Sac damda yağmur, bir köşe akıtıyor.', 'Rain on a tin roof, and one corner leaks.'], ['İçeride durup seyretmek istemelisin.', 'You should want to stay inside and watch.']),
        tape('storm', ['Sağanak', 'Cloudburst'], ['Kimse kimseyi duymaz.', 'No point in talking.'], ['Boş teyp hışırtısı değil, damla damla su.', 'Water, drop by drop, and not an empty tape.']),
        tape('snow', ['Kar', 'Snow'], ['Dışarısı pamuk gibi, içeride soba.', 'Cotton wool outside, and the stove inside.'], ['Sokak uzaklaşmalı.', 'The street has moved further away.']),
      ] as const).map((one) => ({ ...one, ears: ['shop', 'street'] as const })),
      tape('shutter', ['Kepenk', 'The shutter'], ['Sabah kepenk açılır, akşam iner.', 'Up in the morning, down at night.'], ['Zincir bir o elle bir bu elle çekilir, düz gitmez.', 'Hand over hand on the chain, never evenly.'],
        { first: 'up', choices: [{ id: 'up', name: both('açılıyor', 'going up') }, { id: 'down', name: both('iniyor', 'coming down') }], dial: much(['çekiş', 'pull'], ['yavaş', 'slow'], ['hızlı', 'fast']) }),
      tape('bonnet', ['Kaput', 'The bonnet'], ['Mandal, menteşe, çubuk, sonra küt.', 'Catch, hinges, stay, and down it comes.'], ['Eski arabanın sacı, kalın değil.', 'The thin tin of an old car.']),
      tape('car_door', ['Araba kapısı', 'Car door'], ['Kapıyı çek, kapat.', 'Pull it shut.'], ['Sağlamı tok kapanır, sarkığı zangırdar.', 'A good one goes thud. A sagging one rattles.'],
        { first: 'good', choices: [{ id: 'good', name: both('sağlam kapı', 'a good one') }, { id: 'sagging', name: both('sarkık kapı', 'a sagging one') }], dial: FORCE }),
      tape('back_door', ['Arka kapı', 'The back door'], ['Dükkânın demir kapısı.', 'The steel door of the shop.'], ['Ağır ve biraz yankılı.', 'Heavy, with a bit of echo.'], { dial: FORCE }),
      tape('jack', ['Kriko', 'The jack'], ['Kriko pompalanır, sonra yağ geri kaçar.', 'You pump it up, and then let the oil run back.'], ['Yük bindikçe kol ağırlaşmalı.', 'The handle gets heavier as it takes the weight.']),
      tape('stove', ['Soba', 'The stove'], ['Kapağı açıp odun atıyorsun.', 'You open it and throw in a log.'], ['Ateşin çıtırtısı düzensiz olmalı.', 'A fire never crackles in time.']),
      tape('tubes', ['Floresan', 'Tube lights'], ['Anahtar, bir iki göz kırpma, sonra vızıltı.', 'The switch, a flicker or two, then the buzz.'], ['Eski lamba daha çok uğraşır.', 'An old tube has to try more often.'], { dial: much(['lamba', 'tube'], ['yeni', 'new'], ['eski', 'old']) }),
      tape('steps', ['Ayak sesi', 'Footsteps'], ['Dükkânda yürüyorsun.', 'You walk through the shop.'], ['Ne üstünde yürüdüğün belli olmalı.', 'You know what is under your shoes.'], { first: 'concrete', choices: [
        { id: 'concrete', name: both('beton', 'concrete') }, { id: 'grit', name: both('çakıl', 'grit') }, { id: 'metal', name: both('demir', 'metal') }, { id: 'wet', name: both('ıslak', 'wet') }, { id: 'snow', name: both('kar', 'snow') },
      ] }),
      tape('bench', ['Tezgâh', 'The workbench'], ['Çekmece, sandalye, tebeşir, kâğıt.', 'A drawer, a chair, chalk, paper.'], ['Dört ayrı şey duymalısın.', 'You should hear four different things.']),
    ],
  },
  {
    id: 'people', name: both('İnsanlar', 'People'),
    tapes: [
      tape('voice_sabri', ['Sabri Usta', 'Sabri Usta'], ['78 yaşında, sağır usta: sıkışmış dolap kapağı gibi bir ses.', 'The master, 78 and deaf: a voice like a cupboard door that sticks.'], ['Sessizlikte fazla yüksek konuşur, kendini duymaz.', 'Too loud for a quiet room, because he can’t hear himself.']),
      tape('voice_melek', ['Melek Hanım', 'Melek Hanım'], ['Bir nefeste üç sohbet.', 'Three conversations in one breath.'], ['Her cümlenin sonu yukarı kıvrılmalı.', 'Every sentence curls up at its end.']),
      tape('voice_zeyno', ['Zeyno', 'Zeyno'], ['18 yaşında çırak: çabuk, parlak.', 'The apprentice, 18: quick and bright.'], ['S harflerinde hafif bir ıslık olmalı.', 'A little whistle on every s.']),
      tape('voice_cengiz', ['Doktor Cengiz', 'Doktor Cengiz'], ['Karşıdaki rakip: ütülü, pürüzsüz.', 'The rival across the street: smooth and well pressed.'], ['Fazla temiz gelmeli.', 'A bit too clean.']),
      tape('voice_seref', ['Şeref', 'Şeref'], ['Çaycı: hafif, ince, hep geçerken.', 'The tea man: light, high, always on his way past.'], ['Sanki yürürken konuşuyor.', 'As if he never stopped walking.']),
      tape('voice_nurten', ['Nurten Hanım', 'Nurten Hanım'], ['Parçacı: burnundan numara okur, başını kaldırmaz.', 'Parts: numbers through the nose, without looking up.'], ['Dümdüz olmalı.', 'As flat as a list.']),
      tape('voice_riza', ['Rıza', 'Rıza'], ['Hurdacı: her lafı göbeğine sürüp parlatmış.', 'Scrap: every sentence polished on his stomach.'], ['Bir şey satıyor gibi gelmeli.', 'You should feel you are being sold something.']),
      tape('voice_vahit', ['Vahit Usta', 'Vahit Usta'], ['Tornacı: konuşması yarım türkü.', 'The lathe: half a song.'], ['Cümleler ezgiye kaymalı.', 'His sentences slide into a tune.']),
      tape('voice_hayri', ['Hayri Bey', 'Hayri Bey'], ['Emekli öğretmen: arka sıra da duysun diye.', 'A retired teacher: every word reaches the back row.'], ['Açık seçik ama zorlamadan.', 'Clear, and never forced.']),
      tape('voice_fikret', ['Fikret', 'Fikret'], ['Taksici: çakıl ve çekirdek.', 'Taxi: gravel and sunflower seeds.'], ['Önemli kelimeyi uzata uzata söyler.', 'He drags the important word across two junctions.']),
      tape('voice_bayram', ['Bayram', 'Bayram'], ['Manav: pazarın öbür ucuna yetişen ses.', 'The greengrocer: made to reach the far end of the market.'], ['Sesi kıssan da bağırıyor gibi.', 'Even turned down, he is shouting.']),
      tape('voice_perihan', ['Perihan Hanım', 'Perihan Hanım'], ['Eldivenini parmak parmak çıkarır gibi konuşur.', 'She talks the way she takes off gloves: finger by finger.'], ['Sakin olmalı, sen huzursuz olmalısın.', 'She is calm. You are not.']),
      tape('voice_rustu', ['Rüştü Bey', 'Rüştü Bey'], ['Muayene memuru: formdan okur.', 'The inspector: read off a form.'], ['Her cümle aynı yerde bitmeli.', 'Every sentence ends in the same place.']),
      tape('voice_gulizar', ['Gülizar', 'Gülizar'], ['Ebe: kalın, yorgun, uyanık.', 'The midwife: low, tired and wide awake.'], ['Kapıdan çıkarken söylemiş gibi.', 'As if already out of the door.']),
      tape('voice_anahit', ['Madam Anahit', 'Madam Anahit'], ['Piyano öğretmeni: gam üstünde konuşur.', 'The piano teacher: she speaks on the notes of a scale.'], ['Neredeyse çalabilmelisin.', 'You could almost play it.']),
      tape('voice_onur', ['Onur', 'Onur'], ['Genç, her cümlesi soru.', 'Young, and everything is a question.'], ['Bıyığı gibi sesi de tam oturmamış, arada çatlar.', 'His voice breaks now and then.']),
      tape('voice_adem', ['Adem', 'Adem'], ['Günde on dört saat, patron duymasın.', 'Fourteen hours a day, and the boss mustn’t hear.'], ['Eğilip dinlemek istemelisin.', 'You should want to lean in.']),
      tape('voice_nevzat', ['Nevzat', 'Nevzat'], ['Alçak, hızlı, parayı çoktan çıkarmış.', 'Low, fast, and already paying.'], ['Sabırsızlığı duyulmalı.', 'You can hear his impatience.']),
      tape('voice_salih', ['Salih', 'Salih'], ['Balıkçı: on kelime, gerisi rüzgâr.', 'The fisherman: ten words, and the rest is wind.'], ['Az, ağır, tuzlu.', 'Little, slow and salty.']),
      tape('voice_zeki', ['Zeki', 'Zeki'], ['Eski şarkıcı: titreyen, tutulan notalar.', 'The old singer: everything that can be held trembles.'], ['Tize yetişemez ama dener.', 'The top notes are gone, and he goes for them.']),
      tape('voice_bride', ['Gelin', 'The bride'], ['Otogarda bilet satar: her şeyi camın deliğinden, iki kere söyler.', 'She sells tickets at the bus station: everything through a hole in a pane, and twice.'], ['İkincisi daha yavaş.', 'The second time is slower.']),
      tape('voice_bride_father', ['Gelinin babası', 'Her father'], ['Fiile kadar gelir, sonra boğazı düğümlenir.', 'He gets as far as the verb, and then his throat shuts.'], ['Burnunu çekişi.', 'How he sniffs.']),
      tape('moods', ['Ruh halleri', 'Moods'], ['Aynı cümle, aynı Fikret, başka gün.', 'The same sentence and the same Fikret on another day.'], ['Kelimeyi anlamadan hali anlaşılmalı.', 'You know how he feels without a single word.'],
        { first: 'annoyed', dial: much(['etraf', 'around him'], ['sakin', 'quiet'], ['gürültü', 'a din'], 0), choices: [
          { id: 'neutral', name: both('sakin', 'calm') }, { id: 'warm', name: both('sıcak', 'warm') }, { id: 'annoyed', name: both('kızgın', 'annoyed') },
          { id: 'worried', name: both('endişeli', 'worried') }, { id: 'sly', name: both('kurnaz', 'sly') }, { id: 'embarrassed', name: both('mahcup', 'embarrassed') },
          { id: 'shouting', name: both('bağırıyor', 'shouting') }, { id: 'whispering', name: both('fısıldıyor', 'whispering') },
          { id: 'laughing', name: both('gülüyor', 'laughing') }, { id: 'sighing', name: both('iç çekiyor', 'sighing') },
        ] }),
      tape('mouth_tick', ['Ağızla: tık', 'By mouth: tick'], ['Müşteri arabasının sesini yapıyor.', 'A customer does the noise their car makes.'], ['Önce ağzı dinle, sonra arabaya geç: tanıdın mı?', 'Hear the mouth first, then the car. Would you have known it?'], IMPRESSION),
      tape('mouth_knock', ['Ağızla: tok', 'By mouth: knock'], ['Göğüsten bir tok tok.', 'Tok, tok, from the chest.'], ['Tıktan kalın olduğu anlaşılmalı.', 'You can tell that it is deeper than a tick.'], IMPRESSION),
      tape('mouth_squeal', ['Ağızla: cıyk', 'By mouth: squeal'], ['Koca adam kayış gibi ciyaklıyor.', 'A grown man shrieking like a belt.'], ['Güldürmeli ama kayış olduğu bilinmeli.', 'You laugh, and still know it is a belt.'],
        { ...IMPRESSION, doubt: both('Yapan buna az güveniyor: gerçeğinden boğuk, vınlamayla karışabiliyor.', 'Its builder trusts this one little: duller than the real thing, and easily taken for the whine.') }),
      tape('mouth_growl', ['Ağızla: hırr', 'By mouth: growl'], ['Boğazdan rulman.', 'A bearing out of the throat.'], ['Köpek değil, rulman.', 'A bearing, not a dog.'], IMPRESSION),
      tape('mouth_hiss', ['Ağızla: tıss', 'By mouth: hiss'], ['Dişlerin arasından hava.', 'Air between the teeth.'], ['Nefesi bitene kadar sürer.', 'It lasts as long as the breath does.'], IMPRESSION),
      tape('mouth_hum', ['Ağızla: vuuu', 'By mouth: hum'], ['Dudaklar yuvarlak, teker rulmanı.', 'Round lips, and a wheel bearing.'], ['Şarkı gibi olmamalı.', 'It mustn’t become a song.'], IMPRESSION),
      tape('mouth_whine', ['Ağızla: vınn', 'By mouth: whine'], ['Gergin kayışın ağızdan hali.', 'A belt too tight, done by mouth.'], ['Cıyktan daha uysal.', 'Better behaved than the squeal.'], IMPRESSION),
      tape('mouth_clunk', ['Ağızla: tak', 'By mouth: clunk'], ['Bir kere tak, sonra sana bakar.', 'One clunk, and then they look at you.'], ['Tek ve kesin.', 'Once, and for certain.'], IMPRESSION),
      tape('mouth_rattle', ['Ağızla: zangır', 'By mouth: rattle'], ['Dil damakta titreyen teneke.', 'Loose tin on the tip of the tongue.'], ['Teklemeyle karışmamalı.', 'You shouldn’t take it for a miss.'], IMPRESSION),
      tape('mouth_scrape', ['Ağızla: gırç', 'By mouth: scrape'], ['Gırtlaktan sürtünme.', 'Something dragged, from the back of the throat.'], ['Hırr ile yan yana dinle.', 'Try it next to the growl.'],
        { ...IMPRESSION, doubt: both('Yapan buna az güveniyor: hırrdan zor ayrılıyor.', 'Its builder trusts this one little: it is hard to tell from the growl.') }),
      tape('mouth_pop', ['Ağızla: pat', 'By mouth: pop'], ['Dudakla patlatılan egzoz.', 'A backfire off the lips.'], ['Kısa ve yuvarlak.', 'Short and round.'], IMPRESSION),
      tape('mouth_miss', ['Ağızla: tekleme', 'By mouth: a miss'], ['Tek silindir eksik motoru ağızla yapıyor.', 'An engine with one cylinder gone, done by mouth.'], ['Boşluk duyulmalı: bup bup bup, sus.', 'You must hear the gap: bup, bup, bup, nothing.'],
        { ...IMPRESSION, doubt: both('Yapan buna az güveniyor: beceriksizler, mesela Gülizar, çok yavaş yapıyor.', 'Its builder trusts this one little: clumsy people such as Gülizar do it far too slowly.') }),
    ],
  },
  {
    id: 'music', name: both('Müzik ve radyo', 'Music and radio'),
    tapes: [
      tape('music_title', ['Açılış', 'Title'], ['Oyun açılırken dört saniye.', 'Four seconds while the game opens.'], ['Motor gibi üç vurup bir susmalı.', 'Three beats and a gap, like an engine that misses.']),
      tape('music_theme', ['Oyunun havası', 'The theme'], ['Bağlama, klarnet, darbuka, bir de anahtarlar.', 'Bağlama, clarinet, darbuka, and some spanners.'], ['Mahalleden çıkmış gibi olmalı, turist lokantasından değil.', 'It comes from this street, not from a restaurant for tourists.']),
      tape('music_slow', ['Ağır hali', 'The theme, slowly'], ['Dükkân kapanırken aynı hava.', 'The same tune while the shop closes.'], ['Hüzünlü ama kırgın değil.', 'Sad, but not hurt.']),
      tape('music_song', ['Son Dolmuş', 'The Last Dolmush'], ['Eskiden radyoda çalan bir şarkı.', 'A song that used to be on the radio.'], ['Bildiğini sanmalısın. Oysa böyle bir şarkı yok.', 'You think you know it. You can’t.']),
      tape('clarinet', ['Klarnet', 'Clarinet'], ['Tek nefes, sonra bir oktav yukarı.', 'One breath, and then up an octave.'], ['Düğündeki klarnet gibi ağlamalı.', 'It should weep like the clarinet at a wedding.'],
        { doubt: both('Yapanın en az güvendiği ses bu; senin kulağın en çok burada lazım.', 'The sound its builder trusts least. This is where your ear helps most.') }),
      tape('baglama', ['Bağlama', 'Bağlama'], ['Boş teller, sonra bir tezene, sonra kaydırma.', 'Open strings, a stroke over all of them, a slide.'], ['Tel ve tahta duyulmalı, gitar değil.', 'Wire and wood, and not a guitar.']),
      tape('drums', ['Darbuka', 'Darbuka'], ['Düm, tek, ka.', 'Düm, tek, ka.'], ['Düm göğse, tek kulağa gelmeli.', 'You feel the düm in your chest and the tek in your ear.']),
      tape('spanners', ['Anahtarlar', 'Spanners'], ['Orkestranın zilleri: anahtar, tepsi, kaşık, bardak.', 'The cymbals of this band: spanners, a tray, spoons, a glass.'], ['Ritim tuttuğu anlaşılmalı, düşürdüğü değil.', 'Somebody plays them. Nobody drops them.']),
      tape('radio_old', ['Radyo: eski şarkılar', 'Radio: old songs'], ['Raftaki küçük radyo.', 'The little radio on the shelf.'], ['Küçük hoparlör: bası yok, cızırtısı var.', 'A small loudspeaker: no bass, some crackle.']),
      tape('radio_strings', ['Radyo: saz ve çay', 'Radio: strings and tea'], ['Öbür istasyon, daha temiz çekiyor.', 'The other station, which comes in cleaner.'], ['Aynı radyo, başka istasyon.', 'The same radio on another station.']),
      tape('radio_dial', ['İstasyon arama', 'Turning the dial'], ['Düğmeyi çeviriyorsun, arada cızırtı.', 'You turn the knob, with crackle in between.'], ['İstasyona yaklaşınca ses cızırtıdan çıkmalı.', 'A station has to come up out of the crackle.'],
        { dial: { name: both('düğme', 'knob'), from: 0, to: 1, at: 0.2, step: 0.005, ends: [both('88', '88'), both('108', '108')] } }),
    ],
  },
] as const satisfies readonly Shelf[];

export type TapeId = (typeof SHELVES)[number]['tapes'][number]['id'];

/** What each person says into the tape. Mumbled, as in the game, so only the tune of it arrives. */
export const SAYS = {
  sabri: "I don't need you to be clever. I need you to be quiet.",
  melek: 'He says it was stolen. The boy would have given me the ring and stolen the soup.',
  zeyno: "That's not a tick, that's a tock.",
  cengiz: 'Ears are very moving. I have a printer.',
  seref: 'I never repeat gossip. So listen properly the first time.',
  nurten: 'Original, forty. The other one, twelve. The difference is January.',
  riza: 'I have never lied about a part. I tell stories near them.',
  vahit: 'New is easy. Any fool with money can do new.',
  hayri: 'Tuesday, ten past two, light wind from the south.',
  fikret: "I've had passengers push. Passengers. One of them was a judge.",
  bayram: 'She was steaming! Like a hamam! Two hundred kilos of melons, watching!',
  perihan: 'How interesting. And what would that cost, a valve?',
  rustu: 'Noise. Type: intermittent. Annoyance: moderate. Sign here.',
  gulizar: "You haven't slept. The car's fine, is it? You're not.",
  anahit: 'It is not ugly. It is in the wrong piece.',
  onur: "My cousin says it's the gearbox. My cousin says it's always the gearbox.",
  adem: "The brakes are… no, they're fine. The boss says they're fine.",
  nevzat: "I didn't ask what's wrong. I asked what it costs to be quiet.",
  salih: 'Bad since Thursday.',
  zeki: "She must arrive. Leaving is the band's problem.",
  bride: "It does it when I drive. When I drive it. As soon as I stop, it stops. It stops.",
  bride_father: "I was going to… I'd have driven her… the clutch is heavy.",
} as const;

export type MarkId = 'right' | 'nearly' | 'wrong';
export const MARKS: Readonly<Record<MarkId, Both>> = {
  right: both('olmuş', 'right'),
  nearly: both('az kalmış', 'nearly'),
  wrong: both('olmamış', 'wrong'),
};

/** Everything else the page says. */
export const PAGE = {
  title: both('Dinleme odası', 'The listening room'),
  game: both('Good as New', 'Good as New'),
  how: both('Bir kasete bas, dinle. Olmuş mu, olmamış mı, bas geç. Bitince notlarını kopyala, yolla.',
    'Press a tape and listen. Right or wrong? One press. When you’re done, copy your notes and send them.'),
  honest: both('Bunları yapanlar duyamıyor, sen duyuyorsun. Kırmızı “?” olanlardan biz de emin değiliz.', 'The builders of this can’t hear. You can. Where there is a red “?”, we aren’t sure ourselves.'),
  start: both('buradan başla', 'start here'),
  play: both('dinle', 'play'),
  stop: both('dur', 'stop'),
  wants: both('Şuna kulak ver', 'Listen for'),
  opinion: both('Sence?', 'Well?'),
  line: both('bir şey yaz (istersen)', 'write a line (if you like)'),
  copy: both('Notlarımı kopyala', 'Copy my notes'),
  copied: both('Kopyalandı. Bu sayfanın bağlantısını aldığın yere yapıştır.', 'Copied. Paste it where you were given the link to this page.'),
  refused: both('Kopyalamaya izin vermediler. Yazı seçili duruyor: Ctrl+C ya da ⌘C.', 'Copying wasn’t allowed here. The text is selected: press Ctrl+C or ⌘C.'),
  nothing: both('Daha bir şey işaretlemedin.', 'You haven’t marked anything yet.'),
  close: both('kapat', 'close'),
  heard: both('dinlenen', 'heard'),
  marked: both('işaretli', 'marked'),
  silent: both('Bu tarayıcı ses çıkarmıyor.', 'This browser won’t make any sound.'),
  now: both('Şimdi', 'Now'),
  keys: both('ok tuşları: kaset · boşluk: çal, dur · S: sağlamla karşılaştır · 1 2 3: not', 'arrows: tape · space: play, stop · S: compare · 1 2 3: mark'),
  unmarked: both('işaretsiz', 'no mark'),
  which: both('Hangisi', 'Which'),
  ear: both('Nereden', 'From where'),
  language: both('Dil', 'Language'),
  other: both('English', 'Türkçe'),
  back: both('Dükkâna dön', 'Back to the shop'),
} as const satisfies Record<string, Both>;

/** Who can be heard in the street right now, by the names `street-habits.ts` has for them. */
export const NEIGHBOURS: Readonly<Record<string, Both>> = {
  panel: both('kaportacının çekici', 'the panel beater'), tyres: both('lastikçi', 'the tyre man'), lathe: both('Vahit’in tornası', 'Vahit’s lathe'),
  cars: both('geçen araba', 'a passing car'), moped: both('mobilet', 'a moped'), minibus: both('minibüs', 'the minibus'), tea: both('Şeref’in çay tepsisi', 'Şeref’s tea tray'),
  dice: both('tavla', 'backgammon'), birds: both('serçeler', 'sparrows'), dogs: both('köpek', 'a dog'), crows: both('karga', 'a crow'), calls: both('biri sesleniyor', 'somebody calls'),
  answers: both('biri cevap veriyor', 'somebody answers'), walkers: both('yoldan geçen', 'somebody walks by'), broom: both('süpürge', 'a broom'), shutters: both('kepenk', 'a shutter'),
  tin: both('rüzgârda teneke', 'tin in the wind'), 'mosque.1': both('uzakta ezan', 'the call to prayer, far away'), 'mosque.2': both('uzakta ezan', 'the call to prayer, far away'), 'mosque.3': both('uzakta ezan', 'the call to prayer, far away'),
};
