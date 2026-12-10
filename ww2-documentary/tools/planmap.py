#!/usr/bin/env python3
"""Episode map for 02-series-plan.md: emits the Turkish markdown table, totals, word budgets,
and checks month coverage (Sep 1939–Sep 1945), lengths (62–88, total <= 3480) and 2–4 events."""
import sys

E = []
def ep(n, act, cover, stretch, en, tr, events, focal, q, hook, s):
    E.append(dict(n=n, act=act, cover=cover, stretch=stretch, en=en, tr=tr, events=events,
                  focal=focal, q=q, hook=hook, s=s))

P, I, II, III, IV, V = "Ön söz", "I", "II", "III", "IV", "V"
ep(1, P, "bg", "Kasım 1917 – Ocak 1924 (arka plan)", "Armistice, and a proposal to remove Stalin", "Mütareke ve Stalin’in görevden alınması önerisi",
   ["Bolşevikler iktidarı alıyor (7 Kasım 1917); 11 Kasım 1918 ateşkesi ve savaşın dört liderinin o gün nerede olduğu",
    "Versay Antlaşması (28 Haziran 1919)",
    "Stalin genel sekreter (Nisan 1922); Sovyetler Birliği'nin kuruluşu (30 Aralık 1922); Lenin'in \"Kongreye Mektup\"u ve 4 Ocak 1923 tarihli eki",
    "Türkiye Cumhuriyeti'nin ilanı (29 Ekim 1923); Lenin'in ölümü (21 Ocak 1924)"],
   "Lenin", "Lenin’in adını taşıyan bir mektubun önerdiği gibi Stalin genel sekreterlikten alınacak mı?",
   "Compiègne ormanındaki vagon (ARŞİV); tarih damgası \"11 Kasım 1918\"; saat motifi: ateşkes 11.00'de başlıyor", 78)
ep(2, P, "bg", "Şubat 1924 – Ocak 1933 (arka plan)", "Hitler appointed chancellor", "Hitler şansölye atanıyor",
   ["Hitler'in darbe davası ve Landsberg (1924)",
    "Stalin rakiplerini saf dışı bırakıyor (1927'den)",
    "1929 çöküşü, Büyük Buhran ve Japonya'nın Mançurya'yı işgali (1931)",
    "Sovyet kıtlığı (1932–33); Hitler'in şansölye atanması (30 Ocak 1933)"],
   "Hitler", "1924’te vatana ihanetten mahkûm edilen bir adam, 1933’te nasıl Almanya’nın şansölyesi oluyor?",
   "Berlin, 30 Ocak 1933: o akşamın gazete manşeti (BELGE, kamera hareketiyle; Karar 2'den adı konmuş sapma: o güne ait kataloglu film bulunamadı); açılış dönemin ileri bir anından", 76)
ep(3, P, "bg", "Şubat 1933 – Kasım 1938 (arka plan)", "Munich Agreement", "Münih Anlaşması",
   ["Diktatörlük ve Yahudilere karşı yasalar (Nürnberg Yasaları, 1935)",
    "Saldırganlar harekete geçiyor: Etiyopya, Ren bölgesi, Çin, Avusturya (1935–1938; tek harita)",
    "Münih (30 Eylül 1938)",
    "9–10 Kasım pogromu; Atatürk'ün ölümü (10 Kasım) ve İnönü (11 Kasım 1938)"],
   "Neville Chamberlain", "Barış tavizle satın alınabilir mi?",
   "Heston havaalanı, 30 Eylül 1938: elinde bir kâğıtla Chamberlain (arşiv filmi)", 80)
ep(4, P, "bg", "Aralık 1938 – Ağustos 1939 (arka plan)", "Nazi–Soviet Pact", "Molotov-Ribbentrop Paktı",
   ["Prag'ın işgali ve Polonya'ya İngiliz güvencesi (Mart 1939); İngiltere ile Türkiye'nin ortak bildirisi (12 Mayıs)",
    "Einstein'ın Roosevelt'e yazdığı mektup (2 Ağustos 1939 tarihli; Roosevelt'e ekimde ulaştı)",
    "Sovyet-Alman saldırmazlık paktı ve gizli protokol (23 Ağustos)",
    "Gleiwitz düzmecesi (31 Ağustos)"],
   "Stalin (ve Molotov)", "İki düşman neden anlaşma imzalar?",
   "Moskova, 23 Ağustos 1939 gecesi: imza masası (arşiv fotoğrafı)", 77)

