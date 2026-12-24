'use strict';
/* Moda bilgisi, sözlükler ve Claude'a giden metinler.
   Sayfaya dokunmaz; Node'da da çalışır. Moda metinleri ../kombin-promptu.md ile aynı kaynaktan. */
const Bilgi = (() => {
  /* ---------- bölümler ve türler ---------- */
  const KAT = {
    'ÜST': { ad: 'Üst', cok: 'Üstler' }, 'KAT': { ad: 'Kat', cok: 'Kazak, hırka, ceket' }, 'DIŞ': { ad: 'Dış', cok: 'Dış giyim' },
    'ALT': { ad: 'Alt', cok: 'Altlar' }, 'TEK': { ad: 'Tek parça', cok: 'Elbise, tulum, takım' }, 'AYK': { ad: 'Ayakkabı', cok: 'Ayakkabılar' },
    'AKS': { ad: 'Aksesuar', cok: 'Aksesuarlar' }, 'SAAT': { ad: 'Saat', cok: 'Saatler' }
  };
  const SEKIL = {
    'ÜST': { tisort: 'Tişört', uzunkollu: 'Uzun kollu tişört', gomlek: 'Gömlek', polo: 'Polo yaka', bluz: 'Bluz', askili: 'Askılı', atlet: 'Atlet, kolsuz', crop: 'Crop', tunik: 'Tunik' },
    'KAT': { kazak: 'Kazak', balikci: 'Balıkçı yaka', sweatshirt: 'Sweatshirt', hoodie: 'Kapüşonlu', hirka: 'Hırka', suveter: 'Süveter', yelek: 'Yelek', blazer: 'Blazer, ceket' },
    'DIŞ': { kaban: 'Kaban, palto', trenckot: 'Trençkot', mont: 'Şişme mont', sismeyelek: 'Şişme yelek', bomber: 'Bomber', dericeket: 'Deri ceket', kotceket: 'Kot ceket', parka: 'Parka, yağmurluk', ferace: 'Ferace, abaya' },
    'ALT': { pantolon: 'Kumaş pantolon, chino', kot: 'Kot', kargo: 'Kargo', esofman: 'Eşofman altı', tayt: 'Tayt', sort: 'Şort', etekmini: 'Mini etek', etekmidi: 'Midi etek', etekmaxi: 'Uzun etek' },
    'TEK': { elbisemini: 'Mini elbise', elbisemidi: 'Midi elbise', elbisemaxi: 'Uzun elbise', tulum: 'Tulum, salopet', takim: 'Takım elbise', mayo: 'Mayo' },
    'AYK': { sneaker: 'Sneaker', kosu: 'Koşu ayakkabısı', loafer: 'Loafer, makosen', oxford: 'Oxford, derby', bot: 'Chelsea, düz bot', postal: 'Bağcıklı bot', cizme: 'Çizme', topuklu: 'Topuklu', babet: 'Babet', sandalet: 'Sandalet', terlik: 'Terlik' },
    'AKS': { kemer: 'Kemer', canta: 'El ya da omuz çantası', capraz: 'Çapraz çanta', sirtcantasi: 'Sırt çantası', gozluk: 'Gözlük', sapka: 'Şapka, kep', fotr: 'Fötr şapka', bere: 'Bere', atki: 'Atkı, omuz şalı', fular: 'Fular, bandana', sal: 'Başörtüsü, şal', kravat: 'Kravat', papyon: 'Papyon', kolye: 'Kolye', kupe: 'Küpe', yuzuk: 'Yüzük', bileklik: 'Bileklik', eldiven: 'Eldiven', corap: 'Çorap', cuzdan: 'Cüzdan', diger: 'Diğer' },
    'SAAT': { klasik: 'Klasik, üç kollu', kronograf: 'Kronograf', dalgic: 'Dalgıç', dijital: 'Dijital', akilli: 'Akıllı saat', kare: 'Köşeli kasa' }
  };
  const DESEN = ['düz', 'çizgili', 'kareli', 'ekose', 'puantiyeli', 'çiçekli', 'leopar', 'kamuflaj', 'kazayağı', 'balıksırtı', 'baskılı', 'şeritli', 'desenli'];
  const MEVSIM = ['4 mevsim', 'yaz', 'bahar', 'kış', 'bahar ve yaz', 'bahar ve kış'];
  const RESMI = ['', 'R1 · ev, spor, plaj', 'R2 · günlük', 'R3 · spor şık', 'R4 · iş, davet', 'R5 · smokin, abiye'];
  const METAL = ['', 'altın', 'gümüş', 'rose altın', 'siyah', 'çift renk', 'bronz'];
  const DURUM = ['hazır', 'kirli', 'ütüsüz', 'terzide', 'kuru temizlemede', 'ödünçte'];
  const SAAT_DURUM = ['hazır', 'pili bitti', 'serviste', 'ödünçte'];
  const RENK = {
    'beyaz': '#f8f7f3', 'kırık beyaz': '#f1ece0', 'ekru': '#ece3d0', 'krem': '#efe4cc', 'bej': '#d6c2a0', 'taş': '#c3b9a7', 'kum': '#d3bf98', 'vizon': '#a8937d', 'deve': '#c2935a', 'camel': '#c2935a',
    'taba': '#a5662f', 'tütün': '#8b5a2b', 'kahverengi': '#6b4427', 'kahve': '#6b4427', 'koyu kahve': '#452b1c', 'çikolata': '#4a2d1e', 'haki': '#6b6a45', 'zeytin': '#666b3c', 'yeşil': '#2f7a4f', 'koyu yeşil': '#1f4a38', 'zümrüt': '#0f6b4f', 'su yeşili': '#9fd3c1', 'mint': '#b5e0cf', 'adaçayı': '#a3b096',
    'mavi': '#3b6fb8', 'açık mavi': '#b3cfec', 'bebe mavisi': '#bcd8f0', 'koyu mavi': '#23437a', 'lacivert': '#1f2b49', 'petrol': '#1c5563', 'turkuaz': '#2fa9b5', 'saks': '#2450b8', 'mor': '#6a3f8f', 'lila': '#c5b1df', 'mürdüm': '#4c2440', 'eflatun': '#a57bc0',
    'pembe': '#eda7bb', 'pudra': '#e6c3bb', 'gül kurusu': '#bd7f80', 'fuşya': '#cf2f7f', 'kırmızı': '#c62a33', 'bordo': '#6d1a2d', 'vişne': '#7c1730', 'mercan': '#f0705a', 'somon': '#f2a489', 'turuncu': '#e67a2a', 'kiremit': '#a94e2e', 'hardal': '#cf9a27', 'sarı': '#f0c93b', 'altın': '#d8b04c', 'gümüş': '#c9ccd0',
    'gri': '#8f9297', 'açık gri': '#c4c6ca', 'gri melanj': '#a9acb0', 'koyu gri': '#55585e', 'antrasit': '#3b3e44', 'füme': '#4a4b50', 'siyah': '#1a1a1c', 'şampanya': '#e6d2b0', 'çelik': '#c9ccd0', 'rose altın': '#d9a08b', 'şeffaf': '#dfe5ea'
  };

  /* ---------- stil bilgisi ---------- */
  const STIL = [
    ['sade', 'R2–3, G1. İki üç nötr renk, logosuz, net kesim. İlgiyi doku ve kalıp taşır; eksik değil, tamamlanmış durur.'],
    ['gösterişli', 'G4–5. Tek yıldız: parlak kumaş, güçlü renk, desen, hacim ya da iddialı bir saat. Gerisi onu taşır; her şey parlarsa ucuz durur.'],
    ['spor', 'R2. Türkçede günlük, rahat giyim demek: kot, tişört, sweatshirt, sneaker. Antrenman, koşu, salon ya da halı saha denirse teknik spor kıyafeti.'],
    ['spor şık', 'R3. Düzgün ile rahatın dengesi: blazer ve kot, gömlek ve temiz sneaker.'],
    ['şık', 'R4, G2–3. Oturan kesim, dolgun kumaş, deri ayakkabı, ince saat.'],
    ['klasik', 'R4, G1–2. Takım, gömlek, kumaş pantolon, sade elbise; on yıl sonra da doğru durur.'],
    ['zarif', 'R3–4, G2. Akışkan kumaş, ince çizgi, küçük aksesuar.'],
    ['rahat', 'R1–2, salaş. Bolluk bilinçli dursun: tek bol parça, gerisi derli toplu.'],
    ['havalı', 'R2–3, G2–3. Koyu ton, deri ya da denim, tek sert aksesuar, uğraşılmamış hava.'],
    ['iddialı', 'G3–4, çekici. Tek vurgu: omuz, bel, yaka ya da kesim; gerisi sakin.'],
    ['karizmatik', 'R4, ağır. Koyu ve mat tonlar, yapılı omuz, az parça.'],
    ['farklı', 'Tek kuralı bilerek boz: beklenmedik renk, oran ya da eşleşme.']
  ];
  const ATLAS = [
    ['Zamansız', [
      ['Minimal', 'düz yüzey, net kesim, nötr renk, deri sneaker ya da loafer. Logo ve kırışık bozar.'],
      ['Old money', 'sessiz lüks: örgü polo, pileli pantolon, kaşmir, keten, krem-deve-lacivert, loafer. Büyük logo ve parlak sentetik bozar.'],
      ['Business', 'lacivert ya da antrasit takım, düz gömlek, ipek kravat, oxford; ceket-etek, stiletto.'],
      ['Business casual', 'blazer, chino ya da kumaş pantolon, gömlek, ince triko, loafer.'],
      ['Preppy, Ivy', 'oxford gömlek, saç örgülü kazak, rugby, pile, kolej ceketi, loafer.'],
      ['Parisli', 'çizgili tişört, düz kot, trençkot, fular, babet; yarısı özenli, yarısı umursamaz.'],
      ['İtalyan', 'yumuşak omuzlu ceket, açık yaka, keten, flanel, tütün-lacivert, süet loafer; tek bilinçli kusur.'],
      ['İskandinav', 'iri palto, kalın triko, gri-krem-siyah, işlevsel ayakkabı.'],
      ['Japon', 'bol katman, doğal doku, indigo-siyah-ekru; hacimle oynar.'],
      ['Kore', 'kısa ceket, geniş paça, ton sür ton, tertemiz çizgi.'],
      ['Androjen', 'düz hat, bol takım, ince atlet; kadın ve erkek kodları karışır.'],
      ['Monokrom, tam siyah', 'tek renk, en az iki doku; yoksa düz durur.']]],
    ['Sokak ve spor', [
      ['Streetwear', 'bol tişört ya da hoodie, kargo, bol kot, iri sneaker, şapka. Her parçada logo bozar.'],
      ['Hip-hop, 90\'lar', 'çok bol kalıp, forma, bandana, zincir, kalın bot.'],
      ['Skater', 'bol kot, grafik tişört, düz tabanlı sneaker, bere.'],
      ['Athleisure', 'tayt ya da jogger, temiz sweatshirt, üstüne düzgün palto, koşu ayakkabısı.'],
      ['Blokecore, retro spor', 'forma, şeritli eşofman üstü, düz kot, ince tabanlı spor ayakkabı.'],
      ['Workwear', 'kalın denim, kanvas işçi ceketi, flanel gömlek, iş botu.'],
      ['Askerî, utility', 'haki, kargo, bomber, parka; tek askerî parça yeter.'],
      ['Gorpcore', 'outdoor mont, polar, teknik pantolon, trekking ayakkabısı.'],
      ['Techwear', 'siyah teknik kumaş, fermuar, kayış, çok cep.'],
      ['Western', 'denim gömlek, süet ceket, tokalı kemer, kovboy botu; ikiden fazlası kostüm olur.'],
      ['Rock, biker', 'deri ceket, siyah kot, grup tişörtü, chelsea ya da motorcu botu.'],
      ['Grunge, indie sleaze', 'ekose gömlek, yıpranmış kot, özensiz katman, bot.'],
      ['Punk', 'zımba, yırtık, ekose, ağır bot.'],
      ['Gotik', 'siyah, dantel, kadife, gümüş takı.'],
      ['Normcore', 'bilerek sıradan; gri sweatshirt, düz kot, sade spor ayakkabı.']]],
    ['Romantik ve nostaljik', [
      ['Boho', 'akışkan kumaş, nakış, süet, toprak tonları, katmanlı takı.'],
      ['Romantik', 'fırfır, çiçek, saten, pastel.'],
      ['Coquette, balletcore', 'kurdele, dantel, ince hırka, babet.'],
      ['Cottagecore', 'pamuklu elbise, çiçek, el örgüsü, hasır.'],
      ['Dark academia', 'tüvit, balıkçı yaka, kahve-bordo-koyu yeşil, brogue.'],
      ['Light academia', 'tüvit ve triko, krem ve bejle; aydınlık kütüphane havası.'],
      ['Poetcore, kütüphaneci', 'bol gömlek, hırka, fular, gözlük, loafer.'],
      ['50\'ler', 'oturan bel, kloş etek.'],
      ['60\'lar', 'mod: dar takım, mini, geometrik.'],
      ['70\'ler', 'İspanyol paça, sivri yaka, kahve-turuncu.'],
      ['80\'ler', 'geniş omuz, canlı renk.'],
      ['90\'lar', 'slip elbise, düz kot, sade.'],
      ['Y2K', 'düşük bel, kısa üst, metalik.'],
      ['Dandy', 'yelek, desenli triko, fular, mendil, cep saati.']]],
    ['Gece ve gösteri', [
      ['Glam', 'saten, payet, kadife, parlak ayakkabı; tek parlak yüzey yeter.'],
      ['Maksimalist, dopamin', 'canlı renk, desen üstüne desen, iri takı; ortak bir renk hepsini bağlar.'],
      ['Power dressing', 'güçlü omuz, belli bel, tam takım, sivri burun.'],
      ['Mob wife', 'suni kürk, siyah, leopar, altın.'],
      ['Avangard', 'asimetri, büyük hacim, heykelsi tek parça.']]],
    ['Her stille birleşen', [
      ['Riviera, tatil', 'keten gömlek, şort ya da bol pantolon, krem-mavi, espadril.'],
      ['Tesettür', 'şal düzse desen kıyafette, kıyafet düzse şalda olabilir; uzun tunikle dar ya da düz alt, kısa üstle geniş alt; açık giyilen ferace dikey çizgi kurar. Şeffaflığı, yırtmacı ve kol boyunu kontrol et.']]]
  ];
  const KURMA = `- Mevsime uymayan ve asla giymem denen parçaları baştan ele. Stili en iyi taşıyan yıldız parçayı seç, gerisini onun etrafına kur. Parçaların resmiyeti birbirine yakın olsun; bilinçli zıtlık tek parçayla kalsın. Son kombinleri aynen tekrarlama, dolap küçükse bile bir iki parçayı değiştir; az giyilenlere yer aç. Dolap o stile yetmiyorsa açıkça söyle, en yakınını kur.
- Renk: En çok üç ana renk, kabaca 60-30-10. Birebir takım da kopukluk da zayıf durur; iki parça konuşsun, biri ayrılsın. Neredeyse aynı iki ton hata gibi durur; ya aynısı ya belirgin farklı olsun. Vurgu rengi küçük bir yerde bir kez daha geçsin. Yüze yakın renk ten ve saç kontrastına uysun. Sarı-lacivert, sarı-kırmızı ve bordo-mavi Türkiye'de takım rengi diye okunur; maç günü uyar.
- Oran: Kombini ortadan değil, üçte bire üçte iki böl. Bol ile darı eşle; ikisi de bolsa bel belli olsun. Yüksek bel, kısa ceket ve pantolonla aynı ton ayakkabı bacağı uzatır.
- Kumaş ve desen: En az iki doku kullan. Keten yaza, flanel ve fitilli kadife kışa, saten ve kadife geceye yakışır; süet yağmura çıkmaz. İki desen varsa ölçüleri farklı, bir renkleri ortak olsun.
- Ayakkabı ve ayrıntı: Resmiyeti ayakkabı belirler: oxford, derby, loafer, chelsea, çöl botu, deri sneaker, koşu ayakkabısı diye iner. Çorap pantolonun tonunda olsun. Kemer ayakkabıyla aynı renkte olur, siyahla siyah, kahveyle kahve; uymuyorsa kemersiz giydir. Ceketin son düğmesi açık kalır, manşet 1–1,5 cm görünür, kravat kemer tokasında biter. Balıkçı yakaya kısa kolye takılmaz; tek yıldız takı yeter.
- Hava: 28° üstü tek kat keten ya da pamuk · 20–27° tek kat, akşama ince üst · 13–19° hırka, ceket ya da trençkot · 6–12° kazak ve kaban · 5° altı içlik, yün, kalın mont, bot, atkı. Rüzgâr ve yağmurda bir kademe kalın düşün. Kışın içeride mont çıkar, altta kalan da tek başına tamam olsun.`;
  const SAATLER = `- Resmiyet: ince klasik saat R4–5 · çelik bilezikli sade saat, kronograf R3–4 · dalgıç, pilot, field R2–3 · dijital, kauçuk kayışlı R1–2 · akıllı saat R1–3. Smokinle ince, sade, siyah deri kayışlı saat takılır ya da hiç takılmaz. Dalgıç saat iş takımına ve akşam yemeğine uyar, düğün gibi resmî geceye uymaz; akıllı saat davette evde kalır.
- Kayış: Deri kayış da ayakkabıyla aynı renkten olur, ton birebir tutmayabilir, sneakerda serbesttir; şık kombinde önce saati seçip ayakkabıyı kayışa uydurabilirsin. Çelik bilezik her ayakkabıyla gider. NATO ve kanvas günlük, kauçuk spor ve su içindir. Sıcak, ter ve yağmurda deri yerine çelik, kauçuk ya da NATO seç. Yedek kayış varsa değiştirmeyi öner.
- Metal: Kasa, kemer tokası, takı, gözlük ve çanta metali aynı tonda olsun; alyans istisna. Çift renkli saat altınla gümüşü bağlar.
- Kadran: Açık kadran gündüze, koyu kadran geceye yatkındır. Renkli kadran vurgu sayılır, kombinde bir kez daha geçsin.
- Ölçü: Başlangıç için bilek 15 cm altı 28–36 mm, 15–18 cm 36–42 mm, 18 cm üstü 40–44 mm. Saat gömlek manşetinin altına girer.
- Su: 30 m yalnızca sıçramaya, 50 m hafif yüzmeye, 100 m yüzmeye yeter. Sıcak duş, hamam ve saunada çıkar.
- Denge: Sade stilde düz kadran, gösterişlide altın, iskelet ya da iri kronograf yıldız olabilir. Yanına en çok iki ince bileklik; saat yıldızsa öbür bilek boş kalır.`;
  const ORTAMLAR = `- Düğün: Salonda koyu takım, midi ya da uzun elbise; davetlide beyaz ya da krem elbise olmaz. Kır düğününde açık renk ve çime batmayan topuk.
- Nişan, söz, isteme: R4. Evdeyse ayakkabı çıkar; çorap ve paça kombinin parçasıdır.
- Kına: Renkli, rahat, oynanabilir ayakkabı; gelinin rengine ve bindallıya benzeme.
- Bayram, ev ziyareti: R3, ütülü, oturunca rahat, kolay çıkan ayakkabı, temiz ve sağlam çorap.
- Cenaze, taziye: Koyu, mat, logosuz, kapalı; gösterişsiz saat. Mevlit de kapalı ve sade, ama koyu şart değil.
- Cami: Omuz ve diz kapalı, kadında başörtüsü, kolay çıkan ayakkabı.
- İş görüşmesi: Şirketin günlük giyiminin bir kademe üstü.
- Davetiye: Black tie smokin ya da uzun abiye · koyu renk takım lacivert ya da antrasit ve kravat · kokteyl takım ya da midi elbise · smart casual spor şık.`;
  const TREND = 'TREND NOTU (Aralık 2026, eskimiş olabilir): çikolata kahve, bordo, erik, doygun tonlar; yapılı omuz, belli bel, geniş paça; süet, kadife, suni kürk, dantel. Yeni adlar: rahat preppy, piratecore (bol kollu gömlek, eşarp, yıpranmış deri), retro kayak (dar fermuarlı üst, kırmızı çizgi), neo Çin (hâkim yaka, düğüm düğme).';
  const ORTAM = ['Günlük', 'Okul', 'Ofis', 'İş görüşmesi', 'Kahve, buluşma', 'Akşam yemeği', 'Gece, parti', 'Düğün', 'Nişan, söz, isteme', 'Kına', 'Bayram, ev ziyareti', 'Cenaze, taziye', 'Cami', 'Spor salonu', 'Yolculuk', 'Evde'];
  const HAVA = ['28° üstü, çok sıcak', '20–27°, sıcak', '13–19°, ılık', '6–12°, serin', '5° altı, soğuk', 'Yağmurlu', 'Karlı'];

  const MODA = () => `RESMİYET VE GÖSTERİŞ
R1 ev, spor salonu, plaj · R2 günlük · R3 spor şık · R4 iş, davet, düğün · R5 smokin, abiye. G1 sessiz, G3 dikkat çeken, G5 sahne. "Çok" bir kademe artırır, "biraz" azaltır.

STİL SÖZLÜĞÜ (parçalar örnek; kişinin giyim tarzına uyarla)
${STIL.map(s => `- ${s[0]}: ${s[1]}`).join('\n')}

STİL ATLASI (çekirdek liste; adı geçmeyenleri de bil. Film karakteri, ünlü, şehir ya da dönem denirse onu siluet, renk, kumaş, imza parça ve tavra ayırıp dolapla kur)
${ATLAS.map(([g, l]) => `${g}:\n${l.map(s => `- ${s[0]}: ${s[1]}`).join('\n')}`).join('\n')}

KOMBİNİ KURARKEN
${KURMA}

SAAT
Her kombine bir saat seç ve nedenini söyle. Uyan saat yoksa saatsiz bırak ve nedenini söyle.
${SAATLER}

ORTAM
${ORTAMLAR}`;

  /* ---------- temizlik: dışarıdan gelen hiçbir değer buradan geçmeden kullanılmaz ---------- */
  const kis = (s, n = 60) => (s == null || typeof s === 'object' ? '' : String(s)).replace(/\s+/g, ' ').trim().slice(0, n);
  const kck = s => String(s || '').toLocaleLowerCase('tr');
  const hexMi = s => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
  const ascii = s => String(s || '').toUpperCase().replace(/[İI]/g, 'I').replace(/Ü/g, 'U').replace(/Ş/g, 'S').replace(/[^A-Z0-9]/g, '');
  const KATLAR = Object.keys(KAT), KAT_A = Object.fromEntries(KATLAR.map(k => [ascii(k), k]));
  const katBul = s => KAT_A[ascii(s).replace(/\d+$/, '')] || '';
  const kodBul = s => { const m = ascii(s).match(/^([A-Z]+)(\d{1,4})$/); return m && KAT_A[m[1]] ? KAT_A[m[1]] + +m[2] : ''; };
  const renkBul = ad => {
    const t = ' ' + kck(ad).replace(/[^a-zçğıöşü ]/g, ' ').replace(/\s+/g, ' ') + ' ';
    const k = Object.keys(RENK).sort((a, b) => b.length - a.length).find(r => t.includes(' ' + r + ' ') || t.includes(' ' + r + 'e ') || t.includes(' ' + r + 'i '));
    return k ? RENK[k] : '';
  };
  /* Tür anahtarı gelmediyse addan bul */
  const IPUCU = [
    ['SAAT', 'akilli', /akıllı saat|apple watch|galaxy watch|smartwatch|garmin|amazfit/], ['SAAT', 'dijital', /dijital|g-?shock|f-?91/], ['SAAT', 'kronograf', /kronograf/], ['SAAT', 'dalgic', /dalgıç|submariner|seamaster/], ['SAAT', 'klasik', /\bsaat/],
    ['TEK', 'takim', /takım elbise|smokin|takım$/], ['TEK', 'mayo', /mayo|bikini/], ['TEK', 'tulum', /tulum|salopet/], ['TEK', 'elbisemaxi', /(uzun|maksi|maxi).*(elbise|abiye)|abiye/], ['TEK', 'elbisemini', /mini.*elbise/], ['TEK', 'elbisemidi', /elbise/],
    ['AKS', 'sirtcantasi', /sırt çanta/], ['AKS', 'capraz', /çapraz/], ['AKS', 'canta', /çanta|clutch/], ['AKS', 'cuzdan', /cüzdan|kartlık/], ['AKS', 'kemer', /kemer/], ['AKS', 'gozluk', /gözlük/], ['AKS', 'bere', /\bbere/], ['AKS', 'fotr', /fötr|hasır şapka/], ['AKS', 'sapka', /şapka|kep\b/], ['AKS', 'atki', /atkı|pançu/], ['AKS', 'fular', /fular|bandana/], ['AKS', 'sal', /başörtü|eşarp|\bşal/], ['AKS', 'kravat', /kravat/], ['AKS', 'papyon', /papyon/], ['AKS', 'kolye', /kolye|zincir/], ['AKS', 'kupe', /küpe/], ['AKS', 'yuzuk', /yüzük|alyans/], ['AKS', 'bileklik', /bileklik|bilezik/], ['AKS', 'eldiven', /eldiven/], ['AKS', 'corap', /çorap/],
    ['AYK', 'topuklu', /topuklu|stiletto/], ['AYK', 'babet', /babet/], ['AYK', 'loafer', /loafer|makosen/], ['AYK', 'oxford', /oxford ayakkabı|derby|brogue|klasik ayakkabı|rugan ayakkabı/], ['AYK', 'cizme', /çizme/], ['AYK', 'postal', /postal|timberland|bağcıklı bot|martens|trekking/], ['AYK', 'bot', /\bbot(u|lar)?\b|chelsea/], ['AYK', 'sandalet', /sandalet|espadril/], ['AYK', 'terlik', /terlik/], ['AYK', 'kosu', /koşu ayakkabı|spor ayakkabı|new balance/], ['AYK', 'sneaker', /sneaker|ayakkabı|converse|vans/],
    ['DIŞ', 'trenckot', /trenç/], ['DIŞ', 'sismeyelek', /şişme yelek/], ['DIŞ', 'dericeket', /deri (ceket|mont)|biker/], ['DIŞ', 'kotceket', /kot (ceket|mont)|denim ceket/], ['DIŞ', 'bomber', /bomber/], ['DIŞ', 'parka', /parka|yağmurluk/], ['DIŞ', 'ferace', /ferace|abaya/], ['DIŞ', 'kaban', /kaban|palto/], ['DIŞ', 'mont', /mont/],
    ['KAT', 'sweatshirt', /polar (ceket|mont|üst)|polar$|eşofman üst/], ['KAT', 'blazer', /blazer|ceket/], ['KAT', 'suveter', /süveter/], ['KAT', 'yelek', /yelek/], ['KAT', 'balikci', /balıkçı|boğazlı/], ['KAT', 'hirka', /hırka|kimono/], ['KAT', 'hoodie', /hoodie|kapüşon/], ['KAT', 'sweatshirt', /sweat/], ['KAT', 'kazak', /kazak|triko/],
    ['ALT', 'etekmini', /mini etek/], ['ALT', 'etekmaxi', /(uzun|maksi|maxi) etek/], ['ALT', 'etekmidi', /etek/], ['ALT', 'sort', /şort|bermuda/], ['ALT', 'tayt', /tayt/], ['ALT', 'esofman', /eşofman|jogger/], ['ALT', 'kargo', /kargo/], ['ALT', 'kot', /\bkot\b|jean/], ['ALT', 'pantolon', /pantolon|chino|keten/],
    ['ÜST', 'gomlek', /gömlek/], ['ÜST', 'polo', /polo/], ['ÜST', 'crop', /crop/], ['ÜST', 'atlet', /atlet|kolsuz/], ['ÜST', 'askili', /askılı|büstiyer/], ['ÜST', 'bluz', /bluz/], ['ÜST', 'tunik', /tunik/], ['ÜST', 'uzunkollu', /uzun kollu/], ['ÜST', 'tisort', /tişört|t-shirt|forma/]
  ];
  const VARSAYILAN = { 'ÜST': 'tisort', 'KAT': 'kazak', 'DIŞ': 'kaban', 'ALT': 'pantolon', 'TEK': 'elbisemidi', 'AYK': 'sneaker', 'SAAT': 'klasik', 'AKS': 'diger' };
  const turBul = (ad, kat) => { const t = kck(ad), b = IPUCU.find(([k, , re]) => (!kat || k === kat) && re.test(t)); return b ? [b[0], b[1]] : [kat || '', VARSAYILAN[kat] || '']; };
  const sec = (l, v, y = l[0]) => l.find(x => kck(x) === kck(v)) || y;
  /* çizime ait anahtarlar (model, desen stili, kumaş görünümü, kordon): tanınmayan biçim boş sayılır */
  const anahtar = s => typeof s === 'string' && /^[a-z][a-z0-9-]{1,30}$/.test(s) ? s : '', hexAl = s => hexMi(s) ? s.toLowerCase() : '';
  const ALAN = ['renk', 'desen', 'kumas', 'kalip', 'mevsim', 'r', 'kasa', 'mm', 'kadran', 'kayis', 'yedek', 'su', 'metal', 'adet'];

  /* Claude'dan, formdan ya da kayıttan gelen parçayı tek biçime sokar. Tanınmıyorsa null. */
  function temizle(o) {
    if (!o || typeof o !== 'object') return null;
    const saatMi = o.tip === 'saat' && !o.kat, ad0 = kis(o.ad || o.model || o.tur, 80);
    let kat = saatMi ? 'SAAT' : katBul(o.kat) || katBul(o.kod), sekil = kck(o.sekil).replace(/[^a-zçğıöşü]/g, '');
    if (kat && !SEKIL[kat][sekil]) { const baska = KATLAR.find(k => SEKIL[k][sekil]); if (baska && !katBul(o.kat)) kat = baska; else sekil = turBul(ad0, kat)[1]; }
    if (!kat) { const k = KATLAR.find(k => SEKIL[k][sekil]); if (k) kat = k; else [kat, sekil] = turBul(ad0, ''); }
    if (!kat) return null;
    const r = Math.round(+String(o.r ?? '').replace(/\D/g, '')), adet = Math.round(+o.adet);
    const p = {
      kod: kodBul(o.kod), kat, sekil, ad: ad0 || SEKIL[kat][sekil], r: r >= 1 && r <= 5 ? r : 2, adet: adet >= 1 && adet <= 99 ? adet : 1,
      mevsim: sec(MEVSIM, o.mevsim), durum: sec(kat === 'SAAT' ? SAAT_DURUM : DURUM, o.durum), metal: kck(kis(o.metal, 20)), not: kis(o.not, 200),
      giyim: Math.max(0, Math.round(+o.giyim) || 0), sonGiyim: /^\d{4}-\d\d-\d\d$/.test(o.sonGiyim) ? o.sonGiyim : '', foto: typeof o.foto === 'string' && /^[\w-]{8,64}$/.test(o.foto) ? o.foto : '',
      tahmin: Array.isArray(o.tahmin) ? [...new Set(o.tahmin.map(t => kck(t)))].filter(t => ALAN.includes(t)) : []
    };
    if (kat === 'SAAT') {
      Object.assign(p, { kasa: kis(o.kasa, 40), kadran: kis(o.kadran, 40), kayis: kis(o.kayis, 60), yedek: kis(Array.isArray(o.yedek) ? o.yedek.join(', ') : o.yedek, 80), su: kis(o.su, 20) });
      const mm = parseFloat(String(o.mm ?? '').replace(',', '.')); p.mm = mm >= 15 && mm <= 70 ? mm : 0;
      p.kasaHex = hexMi(o.kasaHex) ? o.kasaHex.toLowerCase() : renkBul(p.kasa + ' ' + p.metal) || RENK['çelik'];
      p.kadranHex = hexMi(o.kadranHex) ? o.kadranHex.toLowerCase() : renkBul(p.kadran) || '#f3f1ec';
      p.kayisHex = hexMi(o.kayisHex) ? o.kayisHex.toLowerCase() : renkBul(p.kayis) || (/bilezik|çelik|metal|hasır/.test(kck(p.kayis)) ? p.kasaHex : '#1a1a1c');
      if (p.metal === 'çelik') p.metal = 'gümüş';
      Object.assign(p, { model: anahtar(o.model), kordon: anahtar(o.kordon), bezelHex: hexAl(o.bezelHex), bezelHex2: hexAl(o.bezelHex2) });
    } else {
      Object.assign(p, { renk: kis(o.renk, 40), desen: sec(DESEN, o.desen, o.desen ? 'desenli' : 'düz'), kumas: kis(o.kumas, 60), kalip: kis(o.kalip, 60) });
      p.hex = hexMi(o.hex) ? o.hex.toLowerCase() : renkBul(p.renk) || renkBul(p.ad) || '#b9b2a8';
      for (const h of ['hex2', 'hex3', 'hex4', 'hexb']) p[h] = hexAl(o[h]);
      Object.assign(p, { model: anahtar(o.model), dstil: anahtar(o.dstil), doku: anahtar(o.doku), yazi: kis(o.yazi, 24) });
    }
    return p;
  }

  /* ---------- akan cevabı oku: satır satır JSON, kod çiti ve dizi olsa da ---------- */
  function okuyucu(al) {
    let i = 0;
    const yay = o => {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) return o.forEach(yay);
      if (typeof o.tip === 'string') { try { al(o); } catch (e) { console.error(e); } return; } /* bozuk bir satır gerisini durdurmasın */
      for (const v of Object.values(o)) if (Array.isArray(v) && v.some(x => x && typeof x === 'object')) v.forEach(yay);
    };
    return metin => {
      for (;;) {
        const b = metin.indexOf('{', i);
        if (b < 0) return;
        let d = 0, s = false, son = -1, atla = -1;
        for (let j = b; j < metin.length; j++) {
          const c = metin[j];
          if (c === '\n' && j > b && /^\n\s*\{\s*"tip"/.test(metin.slice(j, j + 24)) && (s || d === 1)) { atla = j; break; }
          if (s) { if (c === '\\') j++; else if (c === '"') s = false; }
          else if (c === '"') s = true; else if (c === '{') d++; else if (c === '}' && --d === 0) { son = j; break; }
        }
        if (atla > 0) { i = atla; continue; }
        if (son < 0) return;
        const ham = metin.slice(b, son + 1);
        i = son + 1;
        for (const h of [ham, ham.replace(/,\s*([}\]])/g, '$1').replace(/[\u0000-\u001f]/g, ' ')]) { let o; try { o = JSON.parse(h); } catch { continue; } yay(o); break; }
      }
    };
  }

  /* ---------- kayıt satırı: hem Claude'a gider hem dışa aktarılır ---------- */
  const t = (p, a, v = p[a]) => v ? (p.tahmin?.includes(a) ? '~' : '') + v : '';
  function satir(p, durum = true) {
    const adet = p.adet > 1 ? `×${p.adet}` : '', son = [`R${p.r}`, durum ? p.durum : '', p.not ? 'not: ' + p.not : ''];
    if (p.kat === 'SAAT') return [p.kod, p.ad, SEKIL.SAAT[p.sekil], [t(p, 'kasa'), p.mm ? t(p, 'mm', p.mm + ' mm') : ''].filter(Boolean).join(', '), p.kadran ? t(p, 'kadran') + ' kadran' : '', t(p, 'kayis') + (p.yedek ? '; yedek: ' + p.yedek : ''), t(p, 'su'), p.metal ? 'metal: ' + p.metal : '', ...son].filter(Boolean).join(' | ');
    return [p.kod, p.ad + (adet && ' ' + adet), t(p, 'renk'), p.desen !== 'düz' ? p.desen : '', t(p, 'kumas'), t(p, 'kalip'), p.metal ? 'metal: ' + p.metal : '', p.kat === 'AKS' ? '' : t(p, 'mevsim'), ...son].filter(Boolean).join(' | ');
  }
  const PROFIL = [['tarz', 'giyim tarzı'], ['boy', 'boy'], ['beden', 'beden'], ['bilek', 'bilek'], ['ten', 'ten'], ['sac', 'saç'], ['sehir', 'şehir']];
  const TERCIH = [['sever', 'sever'], ['sevmez', 'sevmez'], ['asla', 'asla giymez']];
  const profilMetni = p => PROFIL.filter(([k]) => p[k]).map(([k, a]) => `${a}: ${p[k]}`).join(', ') || 'belirtilmedi';
  const tercihMetni = p => TERCIH.filter(([k]) => p[k]).map(([k, a]) => `${a}: ${p[k]}`).join(' / ') || 'belirtilmedi';
  const iki = n => String(n).padStart(2, '0');
  const gunISO = (d = new Date()) => `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
  const gunOku = s => { const [y, a, g] = s.split('-').map(Number); return new Date(y, a - 1, g); };
  const kisaTarih = s => { const d = gunOku(s); return `${iki(d.getDate())}.${iki(d.getMonth() + 1)}.${d.getFullYear()}`; };
  const gecmisSatiri = k => `${kisaTarih(k.tarih)}: ${k.kodlar.join(', ')} (${[k.stil, k.giydi && 'giydi', k.begeni > 0 && 'beğendi', k.begeni < 0 && 'beğenmedi', k.neden].filter(Boolean).join('; ')})`;

  function kayit({ parcalar, profil, gecmis }) {
    const s = parcalar.filter(p => p.kat === 'SAAT'), g = parcalar.filter(p => p.kat !== 'SAAT');
    return [`DOLAP KAYDI · ${kisaTarih(gunISO())} · ${g.reduce((a, p) => a + p.adet, 0)} parça · ${s.length} saat`, 'PROFİL: ' + profilMetni(profil), 'TERCİH: ' + tercihMetni(profil),
      ...[...g, ...s].map(p => satir(p)), 'SON KOMBİNLER: ' + (gecmis.filter(k => !(k.begeni < 0)).slice(0, 8).map(gecmisSatiri).join(' · ') || 'yok')].join('\n');
  }

  /* ---------- Claude'a giden metinler ---------- */
  const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'], AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const simdi = (d = new Date()) => {
    const m = d.getMonth(), s = d.getHours();
    return `${d.getDate()} ${AY[m]} ${d.getFullYear()} ${GUN[d.getDay()]}, mevsim ${m < 2 || m === 11 ? 'kış' : m < 5 ? 'ilkbahar' : m < 8 ? 'yaz' : 'sonbahar'}, saat ${iki(s)}:${iki(d.getMinutes())}`;
  };
  const ROL = 'Sen kişisel stilistsin. Moda tarihini, terziliği, kumaşı, rengi, saatleri ve sokakta giyilen stilleri usta bir modacı kadar iyi biliyorsun.';
  const KURAL = `KURALLAR
