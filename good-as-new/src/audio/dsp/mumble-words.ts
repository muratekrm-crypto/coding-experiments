/**
 * Turns a written line into words nobody knows. They have the bones of Turkish: open syllables,
 * vowels that agree with each other, stress at the end, endings that sound like endings. What they
 * never have is a meaning. A list keeps out what would be a word by accident, above all the rude ones.
 */
import { Rand } from './core.ts';
import type { Vowel } from './mouth-shapes.ts';
import { isFront, isRound } from './mouth-sounds.ts';
import type { Consonant } from './mouth-sounds.ts';

export interface Syllable {
  onset: Consonant | null;
  vowel: Vowel;
  coda: Consonant | null;
}

export interface Word {
  syllables: Syllable[];
  /** `*this*` leans on it, `THIS` shouts it. */
  weight: 'plain' | 'strong' | 'shout';
}

/** How a stretch of speech ends, and so how it is sung. `which` asks with a question word and has no yes or no. */
export type Ending = 'falls' | 'goes on' | 'asks' | 'which' | 'calls' | 'trails';

export interface Phrase {
  words: Word[];
  ending: Ending;
}

/** What people reach for when they make up words: favourite sounds, one per letter, the more often the likelier. */
export interface Tongue {
  seed: number;
  likes?: string;
  /** Somebody who gets by on this many words. */
  few?: number;
}

/** Small words of English lean on their neighbour, as endings do in Turkish. */
const SMALL = new Set(('a an the i you he she it we they me him her us them my your his its our their to of in on at by for from with and or but so as if is '
  + 'are was were be been am do does did have has had not no that this will would can could than then there').split(' '));
const ASKS = /^(what|when|where|which|who|whom|whose|why|how)$/;

/**
 * Words that mean something, written as they sound. Short ones first, because those come up by chance.
 * The endings of the last line are only words when nothing stands before them.
 */