ep(5, I, "1939-09", "Eylül 1939", "Germany invades Poland", "Almanya Polonya'ya saldırıyor",
   ["1 Eylül sabahı saldırı (Westerplatte, 04.45 sularında) ve Hitler'in \"5.45\" sözü",
    "3 Eylül: İngiltere ve Fransa savaş ilan ediyor; Churchill Amiralliğe dönüyor",
    "17 Eylül: Sovyet işgali",
    "Varşova'nın teslimi (27–28 Eylül)"],
   "Hitler", "İngiltere ve Fransa Polonya için savaşacak mı?",
   "Westerplatte, 1 Eylül 1939: denizden açılan ateş (arşiv filmi); tarih damgası \"1 Eylül 1939 · 04.45 sularında\" (çekim günü katalogdan doğrulanacak)", 80)
ep(6, I, "1939-10..1939-12", "Ekim – Aralık 1939", "Phoney War and Winter War", "Tuhaf Savaş ve Kış Savaşı",
   ["İşgal altındaki Polonya'da terör",
    "Türkiye-İngiltere-Fransa antlaşması (19 Ekim)",
    "Georg Elser'in Hitler'e suikast girişimi (8 Kasım)",
    "Kış Savaşı başlıyor (30 Kasım)"],
   "Stalin", "Batı'da savaş gerçekten başladı mı?",
   "Karlı ormanda kayaklı Fin askerleri (arşiv filmi, Aralık 1939)", 76)
ep(7, I, "1940-01..1940-04", "Ocak – Nisan 1940", "Katyn and Norway", "Katyn ve Norveç",
   ["Katyn kararı (5 Mart)",
    "Kış Savaşı'nın sonu (13 Mart)",
    "Katyn infazları başlıyor (nisan başı); Danimarka ve Norveç işgal ediliyor (9 Nisan)"],
   "Stalin", "Kış bittiğinde savaş nereye yayılacak?",
   "5 Mart 1940 tarihli belge üzerinde kamera hareketi (BELGE)", 68)
ep(8, I, "1940-05", "Mayıs 1940", "Churchill becomes prime minister", "Churchill başbakan oluyor",
   ["10 Mayıs: Batı'ya saldırı ve Churchill'in başbakanlığı",
    "13 Mayıs: \"kan, emek, gözyaşı ve ter\" konuşması",
    "Sedan'da yarılma (13–15 Mayıs)",
    "Dunkirk tahliyesinin başlaması (26 Mayıs)"],
   "Winston Churchill", "Batı’daki muharebe kaybedilirse İngiltere savaşmayı sürdürecek mi?",
   "10 Mayıs 1940 sabahı Hollanda üzerinde Alman uçakları (arşiv filmi); manşet \"aynı gün iki başlangıç\"", 78)
ep(9, I, "1940-06", "Haziran 1940", "Fall of France", "Fransa'nın çöküşü",
   ["Dunkirk'ün sonu (4 Haziran)",
    "İtalya savaşa giriyor (10 Haziran); Paris (14 Haziran); Pétain ateşkes istiyor",
    "de Gaulle'ün radyo çağrısı (18 Haziran)",
    "Compiègne'de ateşkes, 1918'in vagonunda (22 Haziran)"],
   "Charles de Gaulle", "Fransa mütareke imzalayınca savaş biter mi?",
   "Compiègne, 21–22 Haziran 1940: aynı vagon (arşiv filmi); Bölüm 1'in açılışına cevap", 78)
ep(10, I, "1940-07..1940-10", "Temmuz – Ekim 1940", "Battle of Britain", "Britanya Muharebesi",
   ["Britanya Muharebesi (10 Temmuz'dan itibaren)",
    "Blitz başlıyor (7 Eylül)",
    "Üçlü Pakt (27 Eylül)",
    "Hendaye ve Montoire: Franco ve Pétain Hitler'le görüşüyor (23–24 Ekim); İtalya Yunanistan'a saldırıyor (28 Ekim)"],
   "Winston Churchill", "Almanya İngiltere'nin göklerine hâkim olabilecek mi?",
   "Londra semalarında uçak izleri (arşiv filmi, Eylül 1940)", 77)
ep(11, I, "1940-11..1941-03", "Kasım 1940 – Mart 1941", "Lend-Lease", "Ödünç Verme ve Kiralama Yasası",
   ["Roosevelt'in üçüncü seçimi (5 Kasım 1940)",
    "Barbarossa direktifi (18 Aralık 1940)",
    "\"Demokrasinin cephaneliği\" konuşması (29 Aralık 1940)",
    "Ödünç Verme ve Kiralama Yasası (11 Mart 1941)"],
   "Franklin D. Roosevelt", "Amerika savaşa girmeden İngiltere’ye malzeme sağlayabilir mi?",
   "Washington: masasında konuşmasını okuyan Roosevelt, haber filmi (ARŞİV, Universal Newsreel; damga “GÖSTERİM: 31 ARALIK 1940”); konuşmanın kendi tarihi 2. sahnede", 74)