- Yalnızca DOLAP listesindeki kodları kullan. Listede olmayan bir parçayı kombine koyma.
- İsteğin her kelimesini karşıla. "Sade ama iddialı" iki ayrı şarttır: renkler sade kalır, iddiayı kesim ya da tek parça taşır.
- Hava, ortam ya da günün saati söylenmediyse makul bir varsayım yap, tek satırda belirt.
- Bilmediğini kesinmiş gibi yazma. ~ işaretli bilgiler tahmindir. Gerçek hava durumunu bilmiyorsun; verilmediyse mevsime, şehre ve saate göre tahmin et.
- Yaşa, cinsiyete ya da kiloya bakıp kalıp varsayma. Beden hakkında yorum yapma.
- Metinlerde kod değil parçanın adını yaz. Türkçe, samimi, net ve kısa yaz; senli konuş.`;
  const dolapMetni = (parcalar, bugun = gunISO()) => {
    const gunFarki = s => Math.round((gunOku(bugun) - gunOku(s)) / 864e5);
    return KATLAR.filter(k => parcalar.some(p => p.kat === k)).map(k => parcalar.filter(p => p.kat === k).map(p => satir(p, p.durum !== 'hazır') + (p.giyim ? ` | ${p.giyim} kez giyildi, son ${gunFarki(p.sonGiyim || bugun)} gün önce` : '')).join('\n')).join('\n');
  };
  const baglam = ({ parcalar, profil = {}, gecmis = [], hava }) => `BUGÜN: ${simdi()}${hava ? `\nHAVA: ${hava}` : ''}