const KNOWN = new Set((`
a aa ab abi abla acı aç açık ada adam ad adı af ağa ağaç ağız ağrı ah aile ak akıl akşam al alt altı alo alın ama ana anne an anı ara araba arı ark arka as asıl asker at ata ateş aşk ayak ay ayı ayna az azı
baba bağ bahar bak baklava bal balık bana banka bar bardak bas baş başka bayan bayram baz bebek bel ben bence beni bey beyaz bez beş bıçak bi bil bile bin bir bira biri birisi bit biz bizi boğa bol bor borç borç boru boş boy boya bozuk böl böyle bu bulut bul bulgar bura burada burası burun buz bük bütün büyük
caddde cam can canı cep ceza ciddi cin civa cok cuma çaba çabuk çakı çakmak çal çalış çam çan çar çat çatı çay çek çekiç çene çeyrek çık çiçek çift çiğ çile çim çivi çizgi çocuk çok çorap çorba çöl çöp
da dağ daha dal dam dana dar dayı de dede dedi defa değil deli dem demir den deniz der dere deri ders dert dev deve di diğer dil dili dilek dikkat dinle dip dis diş diye diz doğa doğru doktor dokuz dolap dolu domates don dost dök dön dört dur dura duru duş dut duvar duy dün dür düş düz düğün dünya
ebe ek ekmek el eli elma elli emek en ense er erik es esas eski eş eşek eşi et etek ev eve eveti evet evi evli ey eylül
fakat fal fan far fare fas fen fıçı fındık fil fikir film fiş fiyat fren
gar gece geç gel geldi gelin gemi gen genç geri getir gez gezi gibi gir git gitti giy göl göm göñül gör göre gördü göz gözlük gri güç gül gümüş gün günaydın güneş güzel
haber hadi hafta hak hal hala halı ham hamam han hangi hanım hap har hara harf hasta hat hata hava havuç hay haydi hayır hayat hayvan hem hep hepsi her hesap hey hız hiç his hol hoş hoca
ılık ıh ırk ısı ısır ıslak iç içi için ile ilk iki ikinci in ince inek ip is isim işi iş it iyi iz izin
kaç kaçak kadar kadı kadın kafa kağıt kahve kal kalem kalk kalp kan kapı kar kara kardeş kare karı karşı kart kas kaş kasa kat kav kavun kaya kaz kazak keçi kedi kek kel ken kendi kent kes keser keş ket kez kı kıl kılıç kır kırk kırmızı kış kız kızı ki kil kim kimi kimse kin kir kira kitap ko kol koli kolay kolonya konu kor koş kot koy koyun köfte kök köpek kör köşe köy kuğu kul kulak kum kur kural kuş kutu kuru kuyu kuzu küçük kül küp kürk kürek
lale lamba lastik leke lira limon liste lokum
mal mana mart masa mavi maya maymun mayıs me mektup mendil meyve mı mide mil millet mini mis misafir mor motor muz mu mutlu mü müdür müzik
nane nar nasıl ne neden nefes nem nerede nere nereye nin ninni niye not numara nur nal
o oda odun oğlan oğul ok oku okul ol olay oldu olur on ona onlar onu onun ora orada orası orman orta ot otel oto oy oyun oyna ödev öğle öğret öküz öl öldü ön önce öp ördek örgü öt öyle öz özel
paça pahalı pak pala palto pamuk pancar para park parça parti pas paşa pasta patates paz pazar pazı peki pembe pencere peynir pil pilav pis pişman pot pul
rahat rakı radyo rap raf rica resim renk rüya rüzgar
saat saç sade sağ sağol sahi sahne sakal sakın sakız salı sal salon san sana sanat sar sarı sat satı say sayı saz sebze sekiz sel selam sen sene seni ser ses serin ses sev sevgi sevgili sıcak sıfır sınav sıra sır sigara sil sincap sini sis siyah siz sizi soba soğan soğuk sol son sonra sor soru soy söz söyle su sucuk sus süpürge sür süre süt
şaka şal şan şapka şarkı şehir şeker şemsiye şey şerit şiir şimdi şiş şişe şoför şort şu şura şurup
tabak tahta tak takım takla tam tane tarak tarih tarla tas taş tat tatlı tava tavuk tavşan tay taze tek teker tel temiz tepe tepsi ter terzi tık tilki tıp tok top topal toprak torba tost toz tut tur turşu tuz tuzak tül tüm tür türk türkü tüy
uç uçak ucuz uğur uk un usta us uy uyku uyu uzak uzay uzun üç ücret ülke üst ütü üzgün üzüm
var varı vatan ve ver verdi vida viraj vur
ya yağ yağmur yak yaka yakın yaş yaşa yaşlı yalan yalı yalnız yan yanak yanı yap yaptı yara yarı yarım yarın yas yastık yat yatak yavaş yay yaya yaz yazı yazık ye yedi yel yele yem yemek yen yeni yenge yer yeri yeşil yeter yetmiş yıl yıldız yine yirmi yok yoğurt yol yolu yorgun yön yukarı yumurta yurt yut yük yün yüz yüzde yüzük
zam zaman zar zarar zarf zayıf zeka zil zor
di dı du dü tı ti tu tü la le lar ler yor mış miş muş müş dan den tan ten nın nun nün ma cak cek lık lik luk lük sın sin sun sün yı yi yu yü mi`).trim().split(/\s+/));

/**
 * Never, not even inside a word or across two of them. Turkish curses are short and come up easily.
 * Names of God, of peoples and of the holy book aren't mumbled about either.
 */