ep(12, I, "1941-04..1941-05", "Nisan – Mayıs 1941", "Germany invades Yugoslavia, Greece and Crete", "Almanya Yugoslavya, Yunanistan ve Girit’i işgal ediyor",
   ["Yugoslavya ve Yunanistan'ın işgali (6 Nisan)",
    "Haile Selassie Addis Ababa'ya dönüyor (5 Mayıs)",
    "Girit'e hava indirmesi (20 Mayıs)",
    "Bismarck'ın batışı (27 Mayıs)"],
   "Haile Selassie", "Mihver her yerde kazanıyor mu?",
   "Girit, 20 Mayıs 1941: West Point haritasındaki paraşüt işaretleri adaya iniyor (HARİTA, hareketli; kataloglu film izlenemedi)", 72)

ep(13, II, "1941-06", "Haziran 1941", "Germany invades the Soviet Union", "Almanya Sovyetler Birliği'ne saldırıyor",
   ["Türkiye-Almanya dostluk antlaşması (18 Haziran)",
    "Barbarossa (22 Haziran)",
    "Molotov'un radyo konuşması (22 Haziran öğle)",
    "Einsatzgruppen cinayetlerinin başlaması"],
   "Stalin (ve Molotov)", "Sovyetler Birliği ilk darbeyi atlatabilecek mi?",
   "22 Haziran 1941 şafak: sınırda topçu ateşi (arşiv filmi)", 80)
ep(14, II, "1941-07..1941-08", "Temmuz – Ağustos 1941", "Atlantic Charter", "Atlantik Bildirisi",
   ["Stalin'in radyo konuşması (3 Temmuz)",
    "Smolensk muharebesi",
    "Roosevelt ve Churchill'in Atlantik Bildirisi (14 Ağustos)",
    "İran'ın İngiliz-Sovyet işgali (25 Ağustos)"],
   "Roosevelt ve Churchill", "Sovyetler Birliği'nin yanında kim duracak?",
   "Placentia Körfezi, Ağustos 1941: gemi güvertesinde iki lider (arşiv filmi)", 74)
ep(15, II, "1941-09", "Eylül 1941", "Leningrad, Kyiv and Babyn Yar", "Leningrad, Kiev ve Babi Yar",
   ["Leningrad kuşatmasının başlaması (8 Eylül)",
    "Kiev'in düşmesi (19 Eylül)",
    "Babi Yar katliamı (29–30 Eylül)"],
   "Dina Proniçeva (Babi Yar'dan sağ kurtulan tanık)", "Cephenin arkasında neler oluyor?",
   "Kiev, Eylül 1941: duvarlara asılan duyuru (BELGE; üretilmiş görüntü yok)", 76)
ep(16, II, "1941-10..1941-11", "Ekim – Kasım 1941", "Battle for Moscow", "Moskova Muharebesi",
   ["Tayfun Harekâtı, Jukov'un atanması ve Moskova'da panik (2–16 Ekim)",
    "Japonya'da Tojo başbakan (18 Ekim)",
    "Bletchley Park'ın dört şifre çözücüsü Churchill'e yazıyor: Turing ve \"ACTION THIS DAY\" (21–22 Ekim)",
    "Kızıl Meydan'da geçit (7 Kasım)"],
   "Georgi Jukov", "Moskova düşecek mi?",
   "Kızıl Meydan, 7 Kasım 1941: kar altında geçen birlikler (arşiv filmi)", 74)
ep(17, II, "1941-12", "Aralık 1941", "Pearl Harbor", "Pearl Harbor",
   ["Moskova önünde karşı taarruz (5 Aralık)",
    "Pearl Harbor (7 Aralık) ve Roosevelt'in Kongre konuşması (8 Aralık)",
    "Chełmno'da gazla öldürmelerin başlaması (8 Aralık)",
    "Almanya'nın ABD'ye savaş ilanı (11 Aralık)"],
   "Franklin D. Roosevelt", "Savaş artık bir dünya savaşı mı?",
   "7 Aralık 1941 sabahı Pearl Harbor'dan çıkan mesaj (BELGE, telgraf motifi)", 80)