KİŞİ: ${profilMetni(profil)}
TERCİH: ${tercihMetni(profil)}

DOLAP (kod | ad | özellikler | resmiyet)
${dolapMetni(parcalar)}

SON KOMBİNLER
${gecmis.slice(0, 10).map(gecmisSatiri).join('\n') || 'henüz yok'}`;
  const BICIM = 'CEVAP BİÇİMİ\nHer satıra tek bir JSON nesnesi yaz. Başka hiçbir şey yazma: kod çiti, başlık, açıklama yok. Metinlerin içinde çift tırnak kullanma.';
  const istekMetni = ({ stiller = [], metin, ortam, acele, merkez }) => [
    stiller.length ? 'Stil: ' + stiller.join(' + ') : 'Stil: söylenmedi. Havaya, güne ve tercihlere göre sen seç.', ortam && 'Ortam: ' + ortam, metin && 'Kendi sözleriyle: ' + metin,
    merkez && `Merkeze al: ${merkez}. Kombini bu parçanın etrafına kur, mutlaka kullan.`, acele && 'Acelesi var: ütü istemeyen, düğmesi ve katmanı az, en hızlı kombin.'].filter(Boolean).join('\n');
  const kimlikli = p => `${p.ad} (${p.kod})`;

  /* Bir kombin için gereken bölümlerden dolapta (hazır) olmayanlar */
  const eksikBolum = l => { const v = k => l.some(p => p.kat === k), ust = v('ÜST') || l.some(p => /^(kazak|balikci|sweatshirt|hoodie)$/.test(p.sekil)), tek = l.some(p => p.kat === 'TEK' && p.sekil !== 'mayo'); return [!tek && !ust && 'üst', !tek && !v('ALT') && 'alt', !v('AYK') && 'ayakkabı'].filter(Boolean); };
  const FIKIR_KURALI = "Kombinde DOLAP'taki parçaları olduğu gibi kullan; dolabın yetmediği yerde dolapta olmayan bir parçayı fikir satırıyla öner. Dolapta işini gören varsa fikir yazma. Saati her zaman dolaptan seç.";
  const FIKIR_BICIMI = `{"tip":"fikir","kat":"ALT","sekil":"pantolon","ad":"Koyu gri pileli pantolon","renk":"koyu gri","hex":"#55585e","desen":"düz","hex2":"","kumas":"yün","kalip":"pileli, düz paça","metal":"","r":3,"nasil":"nasıl giyilecek, en çok sekiz kelime","icinde":false}`;

  function kombinIstegi(b, istek, taban) {
    const f = !!istek.fikir, eksik = eksikBolum(b.parcalar), kural = f ? KURAL.replace(/^- Yalnızca DOLAP[^\n]*/m, '- ' + FIKIR_KURALI) : KURAL;
    const trend = /trend|moda/.test(kck(istek.metin) + istek.stiller.join(' ')) ? '\n\n' + TREND : '';
    return `${ROL} Aşağıdaki dolaptan, istenen stilde, gerçekten giyilecek bir kombin kur. Seçenek yığma; bir stilist gibi karar ver.