const RUDE = ('sik sık sok sıç siç göt got bok piç pic yarak yarra taşak taşşak daşak orosp kahpe kaltak ibne ipne puşt pust kavat gavat pezev döl meme kıç kic osur '
  + 'çük çiş pipi kaka popo amcı amcu amın amin amık amına anan anas ananı mına salak aptal gerze gerizek geri manyak dangal hıyar öküz eşek eşşek itin şeref kancık yavşak dalyar göte göti zübük zibi '
  + 'zina seks porno tecav sevis memi yala yalak emci boşal domal sürtü fahiş fuhuş ezik kurt kürt ermen ermin yahud yunan çingen laz arap allah alla rab tanrı kuran peyg muham hoca ezan iman din şeyt haram günah '
  + 'atatür erdo öldür bomba nazi hitl adolf fak fuk şit dik sidik amk aq zenci').split(' ');

export const written = ({ onset, vowel, coda }: Syllable): string => `${onset ?? ''}${vowel}${coda ?? ''}`;
export const spelled = (word: Word): string => word.syllables.map(written).join('');

/** What can hang on a Turkish word, any number of them. A known word with only these behind it is a word. */
const HANGS = new RegExp(`^(?:${('[ıiuüae]|y[ıiuüae]|[ıiuüae]?[rnmkz]|[dt][ıiuüae]n?|l[ae]r|l[ıiuü][kr]?|[ıiuü]?yor|m[ıiuü]ş|m[ae][kz]?|[ny][ıiuü]n|[cç][ae][kğ]|'
  + 's[ıiuüae]n?|c[ıiuü]|[ıiuü]?ş|n[ıiuüae]n?|[ıiuü]l|k[ıiuü]|[ıiuü]?p|t[ıiuü]r|y[ae]n')})+$`);
/** Stems that only live with an ending. */
const STEMS = new Set('ara anla başla bekle büyü çık çiz dene dile dinle ge geç getir gid giy gör götür gül in inan iste kapa kaldır kazan konuş koş kork oku ona otur oyna öde öğren öldür öp parla sakla sarıl sat seç seyre sus sür tanı taşı tükür um unut uyan uyu ver vur yan yara yaz ye yıka yürü kır kal dol dön bat bit büz çek çöz dal del din diz dök em er es ez geç iç it kaç kan kaz kes kıs koy kur öl ör sap sar say sev sil sol sor sök tak tat tep tut var yağ yak yap yat yay yen yık yol yut yüz'.split(' '));

/** Whether this could be a word, or worse. */
export function means(word: string): boolean {
  if (KNOWN.has(word) || RUDE.some((rude) => word.includes(rude))) return true;
  for (let i = 2; i < word.length; i++) {
    const stem = word.slice(0, i);
    if ((KNOWN.has(stem) || STEMS.has(stem)) && HANGS.test(word.slice(i))) return true;
  }
  return false;
}

/** Letters with their weights, as `letter number`. From the frequency of letters in Turkish text, by place in the word. */
const lots = (text: string): readonly (readonly [string, number])[] => text.split(' ').map((part) => {
  const [letter, weight] = part.split(':') as [string, string];
  return [letter === '-' ? '' : letter, Number(weight)] as const;
});
const FIRST = lots('k:13 b:12 d:11 s:9 t:9 y:8 g:7 h:6 m:7 ç:4 v:3 n:4 ş:3 p:2 f:2 z:2 c:2 -:9');
const INNER = lots('l:13 d:12 r:12 n:11 m:9 y:9 s:6 k:7 t:7 b:4 ş:3 v:4 z:4 ğ:3 c:3 g:3 ç:2 h:2 p:1');
const LAST = lots('n:20 r:20 k:13 l:9 ş:8 m:8 z:7 t:6 s:4 y:5 p:2 ç:1');
const OPENER = lots('a:26 e:21 i:13 ı:6 o:11 u:8 ü:7 ö:6');
/** Endings as they are heard after half of all Turkish words. `A` is a or e, `I` is ı, i, u or ü. */
const ENDINGS = ['dI', 'lAr', 'yor', 'mIş', 'dA', 'dAn', 'nIn', 'lI', 'cAk', 'sIn', 'yI', 'mAz', 'rIm', 'lIr'] as const;