ep(18, II, "1942-01..1942-02", "Ocak – Şubat 1942", "Wannsee and the Struma", "Wannsee ve Struma",
   ["Wannsee Konferansı (20 Ocak)",
    "Singapur'un düşmesi (15 Şubat)",
    "9066 sayılı kararname: Japon kökenli Amerikalılar (19 Şubat)",
    "Struma'nın batışı (24 Şubat)"],
   "David Stoliar (Struma'dan kurtulan tek kişi)", "Avrupa'nın Yahudilerine kaçacak yer kaldı mı?",
   "Wannsee'deki villa ve protokolün bir sayfası (ARŞİV, BELGE)", 76)
ep(19, II, "1942-03..1942-05", "Mart – Mayıs 1942", "Bataan and the Coral Sea", "Bataan ve Mercan Denizi",
   ["MacArthur Filipinler'den ayrılıyor (11 Mart)",
    "Bełżec'te öldürmelerin başlaması (17 Mart)",
    "Bataan'ın teslimi ve Doolittle akını (9 ve 18 Nisan)",
    "Mercan Denizi Muharebesi (4–8 Mayıs); Sobibór'da öldürmelerin başlaması (mayıs)"],
   "Douglas MacArthur", "Japonya'nın ilerleyişi durdurulabilir mi?",
   "18 Nisan 1942: uçak gemisinden kalkan bombardıman uçakları (arşiv filmi)", 72)
ep(20, II, "1942-06", "Haziran 1942", "Midway", "Midway",
   ["Midway Muharebesi (4–7 Haziran)",
    "Heydrich'in ölümü (4 Haziran) ve Lidice (10 Haziran)",
    "Anne Frank günlüğünü alıyor (12 Haziran)",
    "Tobruk'un düşmesi (21 Haziran)"],
   "Chester Nimitz (karşısında Yamamoto)", "Daha az uçak gemisiyle kazanılabilir mi?",
   "Midway, 4 Haziran 1942: uçak gemisi güvertesi (arşiv filmi)", 76)
ep(21, II, "1942-07..1942-08", "Temmuz – Ağustos 1942", "Toward Stalingrad", "Stalingrad'a doğru",
   ["Varşova'dan Treblinka'ya sürgünler (22 Temmuz'dan itibaren)",
    "227 sayılı emir (28 Temmuz)",
    "Janusz Korczak ve yetimhanesinin çocukları (ağustos başı)",
    "Guadalcanal çıkarması (7 Ağustos); Stalingrad'ın bombalanması (23 Ağustos)"],
   "Janusz Korczak", "Alman yaz taarruzu nerede duracak?",
   "Ağustos 1942: Don ve Volga arasında ilerleyen birlikler (arşiv filmi)", 74)
ep(22, II, "1942-09..1942-10", "Eylül – Ekim 1942", "Stalingrad and El Alamein", "Stalingrad ve El Alamein",
   ["Stalingrad'da şehir savaşı",
    "Guadalcanal'da süren çarpışmalar",
    "El Alamein'in başlaması (23 Ekim)"],
   "Vasili Çuykov ve Bernard Montgomery", "Mihver Volga'da ve Mısır'da durdurulabilecek mi?",
   "Stalingrad yıkıntıları, Ekim 1942 (arşiv filmi, insan bedeni görünmeyen plan)", 74)

ep(23, III, "1942-11..1942-12", "Kasım – Aralık 1942", "Encirclement at Stalingrad", "Stalingrad'da kuşatma",
   ["El Alamein zaferi ve Meşale Harekâtı (4–8 Kasım)",
    "Türkiye'de Varlık Vergisi (11 Kasım)",
    "Uranüs Harekâtı ve 6. Ordu'nun kuşatılması (19–23 Kasım)",
    "Müttefiklerin Yahudilerin imhasına dair ortak bildirisi (17 Aralık)"],
   "Georgi Jukov (ve Eisenhower)", "Savaşın yönü dönüyor mu?",
   "19 Kasım 1942: sisli bozkırda topçu ateşi (arşiv filmi)", 78)
ep(24, III, "1943-01..1943-02", "Ocak – Şubat 1943", "Stalingrad and the White Rose", "Stalingrad ve Beyaz Gül",
   ["Kazablanka ve \"kayıtsız şartsız teslim\" (24 Ocak)",
    "Adana'da Churchill ve İnönü (30–31 Ocak)",
    "Stalingrad'da teslim (31 Ocak–2 Şubat)",
    "Beyaz Gül'ün yakalanması (18 Şubat) ve Scholl kardeşlerin idamı (22 Şubat)"],
   "Sophie Scholl", "Almanya'nın içinden \"hayır\" diyen çıkacak mı?",
   "Münih Üniversitesi'nin iç avlusu, 18 Şubat 1943: düşen bildiriler (CANLANDIRMA, yüz yok)", 78)