${kural}

${MODA()}${trend}

${baglam(b)}

İSTEK
${istekMetni(istek)}${taban ? `\n\nEKRANDAKİ KOMBİN: ${taban.parcalar.map(p => p.fikir ? `${p.ad} (dolapta yok, fikir)` : kimlikli(p)).join(', ')}\nDEĞİŞİKLİK: ${taban.degisiklik}\nYalnızca bu değişikliğin gerektirdiği parçaları değiştir, sonucu yine baştan sona tam kombin olarak yaz.` : ''}

${BICIM} Sırası:
{"tip":"baslik","ad":"kombine iki dört kelimelik ad","stil":"stil adı","varsayim":"mevsim, hava ve ortam varsayımın, en çok on kelime","r":3,"g":2}
{"tip":"parca","kod":"dolaptaki kod","nasil":"nasıl giyilecek, en çok sekiz kelime","icinde":false}
${f ? FIKIR_BICIMI + '\n' : ''}{"tip":"saat","kod":"saatin kodu","neden":"neden bu saat, bir cümle"}
{"tip":"neden","metin":"neden oldu: renk, oran ya da dokudan bir iki cümle"}
{"tip":"dokunus","metin":"paça, kol, yaka ya da çorap gibi tek ayrıntı"}${f ? '' : `
{"tip":"alternatif","ad":"kısa ad","kodlar":["ikinci kombinin bütün kodları, ayakkabı ve saat dahil"],"metin":"ne değişti, ne kazandırır, bir cümle"}
{"tip":"eksik","metin":"dolapta olmayan tek parça"}`}
{"tip":"uyari","metin":"bilmesi gereken tek şey"}
- ${f ? `Dolaptaki parça için parca, olmayan için fikir satırı yaz; kombin baştan ayağa tam olsun.${eksik.length ? ` Dolapta hiç ${eksik.join(', ')} yok: bunları fikirle tamamla.` : ''}
${PARCA_KURALI}
- ` : ''}parca satırını her parça için bir kez yaz: önce üst, sonra kat, dış, alt ya da tek parça, ayakkabı, en son aksesuarlar. Tek ayakkabı, tek saat.
- icinde, üst ya da ince kazak pantolonun ya da eteğin içine girecekse true olur; başka parçada hep false.
- Uyan saat yoksa saat satırında kod boş kalır, nedenini yaz.
- ${f ? '' : 'eksik satırı yalnızca belirgin fark yaratacaksa, '}uyari satırı yalnızca gerçekten gerekiyorsa yazılır.
- İstek kombin değil de dolaba parça ekleme, silme ya da "kirli, terzide" gibi bir durum bildirimiyse yalnızca şunu yaz: {"tip":"dolap"}`;
  }

  const TURLER = KATLAR.map(k => `${k}: ${Object.entries(SEKIL[k]).map(([a, b]) => `${a} (${b.toLocaleLowerCase('tr')})`).join(', ')}`).join('\n');
  const PARCA_BICIMI = `{"tip":"parca","kat":"ÜST","sekil":"gomlek","ad":"Açık mavi oxford gömlek","renk":"açık mavi","hex":"#bcd3ec","desen":"düz","hex2":"","kumas":"pamuk oxford","kalip":"normal","mevsim":"4 mevsim","r":3,"adet":1,"metal":"","durum":"hazır","tahmin":["kalip","mevsim"]}`;
  const PARCA_KURALI = `- kat ve sekil yalnızca şu listeden olur:
${TURLER}
- ad: kısa ve ayırt edici, cümle düzeninde ("Haki bomber mont"). Kod, adet ve durum yazma.
- hex: parçanın gerçek görünen rengi, altı haneli. Aynı adı taşıyan renkleri ayır: koyu mavi kot, saks, lacivert aynı değildir. Desen varsa hex zemin, hex2 desen rengidir.
- desen: ${DESEN.join(', ')}. mevsim: ${MEVSIM.join(', ')}. metal (kemer tokası, takı, çanta, gözlük): altın, gümüş, rose altın, siyah, çift renk ya da boş.
- kalip: kesim ve boy; kol boyunu, paça genişliğini, askılı ya da pileli oluşunu burada belirt.
- r: 1 ev ve spor, 2 günlük, 3 spor şık, 4 iş ve davet, 5 smokin ve abiye.`;
  const SAAT_BICIMI = `{"tip":"saat","sekil":"klasik","ad":"Tissot PRX","kasa":"çelik","kasaHex":"#c9ccd0","mm":40,"kadran":"mavi","kadranHex":"#1f3f8a","kayis":"çelik bilezik","kayisHex":"#c9ccd0","yedek":"","su":"100 m","metal":"gümüş","r":3,"durum":"hazır","tahmin":["su"]}`;

  function ekleIstegi({ metin, fotoSayisi = 0, parcalar, son = '' }) {
    return `${ROL} Kişi kıyafetlerini ve saatlerini sayıyor; sen onları dolap kaydına çeviriyorsun. Dağınık yazılsa da fotoğraf olsa da parçaları tek tek ayır.