function pick(rand: Rand, from: readonly (readonly [string, number])[], likes = ''): string {
  const weight = ([letter, w]: readonly [string, number]) => w * (letter !== '' && likes.includes(letter) ? 3 : 1);
  let left = rand.unit() * from.reduce((sum, one) => sum + weight(one), 0);
  for (const one of from) {
    left -= weight(one);
    if (left <= 0) return one[0];
  }
  return from.at(-1)![0];
}

const wide = (front: boolean): Vowel => (front ? 'e' : 'a');
const narrow = (front: boolean, round: boolean): Vowel => (front ? (round ? 'ü' : 'i') : round ? 'u' : 'ı');

function makeUp(rand: Rand, count: number, likes: string, ends: boolean): Syllable[] {
  const syllables: Syllable[] = [];
  const ending = count > 1 && rand.unit() < 0.55 ? ENDINGS[Math.floor(rand.unit() * ENDINGS.length)]! : null;
  for (let i = 0; i < count; i++) {
    const before = syllables.at(-1);
    const front = before !== undefined && isFront(before.vowel);
    const round = before !== undefined && isRound(before.vowel);
    if (ending !== null && i === count - 1) {
      const [onset, high, coda = null] = [...ending] as [Consonant, string, Consonant?];
      // After a hard sound d turns to t, as it does in Turkish.
      const hard = before?.coda !== null && 'pçtksşhf'.includes(before?.coda ?? '-');
      syllables.push({ onset: hard && onset === 'd' ? 't' : onset, vowel: high === 'A' ? wide(front) : high === 'I' ? narrow(front, round) : 'o', coda });
      break;
    }
    const vowel = before === undefined ? pick(rand, OPENER, likes) as Vowel : rand.unit() < 0.5 ? wide(front) : narrow(front, round);
    const onset = pick(rand, i === 0 ? FIRST : INNER, likes) as Consonant | '';
    const closed = rand.unit() < (count === 1 ? 0.75 : i === count - 1 ? (ends ? 0.6 : 0.4) : 0.22);
    // A mouth can't close twice for the same sound, and Turkish doesn't pile them up.
    const coda = closed ? pick(rand, LAST, likes) as Consonant : null;
    syllables.push({ onset: onset === '' ? null : onset, vowel, coda: coda !== null && coda === onset ? null : coda });
  }
  // Two vowels never meet, and a syllable that closes with a sound doesn't hand the same one on.
  syllables.forEach((syllable, i) => {
    const next = syllables[i + 1];
    if (next === undefined) return;
    if (syllable.coda === null && next.onset === null) next.onset = 'y';
    if (syllable.coda !== null && syllable.coda === next.onset) syllable.coda = null;
  });
  return syllables;
}

/** A stable number for a text. */
export function seedOf(text: string, seed = 0): number {
  let h = 0x811c9dc5 ^ seed;
  for (const letter of text) h = Math.imul(h ^ letter.codePointAt(0)!, 0x01000193);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
}

/** Syllables of an English word, near enough. */
export function beats(word: string): number {
  if (/\d/.test(word)) return Math.min(6, Math.max(1, Math.round(word.replace(/\D/g, '').length * 1.6)));
  const plain = word.toLowerCase().normalize('NFD').replace(/[^\p{L}]/gu, '').replace(/ı/g, 'i');
  const groups = plain.replace(/(?<=[^aeiouy]l?)e$|(?<=[^aeioudty])ed$/, '').match(/[aeiouy]+/g);
  return Math.max(1, groups?.length ?? 1);
}