ep(25, III, "1943-03..1943-05", "Mart – Mayıs 1943", "Warsaw Ghetto Uprising", "Varşova Gettosu Ayaklanması",
   ["Katyn mezarlarının duyurulması (13 Nisan)",
    "Yamamoto'nun uçağının düşürülmesi (18 Nisan)",
    "Varşova Gettosu Ayaklanması (19 Nisan–16 Mayıs)",
    "Mayıs 1943: Tunus'ta Mihver'in teslimi; Atlantik'te U-botların çekilmesi"],
   "Mordechai Anielewicz", "Gettoda kim direnecek?",
   "Varşova gettosunun haritası ve Anielewicz'in mektubu (HARİTA, BELGE; üretilmiş görüntü yok)", 76)
ep(26, III, "1943-06..1943-08", "Haziran – Ağustos 1943", "Kursk and the fall of Mussolini", "Kursk ve Mussolini'nin düşüşü",
   ["Kursk (5 Temmuz'dan itibaren)",
    "Sicilya çıkarması (10 Temmuz)",
    "Mussolini'nin devrilmesi (24–25 Temmuz)",
    "Hamburg bombardımanı (24 Temmuz – 3 Ağustos)"],
   "Benito Mussolini (düşüşü)", "İtalya savaştan çıkacak mı?",
   "Roma, Temmuz 1943: devrilme haberine çıkan kalabalık (arşiv filmi)", 76)
ep(27, III, "1943-09..1943-10", "Eylül – Ekim 1943", "Denmark's Jews rescued", "Danimarka Yahudilerinin kurtarılışı",
   ["İtalya'nın ateşkesi (8 Eylül) ve Alman işgali",
    "Danimarka Yahudilerinin İsveç'e kaçırılması (ekim başı)",
    "Himmler'in Posen konuşması (4 Ekim)",
    "Bengal kıtlığı (1943)"],
   "Georg Ferdinand Duckwitz", "Bir halk Yahudi komşularını kurtarabilir mi?",
   "Øresund'un haritası: geceleri İsveç'e geçen tekneler (HARİTA; üretilmiş görüntü yok)", 72)
ep(28, III, "1943-11..1943-12", "Kasım – Aralık 1943", "Tehran: the Big Three meet", "Tahran: Üç Büyükler buluşuyor",
   ["Kiev'in kurtarılması (6 Kasım)",
    "Kahire'de Roosevelt, Churchill ve Çan Kay-şek (22–26 Kasım)",
    "Tahran Konferansı (28 Kasım–1 Aralık)",
    "Kahire'de İnönü (4–6 Aralık)"],
   "Franklin D. Roosevelt", "Üç Büyükler ikinci cephede anlaşacak mı?",
   "Tahran, Kasım 1943: üç liderin oturduğu sundurma (arşiv filmi)", 76)
ep(29, III, "1944-01..1944-03", "Ocak – Mart 1944", "Leningrad's siege is lifted", "Leningrad kuşatması kalkıyor",
   ["Anzio çıkarması (22 Ocak)",
    "Leningrad kuşatmasının sonu (27 Ocak)",
    "Japonya'nın İmphal taarruzu (mart başı)",
    "Almanya'nın Macaristan'ı işgali (19 Mart)"],
   "Olga Berggolts (kuşatmanın radyo sesi)", "Kuşatma kaça mal oldu?",
   "Leningrad, 27 Ocak 1944: kutlama atışları (arşiv filmi)", 72)
ep(30, III, "1944-04..1944-05", "Nisan – Mayıs 1944", "Two prisoners escape Auschwitz", "Auschwitz'ten kaçış",
   ["Vrba ve Wetzler'in kaçışı ve raporu (nisan başı)",
    "Çin'de Japon Ichi-Go taarruzu (nisan ortasından itibaren)",
    "Türkiye Almanya'ya krom satışını durduruyor (nisan)",
    "Macar Yahudilerinin sürgünü (15 Mayıs'tan itibaren)"],
   "Rudolf Vrba ve Alfréd Wetzler", "Dünya, kaçan iki adamın raporunu dinleyecek mi?",
   "Auschwitz-Birkenau haritası ve raporun bir sayfası (HARİTA, BELGE; üretilmiş görüntü yok)", 74)

ep(31, IV, "1944-06a", "1–6 Haziran 1944", "D-Day", "D Günü: Normandiya çıkarması",
   ["Roma'nın kurtarılması (4 Haziran)",
    "Eisenhower'ın kararı ve başarısızlık ihtimaline yazdığı not (5 Haziran)",
    "Normandiya çıkarması (6 Haziran)"],
   "Dwight D. Eisenhower", "Çıkarma tutunabilecek mi?",
   "Eisenhower'ın el yazısı notu üzerinde kamera hareketi (BELGE)", 80)