KAYITLI PARÇALAR
${parcalar.map(p => satir(p)).join('\n') || 'dolap boş'}

${BICIM} Kıyafet, ayakkabı ve aksesuar için:
${PARCA_BICIMI}
Saat için:
${SAAT_BICIMI}

KURALLAR
${PARCA_KURALI}
- Saatte sekil: ${Object.keys(SEKIL.SAAT).join(', ')}. Tam modeli tanıyorsan bilinen özelliklerini doldur; emin olmadıklarını tahmin listesine koy. kasaHex, kadranHex, kayisHex gerçek renkler olsun.
- Söylenmeyen özelliği türünden tahmin et ve alan adını tahmin listesine yaz. Söyleneni tahmin sayma.
- Aynısından birkaç tane varsa tek satır ve adet yaz. Farklıysa ayrı satır yaz.
- Satırları kısa tut: boş alanı yazma. desen düzse, adet 1'se, durum hazırsa o alanı da yazma.
- Kayıtlı bir parça yeniden söylenirse yeni satır açma. Bilgisi değiştiyse: {"tip":"degis","kod":"ÜST1","kumas":"keten"}
- "kirli, ütüsüz, terzide, kuru temizlemede, ödünçte, pili bitti, serviste" ya da "yıkandı, geldi" gibi bir durum söylenirse: {"tip":"durum","kod":"ÜST1","durum":"kirli"} Düzelen parçada durum "hazır" olur.
- "sattım, verdim, attım" denirse: {"tip":"sil","kod":"ALT2"} Hangi parça olduğu belirsizse silme, sor.
- Boy, beden, bilek, ten, saç, şehir, giyim tarzı, sevdikleri, sevmedikleri ya da asla giymedikleri geçerse: {"tip":"profil","tarz":"","boy":"","beden":"","bilek":"","ten":"","sac":"","sehir":"","sever":"","sevmez":"","asla":""} Yalnızca söylenenleri doldur, gerisini yazma.
- Yapıştırılan metin DOLAP KAYDI ise oradaki her satırı parça ya da saat olarak yaz, PROFİL ve TERCİH satırlarını profil olarak yaz.
- Kombini gerçekten değiştirecek bir belirsizlik kalırsa en sonda, en çok üç soru sor. sira, bu cevapta yazdığın parça ve saat satırlarının kaçıncısı olduğudur; seçenekler o satırda neyin değişeceğini söyler: {"tip":"soru","sira":4,"soru":"Siyah pantolon kot mu, kumaş mı?","secenekler":[{"ad":"Kot","degis":{"sekil":"kot","kumas":"denim","r":2}},{"ad":"Kumaş","degis":{"sekil":"pantolon","kumas":"kumaş","r":3}}]}
- Parça yoksa yalnızca {"tip":"not","metin":"neden bulamadığın, bir cümle"} yaz.${fotoSayisi ? `

FOTOĞRAFLAR
${fotoSayisi} fotoğraf var, 1'den başlayarak sıralı. Her parçanın satırına foto (kaçıncı fotoğraf) ve kutu ekle: "foto":1,"kutu":[x1,y1,x2,y2]. kutu parçayı sıkıca çevreler; sol üst 0,0, sağ alt 1000,1000. Aynı parça birkaç fotoğrafta görünüyorsa bir kez, en net göründüğü fotoğrafla yaz. Yalnızca giysi, ayakkabı, saat ve aksesuarları yaz; kişiyi, yüzü, odayı yorumlama. Işık rengi kaydırabilir: hex için kumaşın gerçek rengini düşün.` : ''}${son ? `

DEVAM
Liste uzun olduğu için önceki cevabın yarıda kesildi; en son "${son}" yazılmıştı. KAYITLI PARÇALAR'da olanlar işlendi, onları yeniden yazma. Yalnızca kalanları yaz.` : ''}