/** The same word of the same person is the same mumble, wherever it turns up. */
function invent(text: string, count: number, { seed, likes = '', few }: Tongue, last: boolean): Syllable[] {
  if (few !== undefined) {
    const which = seedOf(text.toLowerCase(), seed) % few;
    return invent(`word ${which}`, 1 + (which % 3), { seed, likes }, false);
  }
  for (let attempt = 0; ; attempt++) {
    const rand = new Rand(seedOf(`${text.toLowerCase()}/${count}`, seed + attempt * 7919));
    // The first numbers of a generator this simple still look like its seed.
    for (let i = 0; i < 4; i++) rand.white();
    const made = makeUp(rand, count, likes, last);
    if (!means(made.map(written).join(''))) return made;
  }
}

/** A word, with a mark in front if it is leaned on, or what stands between words. */
const PIECE = /\u0001?[\p{L}\p{N}](?:[\p{L}\p{N}'’,.-]*[\p{L}\p{N}])?|[.!?…,;:—–]+/gu;

/** The whole line, phrase by phrase. */
export function mumbled(line: string, tongue: Tongue): Phrase[] {
  const phrases: Phrase[] = [];
  let open: { texts: string[]; count: number; weight: Word['weight'] }[] = [];
  let small: string[] = [];
  let asks = false;
  const close = (ending: Ending): void => {
    // Small words that found nobody to lean on make one of their own.
    if (small.length > 0) {
      const before = open.at(-1);
      if (before !== undefined && before.count + small.length < 5) {
        before.texts.push(...small);
        before.count += small.length;
      } else open.push({ texts: small, count: Math.min(4, small.length + (small.length === 1 ? 1 : 0)), weight: 'plain' });
      small = [];
    }
    if (open.length === 0) return;
    const words = open.map(({ texts, count, weight }, i): Word => ({ weight, syllables: invent(texts.join(' '), count, tongue, i === open.length - 1) }));
    // What two neighbours make together is checked as well.
    for (let i = 1; i < words.length; i++) {
      for (let k = 1; RUDE.some((rude) => (spelled(words[i - 1]!) + spelled(words[i]!)).includes(rude)); k++) {
        words[i] = { ...words[i]!, syllables: invent(`${open[i]!.texts.join(' ')}+${k}`, open[i]!.count, tongue, i === words.length - 1) };
      }
    }
    phrases.push({ words, ending: ending === 'asks' && asks ? 'which' : ending });
    open = [];
    asks = false;
  };
  // What stands in brackets isn't said. Emphasis is kept as a sign in front of every word it covers.
  const marked = line.replace(/\([^)]*\)/g, ' … ').replace(/\*([^*]+)\*/g, (_, inner: string) => inner.replace(/([\p{L}\p{N}])([\p{L}\p{N}'’.-]*)/gu, '\u0001$1$2'));
  for (const piece of marked.matchAll(PIECE)) {
    const text = piece[0];
    if (/^[.!?…,;:—–]/.test(text)) {
      close(/…|\.\.\./.test(text) ? 'trails' : text.includes('?') ? 'asks' : text.includes('!') ? 'calls' : text.includes('.') ? 'falls' : 'goes on');
      continue;
    }
    const strong = text.startsWith('\u0001');
    const word = strong ? text.slice(1) : text;
    const plain = word.toLowerCase();
    if (ASKS.test(plain)) asks = true;
    const shout = word.length > 2 && word === word.toUpperCase() && /\p{Lu}/u.test(word);
    if (!strong && !shout && SMALL.has(plain)) {
      small.push(plain);
      continue;
    }
    // Of two small words one gets lost, as in anybody's mouth.
    const count = Math.min(6, beats(word) + Math.ceil(small.length * 0.7));
    const before = open.at(-1);
    // Turkish says with one long word what English says with three short ones.
    if (before !== undefined && before.weight === 'plain' && !strong && !shout && (count === 1 || before.count === 1) && count + before.count <= 4) {
      before.texts.push(...small, plain);
      before.count += count;
    } else open.push({ texts: [...small, plain], count, weight: shout ? 'shout' : strong ? 'strong' : 'plain' });
    small = [];
  }
  close('falls');
  return phrases;
}