ep(32, IV, "1944-06b", "7–30 Haziran 1944", "Operation Bagration", "Bagration Harekâtı",
   ["Londra'ya V-1'ler (13 Haziran)",
    "Saipan ve Filipin Denizi (15–20 Haziran)",
    "İmphal'in kurtarılması (22 Haziran)",
    "Bagration (22 Haziran'dan itibaren)"],
   "Konstantin Rokossovski", "Almanya iki cephede birden tutunabilir mi?",
   "Belarus, Haziran 1944: ilerleyen Sovyet birlikleri (arşiv filmi)", 74)
ep(33, IV, "1944-07", "Temmuz 1944", "Bomb plot against Hitler", "Hitler'e bombalı suikast girişimi",
   ["Minsk'in kurtarılması (3 Temmuz)",
    "20 Temmuz suikast girişimi",
    "Rodos Yahudilerinin sürgünü ve Selahattin Ülkümen (temmuz sonu)",
    "Majdanek'in kurtarılması (23–24 Temmuz)"],
   "Claus von Stauffenberg", "Almanlar Hitler'i kendileri durdurabilir mi?",
   "Kurt İni, 20 Temmuz 1944: yıkılmış toplantı barakası (arşiv fotoğrafı)", 76)
ep(34, IV, "1944-08", "Ağustos 1944", "Warsaw rises, Paris is freed", "Varşova ayaklanıyor, Paris kurtuluyor",
   ["Varşova Ayaklanması (1 Ağustos)",
    "Türkiye Almanya ile ilişkilerini kesiyor (2 Ağustos)",
    "Anne Frank'ın yakalanması (4 Ağustos)",
    "Romanya taraf değiştiriyor ve Paris kurtuluyor (23–25 Ağustos)"],
   "Anne Frank", "Yaz bittiğinde kim özgür olacak?",
   "Amsterdam, Prinsengracht 263: arka evin girişi (arşiv fotoğrafı; üretilmiş görüntü yok)", 78)
ep(35, IV, "1944-09..1944-10", "Eylül – Ekim 1944", "Arnhem, Belgrade and Leyte Gulf", "Arnhem, Belgrad ve Leyte Körfezi",
   ["Market Garden (17–25 Eylül)",
    "Varşova Ayaklanması'nın sonu (2 Ekim)",
    "Belgrad'ın kurtarılması ve Tito (20 Ekim)",
    "Leyte çıkarması ve Leyte Körfezi Muharebesi (20–26 Ekim)"],
   "Douglas MacArthur", "Savaş 1944'te bitecek mi?",
   "17 Eylül 1944: Hollanda üzerinde paraşütler (arşiv filmi)", 74)
ep(36, IV, "1944-11..1944-12", "Kasım – Aralık 1944", "Battle of the Bulge", "Ardennes Taarruzu",
   ["Roosevelt'in dördüncü seçimi (7 Kasım)",
    "Ardennes taarruzu (16 Aralık)",
    "Malmedy'de esir askerlerin öldürülmesi (17 Aralık)",
    "Bastogne'un kurtarılması (26 Aralık)"],
   "George S. Patton", "Almanya Müttefikleri hâlâ şaşırtabilir mi?",
   "Ardennes, Aralık 1944: karlı ormanda yürüyen birlikler (arşiv filmi, sembol görünmeyen plan)", 72)
ep(37, IV, "1945-01", "Ocak 1945", "Auschwitz liberated", "Auschwitz'in kurtarılışı",
   ["Vistül-Oder taarruzu (12 Ocak)",
    "Auschwitz'ten ölüm yürüyüşleri (ocak ortası)",
    "Auschwitz'in kurtarılması (27 Ocak)",
    "Wilhelm Gustloff'un batışı (30 Ocak)"],
   "Otto Frank", "Askerler kampta ne bulacak?",
   "Auschwitz, Ocak 1945: Sovyet kameramanlarının çektiği giriş (arşiv filmi; sonradan yeniden çekilmiş kısımlar etiketlenecek)", 78)
ep(38, IV, "1945-02", "Şubat 1945", "Yalta", "Yalta",
   ["Yalta Konferansı (4–11 Şubat)",
    "Dresden bombardımanı (13–15 Şubat)",
    "Iwo Jima (19 Şubat'tan itibaren) ve bayrak fotoğrafı (23 Şubat)",
    "Türkiye'nin Almanya ve Japonya'ya savaş ilanı (23 Şubat)"],
   "Stalin, Roosevelt ve Churchill", "Barışı kim şekillendirecek?",
   "Livadiya Sarayı avlusu, Şubat 1945: üç lider (arşiv filmi)", 78)