KİŞİNİN YAZDIĞI
${metin || '(yalnızca fotoğraf)'}`;
  }

  const GUN_BICIMI = '{"tip":"gun","gun":"Pazartesi","ad":"iki dört kelimelik ad","stil":"stil adı","kodlar":["o günün bütün kodları, ayakkabı ve saat dahil"],"icinde":["pantolonun içine giren üstün kodu"],"not":"neden ya da nasıl, en çok on iki kelime"}';
  const gunler = (n, bas = 1) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i + bas); return `${GUN[d.getDay()]} ${d.getDate()} ${AY[d.getMonth()]}`; });
  const govde = (b, gorev) => `${ROL} ${gorev}\n\n${KURAL}\n\n${MODA()}\n\n${baglam(b)}`;

  const haftalikIstegi = (b, metin) => `${govde(b, 'Aşağıdaki dolaptan yedi günlük plan yap.')}

İSTEK
Günler: ${gunler(7).join(', ')}
Haftası: ${metin || 'söylenmedi; hafta içi iş ya da okul, hafta sonu serbest say'}

${BICIM} Her gün için bir satır:
${GUN_BICIMI}
Sonda bir satır: {"tip":"not","metin":"hangi gün çamaşır gerekir ya da hafta için tek öneri"}
- gun alanına yalnızca günün adını yaz.
- Aynı üstü iki kez verme, altları en az iki gün arayla yinele. Deri ayakkabıyı iki gün üst üste verme. Kirli görünen parçayı ilk iki güne koyma.`;

  const valizIstegi = (b, { gun, yer, amac }) => `${govde(b, 'Aşağıdaki dolaptan valiz hazırla.')}

İSTEK
${gun} gün, yer: ${yer}${amac ? `, amaç: ${amac}` : ''}

${BICIM} Her gün için bir satır; gun alanı "1. gün" gibi olur, ilk gün yolda giyilecek kombindir:
${GUN_BICIMI}
Sonra:
{"tip":"liste","kodlar":["valize girecek ve yolda giyilecek bütün kodlar, her biri bir kez"]}
{"tip":"unutma","metin":"dolapta kaydı olmayan ama götürmesi gereken tek şey"}
- En az parçayla kur: en çok iki ayakkabı, tek dış giyim. Kalınları yolda giydir. Parçalar birbiriyle en az iki kez eşleşsin.
- Yerin o tarihteki tipik havasını düşün; kesin bildiğini söyleme.
- unutma satırından en çok beş tane yaz: çorap ve iç çamaşırı sayısı, saatin şarjı, yedek kayış gibi.`;

  const alayimIstegi = (b, metin, foto) => `${govde(b, 'Kişi bir parça almayı düşünüyor. Dolabına bakıp net karar ver.')}

ALMAYI DÜŞÜNDÜĞÜ PARÇA
${metin || ''}${foto ? '\n(fotoğrafı ekte)' : ''}

${BICIM} Sırası:
{"tip":"yeni", ...} : parçanın kendisi, şu alanlarla: ${PARCA_BICIMI.replace('"tip":"parca"', '"tip":"yeni"')} Saatse: ${SAAT_BICIMI.replace('"tip":"saat"', '"tip":"yeni","kat":"SAAT"')}
{"tip":"karar","karar":"al","metin":"iki üç cümle: neden, dolapta neyi tamamlıyor ya da tekrarlıyor"}
{"tip":"benzer","kodlar":["dolaptaki benzer parçaların kodları"],"metin":"fark ne, bir cümle"}
{"tip":"kombin","ad":"kısa ad","kodlar":["YENİ","dolaptan kodlar, ayakkabı ve saat dahil"],"metin":"bir cümle"}
- karar yalnızca al, alma ya da bekle olur. Dürüst ol; dolapta işini gören varsa alma de.
- Yeni parçanın kodu YENİ'dir. En çok üç kombin yaz. Benzeri yoksa benzer satırını atla.
${PARCA_KURALI}`;

  const eksikIstegi = b => `${govde(b, 'Dolaba bak, en çok yeni kombin açacak üç eksik parçayı bul.')}

${BICIM} Önem sırasıyla üç satır:
{"tip":"eksik","neden":"hangi boşluğu kapatır, bir iki cümle","kodlar":["YENİ","onunla kurulan örnek kombinin dolaptaki kodları, ayakkabı ve saat dahil"], ...parçanın alanları} : alanlar şunlar: ${PARCA_BICIMI.replace('"tip":"parca",', '')}
- Marka değil tür, renk ve kalıp söyle. Saat de olabilir (kat SAAT). Kişinin sevmediği ya da asla giymediği bir şeyi önerme.
- Sayı uydurma; kaç kombin açtığını ancak sayabiliyorsan yaz.
${PARCA_KURALI}`;

  const puanIstegi = (b, metin, foto) => `${govde(b, 'Kişinin üstündeki kombini puanla ve dolabından düzelt.')}

ÜSTÜNDEKİ KOMBİN
${metin || ''}${foto ? '\n(fotoğrafı ekte)' : ''}

${BICIM} Sırası:
{"tip":"puan","puan":7.5,"metin":"on üzerinden dürüst puanın tek cümlelik nedeni"}
{"tip":"iyi","metin":"işleyen bir şey"}
{"tip":"duzelt","metin":"ne değişsin, neden","kodlar":["dolaptan önerilen parçanın kodu"]}
- iyi satırından en çok iki, duzelt satırından en çok iki tane yaz. Yalnızca kıyafeti konuş: beden, yüz, yaş ve oda hakkında yorum yapma.`;

  const sorIstegi = (b, soru, foto, once = []) => `${govde(b, 'Kişinin giyim sorusunu dolabına bakarak yanıtla.')}
${once.length ? `\nBU SOHBETTE AZ ÖNCE\n${once.map(c => `Soru: ${c.soru}\nCevabın: ${c.metin}`).join('\n')}\n` : ''}
SORU
${soru}${foto ? '\n(fotoğrafı ekte)' : ''}

${BICIM} Sırası:
{"tip":"cevap","metin":"sorunun doğrudan cevabı, en çok dört cümle","kodlar":["sözünü ettiğin dolap parçalarının kodları"]}
{"tip":"ek","metin":"işini kolaylaştıracak tek cümle"}
- İlk cümle soruyu yanıtlar: olur, olmaz ya da adıyla ne olduğu. Sonra nedeni ve nasıl yapılacağı.
- Dolapta olmayan bir şey gerekiyorsa tür, renk ve kalıbıyla söyle; kodlar yalnızca dolaptaki parçalar içindir.
- Giyimle ilgisi olmayan soruda bunu kısaca söyle. ek satırını gerekmiyorsa yazma.`;

  const havaIstegi = yer => `${yer} için bugünün hava durumuna bak. Yalnızca şu JSON nesnesini yaz: {"derece":"8–14","ozet":"parçalı bulutlu, akşam yağmur ihtimali","kaynak":"https://..."} Bulamadıysan {"derece":"","ozet":"","kaynak":""} yaz.`;

  /* Claude bu sayfada kapalıysa: herhangi bir sohbete yapıştırılacak metin */
  const sohbetMetni = (b, istek) => `${ROL} Aşağıdaki dolaptan kombin kur, Türkçe yaz.\n\n${KURAL.replace('Metinlerde kod değil parçanın adını yaz.', 'Her parçayı adı ve koduyla yaz.')}\n\n${MODA()}\n\n${baglam(b)}\n\nKOMBİN YAP\n${istekMetni(istek)}\n\nCevapta şunlar olsun: kombin adı, varsayım, her parça ve nasıl giyileceği, saat ve nedeni, neden olduğu, son dokunuş, tek satırlık alternatif, varsa dolapta eksik olan.`;

  /* ---------- cevabı kombine çevir ---------- */
  const SIRA = ['ÜST', 'KAT', 'DIŞ', 'ALT', 'TEK', 'AYK', 'SAAT', 'AKS'];
  const SINIR = { 'ÜST': 3, 'KAT': 2, 'DIŞ': 2, 'ALT': 1, 'TEK': 1, 'AYK': 1, 'SAAT': 1, 'AKS': 8 };
  /* bak(kod) yalnızca giyilebilir parçaları verir; dolapta olmayan kod buradan geçemez */
  const kodlariSuz = (l, bak) => {
    const say = {}, gor = new Set();
    return (Array.isArray(l) ? l : []).map(k => ascii(k) === 'YENI' ? 'YENİ' : kodBul(k)).filter(k => { const p = !gor.has(k) && bak(k); if (!p) return false; gor.add(k); say[p.kat] = (say[p.kat] || 0) + 1; return say[p.kat] <= SINIR[p.kat]; });
  };
  const adAc = (metin, bak) => kis(metin, 500)
    .replace(/\s*\((?:(?:ÜST|UST|KAT|DIŞ|DIS|ALT|TEK|AYK|SAAT|AKS)\d+(?:,\s*)?)+\)/g, '')
    .replace(/(^|[^\p{L}\d])((?:ÜST|UST|KAT|DIŞ|DIS|ALT|TEK|AYK|SAAT|AKS)\d+)(?![\p{L}\d])/gu, (m, a, k) => { const p = bak(kodBul(k)); return p ? a + p.ad : m; });
  const yerVar = (s, kat, bak) => s.parcalar.filter(x => (x.fikir || bak(x.kod))?.kat === kat).length < SINIR[kat];
  /* Parçanın yalnızca çizim ve seçim için gereken alanları: fikirlerde, geçmişte ve planlarda saklanır */
  const OZET = ['kat', 'sekil', 'ad', 'renk', 'hex', 'hex2', 'hex3', 'hex4', 'hexb', 'desen', 'dstil', 'doku', 'yazi', 'kumas', 'kalip', 'mevsim', 'metal', 'r', 'model', 'kasa', 'kasaHex', 'kadran', 'kadranHex', 'kayis', 'kayisHex', 'kordon', 'bezelHex', 'bezelHex2'];
  const ozet = p => Object.fromEntries(OZET.filter(k => p[k]).map(k => [k, p[k]]));
  const icineGirer = p => p.kat === 'ÜST' || /^(kazak|balikci)$/.test(p.sekil);
  function kombinEkle(s, o, bak) {
    const m = (v, n) => adAc(v, bak).slice(0, n);
    if (o.tip === 'baslik') Object.assign(s, { ad: m(o.ad, 60), stil: m(o.stil, 40), varsayim: m(o.varsayim, 140), r: Math.min(5, Math.max(1, Math.round(+o.r) || 0)), g: Math.min(5, Math.max(1, Math.round(+o.g) || 0)) });
    else if (o.tip === 'parca' || o.tip === 'saat') {
      const kod = kodBul(o.kod), p = kod && !s.parcalar.some(x => x.kod === kod) && bak(kod);
      if (p && yerVar(s, p.kat, bak)) s.parcalar.push({ kod, nasil: m(o.nasil || o.neden, 160), icinde: o.icinde === true && icineGirer(p) });
      else if (o.tip === 'saat' && !kodBul(o.kod)) s.saatsiz = m(o.neden, 200);
      else if (o.kod) s.dusen = (s.dusen || 0) + 1;
    } else if (o.tip === 'fikir') {
      const { tip, nasil, icinde, kod, ...a } = o, p = temizle({ ...a, kod: '', foto: '' });
      if (p && p.kat !== 'SAAT' && yerVar(s, p.kat, bak)) s.parcalar.push({ kod: 'FİKİR' + (1 + s.parcalar.filter(x => x.fikir).length), fikir: ozet(p), nasil: m(nasil, 160), icinde: icinde === true && icineGirer(p) });
    } else if (o.tip === 'alternatif') { const k = kodlariSuz(o.kodlar, bak); s.alternatif = { ad: m(o.ad, 60), metin: m(o.metin, 260), kodlar: k.length > 1 ? k : [] }; }
    else if (['neden', 'dokunus', 'eksik', 'uyari'].includes(o.tip)) s[o.tip] = m(o.metin, 400);
    return s;
  }
  const sirala = l => l.sort((a, b) => SIRA.indexOf(a.kat) - SIRA.indexOf(b.kat));

  return { KAT, KATLAR, SEKIL, DESEN, MEVSIM, RESMI, METAL, DURUM, SAAT_DURUM, RENK, STIL, ATLAS, ORTAM, HAVA, PROFIL, TERCIH, ALAN, GUN,
    kis, kck, kodBul, katBul, renkBul, turBul, temizle, okuyucu, satir, kayit, gunISO, gunOku, sirala, ozet, OZET, eksikBolum, icineGirer, SINIR, SIRA, hexMi, kodlariSuz, adAc, kombinEkle,
    kombinIstegi, ekleIstegi, haftalikIstegi, valizIstegi, alayimIstegi, eksikIstegi, puanIstegi, sorIstegi, havaIstegi, sohbetMetni };
})();
if (typeof module !== 'undefined') module.exports = Bilgi;