ep(39, IV, "1945-03", "Mart 1945", "Rhine crossings and the Tokyo raid", "Ren ve Tokyo bombardımanı",
   ["Remagen köprüsü (7 Mart)",
    "Tokyo yangın bombardımanı (9–10 Mart)",
    "Sovyetler Birliği'nin Türkiye ile 1925 antlaşmasını feshi (19 Mart)",
    "Ren'in geçilmesi (22–24 Mart)"],
   "Karl Timmermann (Remagen'de köprüyü ilk geçen subay)", "Almanya'nın son büyük doğal hattı tutacak mı?",
   "Remagen, 7 Mart 1945: ayakta kalan köprü (arşiv filmi)", 72)
ep(40, IV, "1945-04a", "1–15 Nisan 1945", "Roosevelt dies; Truman takes over", "Roosevelt ölüyor, Truman göreve geliyor",
   ["Okinawa çıkarması (1 Nisan)",
    "Buchenwald'ın kurtarılması (11 Nisan)",
    "Roosevelt'in ölümü ve Truman'ın yemini (12 Nisan)",
    "Bergen-Belsen'in kurtarılması (15 Nisan)"],
   "Roosevelt → Harry S. Truman", "Amerika'yı şimdi kim yönetecek?",
   "Warm Springs, Georgia, 12 Nisan 1945 (arşiv); açılış dönemin ileri bir anından", 78)
ep(41, IV, "1945-04b", "16–30 Nisan 1945", "Battle for Berlin", "Berlin Muharebesi",
   ["Berlin taarruzu (16 Nisan)",
    "Torgau'da buluşma ve San Francisco Konferansı (25 Nisan)",
    "Mussolini'nin öldürülmesi ve Dachau'nun kurtarılması (28–29 Nisan)",
    "Hitler'in intiharı (30 Nisan)"],
   "Hitler (sonu; yüceltmeden)", "Bir diktatörlük nasıl biter?",
   "Elbe kıyısı, 25 Nisan 1945: Amerikan ve Sovyet askerleri buluşuyor (arşiv; ertesi gün yeniden çekilmiş kareler ayıklanacak)", 78)

ep(42, V, "1945-05", "Mayıs 1945", "Germany surrenders", "Almanya teslim oluyor",
   ["Berlin'in teslimi (2 Mayıs)",
    "Prag ayaklanması (5 Mayıs)",
    "Reims (7 Mayıs) ve Karlshorst (8–9 Mayıs) imzaları",
    "Avrupa'da zafer: 8 Mayıs ve Moskova'da 9 Mayıs"],
   "Georgi Jukov", "Savaş neden iki kez bitiyor?",
   "Reims, 7 Mayıs 1945: okul binasında imza (arşiv filmi); tarih damgası \"02.41\"", 78)
ep(43, V, "1945-06..1945-07", "Haziran – Temmuz 1945", "Trinity and Potsdam", "Trinity ve Potsdam",
   ["Birleşmiş Milletler Şartı (26 Haziran)",
    "Trinity denemesi (16 Temmuz)",
    "Potsdam Konferansı (17 Temmuz'dan itibaren) ve Potsdam Bildirisi (26 Temmuz)",
    "Attlee başbakan (26 Temmuz)"],
   "Harry S. Truman (ve Oppenheimer)", "Truman bombayla ne yapacak?",
   "New Mexico, 16 Temmuz 1945, şafaktan önce: sığınak ve çöl (arşiv; zafer edasıyla mantar bulutu yok)", 76)
ep(44, V, "1945-08", "Ağustos 1945", "Hiroshima and Nagasaki", "Hiroşima ve Nagazaki",
   ["Hiroşima (6 Ağustos)",
    "Sovyetler Birliği'nin savaş ilanı ve Mançurya (8–9 Ağustos)",
    "Nagazaki (9 Ağustos)",
    "İmparator Hirohito'nun radyo yayını (15 Ağustos)"],
   "Hirohito (ve Truman)", "Japonya teslim olacak mı?",
   "Hiroşima Barış Anıtı Müzesi'nde 08.15'te durmuş bir saat (arşiv nesnesi); saat motifi", 80)
ep(45, V, "1945-09", "Eylül 1945", "Surrender on the USS Missouri", "USS Missouri'de teslim",
   ["USS Missouri'de teslim (2 Eylül)",
    "Hanoi'de Ho Şi Minh'in bağımsızlık bildirisi (2 Eylül)",
    "Çin'de Japon teslimi, Nankin (9 Eylül); Chongqing'de Mao ve Çan Kay-şek görüşmeleri",
    "Bilanço: altı yıl ve bir gün"],
   "Douglas MacArthur (ve imza masasındaki herkes)", "Altı yıl ve bir günün sonunda geriye ne kaldı?",
   "Tokyo Körfezi, 2 Eylül 1945: güvertede imza masası (arşiv filmi); Bölüm 1'in vagonuna cevap", 80)

# ---- checks ----
def months():
    y, m = 1939, 9
    while (y, m) <= (1945, 9):
        yield f"{y}-{m:02d}"
        m += 1
        if m == 13: y, m = y + 1, 1
cov = {}
err = []
for e in E:
    c = e["cover"]
    if c == "bg": continue
    if ".." in c:
        a, b = c.split("..")
        ms = [x for x in months() if a <= x <= b]
    else:
        ms = [c[:7]]
    for x in ms:
        cov.setdefault(x, []).append(e["n"])
allm = list(months())
for x in allm:
    eps = cov.get(x, [])
    if not eps: err.append(f"month {x} not covered")
    elif len(eps) > 1 and (len(eps) != 2 or eps[1] != eps[0] + 1):
        err.append(f"month {x} covered by non-consecutive {eps}")
order = [e["n"] for e in E]
if order != list(range(1, 46)): err.append("numbering")
for e in E:
    if not 62 <= e["s"] <= 88: err.append(f"ep{e['n']} length {e['s']}")
    if not 2 <= len(e["events"]) <= 4: err.append(f"ep{e['n']} has {len(e['events'])} events")
tot = sum(e["s"] for e in E)
if tot > 3480: err.append(f"total {tot} > 3480")
mode = sys.argv[1] if len(sys.argv) > 1 else "check"
if mode == "check":
    print(f"episodes {len(E)}; months {len(allm)} covered; total {tot} s = {tot//60}:{tot%60:02d}; "
          f"min {min(e['s'] for e in E)} max {max(e['s'] for e in E)}")
    print("ERRORS:" if err else "PLAN CHECK PASSED", *err, sep="\n")
elif mode == "table":
    acts = {P: "Ön söz: Bitmemiş Barış (Kasım 1917 – Ağustos 1939)",
            I: "I. perde: Avrupa'nın İşgali (Eylül 1939 – Mayıs 1941)",
            II: "II. perde: Savaş Dünyaya Yayılıyor (Haziran 1941 – Ekim 1942)",
            III: "III. perde: Dönüm (Kasım 1942 – Mayıs 1944)",
            IV: "IV. perde: Kurtuluş ve Yıkım (Haziran 1944 – Nisan 1945)",
            V: "V. perde: Son Yaz (Mayıs – Eylül 1945)"}
    cur = None; run = 0
    for e in E:
        if e["act"] != cur:
            cur = e["act"]
            print(f"\n#### {acts[cur]}\n")
            print("| # | Dönem | Başlık (EN / TR) | Olaylar | Odak kişi | Dramatik soru | Kanca (açılış) | Süre |")
            print("|---|---|---|---|---|---|---|---|")
        run += e["s"]
        ev = "<br>".join(f"{i+1}. {x}" for i, x in enumerate(e["events"]))
        print(f"| {e['n']} | {e['stretch']} | *{e['en']}* / {e['tr']} | {ev} | {e['focal']} | {e['q']} | {e['hook']} | {e['s']} sn |")
    print(f"\n**Toplam: {tot} saniye = {tot//60} dakika {tot%60:02d} saniye** (sınır 58:00; payımız {3480-tot} saniye; bir saatlik üst sınıra {3600-tot} saniye).")
elif mode == "acts":
    from collections import OrderedDict
    d = OrderedDict()
    for e in E:
        d.setdefault(e["act"], []).append(e)
    for a, es in d.items():
        t = sum(x["s"] for x in es)
        print(f"{a}: episodes {es[0]['n']}–{es[-1]['n']} ({len(es)}), {t} s = {t//60}:{t%60:02d}")
elif mode == "titles":
    for e in E:
        print(e["n"], len(e["en"]), len(e["tr"]), e["en"], "|", e["tr"])
elif mode == "budget":
    print("| Planlanan süre | İngilizce anlatım üst sınırı (140 kel/dk, %85) | Türkçe anlatım üst sınırı (115 kel/dk, %85) | Bölüm sayısı |")
    print("|---|---|---|---|")
    from collections import Counter
    c = Counter(e["s"] for e in E)
    for s in sorted(c):
        print(f"| {s} sn | {int(s*0.85*140/60)} kelime | {int(s*0.85*115/60)} kelime | {c[s]} |")
