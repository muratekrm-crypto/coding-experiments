/**
 * What people type when they look for a facility, in Turkish and English.
 *
 * Every phrase is stored already folded (lower-case, no diacritics), because
 * it is compared with a folded query: "Yürüyen Merdiven", "yuruyen merdiven"
 * and "YÜRÜYEN MERDİVEN" all become "yuruyen merdiven".
 */

export type Concept =
  | 'wc'
  | 'wc_accessible'
  | 'wc_family'
  | 'baby_care'
  | 'elevator'
  | 'escalator'
  | 'travelator'
  | 'stairs'
  | 'ramp'
  | 'entrance'
  | 'atm'
  | 'prayer'
  | 'parking'
  | 'parking_pay'
  | 'info'
  | 'first_aid'
  | 'pharmacy'
  | 'taxi'
  | 'bus'
  | 'metro'
  | 'play_area'
  | 'ev_charging'
  | 'aed'
  | 'lost_found'
  | 'stroller'
  | 'food_court'
  | 'emergency_exit'
  | 'food';

export const CONCEPT_SYNONYMS: Record<Concept, string[]> = {
  wc: ['wc', 'tuvalet', 'tuvaletler', 'lavabo', 'lavabolar', 'toilet', 'toilets', 'restroom', 'restrooms', 'bathroom', 'washroom'],
  wc_family: ['aile wc', 'aile tuvaleti', 'aile tuvalet', 'aile lavabosu', 'family toilet', 'family toilets', 'family restroom', 'family bathroom'],
  wc_accessible: ['engelli wc', 'engelli tuvaleti', 'engelli tuvalet', 'engelli lavabo', 'accessible toilet', 'accessible wc', 'disabled toilet', 'wheelchair toilet'],
  baby_care: ['bebek bakim odasi', 'bebek bakim', 'bebek odasi', 'alt degistirme', 'emzirme odasi', 'emzirme', 'baby care', 'baby changing', 'baby room', 'nursing room', 'mothers room'],
  elevator: ['asansor', 'asansorler', 'lift', 'lifts', 'elevator', 'elevators'],
  escalator: ['yuruyen merdiven', 'yuruyen merdivenler', 'escalator', 'escalators'],
  travelator: ['yuruyen bant', 'yuruyen yol', 'travelator', 'moving walkway'],
  stairs: ['merdiven', 'merdivenler', 'stairs', 'staircase', 'steps'],
  ramp: ['rampa', 'ramp'],
  entrance: ['cikis', 'cikislar', 'giris', 'girisler', 'kapi', 'kapilar', 'exit', 'exits', 'entrance', 'entrances', 'gate', 'gates', 'door'],
  atm: ['atm', 'bankamatik', 'para cekme', 'cash machine', 'cashpoint'],
  prayer: ['mescit', 'mescid', 'namaz', 'namaz yeri', 'ibadethane', 'prayer room', 'prayer', 'masjid'],
  parking: ['otopark', 'otoparklar', 'park yeri', 'park', 'parking', 'car park', 'garage'],
  parking_pay: ['otopark odeme', 'odeme noktasi', 'otopark odeme noktasi', 'pay station', 'parking payment', 'pay machine'],
  info: ['danisma', 'bilgi', 'musteri hizmetleri', 'information', 'info', 'info desk', 'help desk'],
  first_aid: ['ilk yardim', 'revir', 'saglik odasi', 'first aid', 'medical'],
  pharmacy: ['eczane', 'pharmacy', 'chemist', 'drugstore'],
  taxi: ['taksi', 'taksi duragi', 'taxi', 'cab'],
  bus: ['otobus', 'otobus duragi', 'bus', 'bus stop'],
  metro: ['metro', 'marmaray', 'metrobus', 'istasyon', 'toplu tasima', 'toplu tasima baglantisi', 'subway', 'station', 'transit', 'transit link'],
  play_area: ['cocuk oyun alani', 'cocuk oyun', 'oyun alani', 'oyun parki', 'play area', 'playground', 'kids area'],
  ev_charging: ['sarj istasyonu', 'elektrikli arac sarj', 'arac sarj', 'sarj', 'ev charging', 'charging'],
  aed: ['defibrilator', 'aed'],
  lost_found: ['kayip esya', 'lost and found', 'lost property'],
  stroller: ['bebek arabasi', 'stroller', 'pushchair'],
  food_court: ['yemek kati', 'yemek alani', 'food court'],
  // Deliberately its own concept: an emergency exit is not an exit to walk to,
  // so it never answers to "çıkış", "kapı" or the Exits chip.
  emergency_exit: ['acil cikis', 'acil cikislar', 'acil durum cikisi', 'yangin cikisi', 'emergency exit', 'emergency exits', 'fire exit', 'fire exits'],
  food: ['yemek', 'yeme icme', 'restoran', 'restoranlar', 'lokanta', 'kafe', 'kafeler', 'cafe', 'cafes', 'food', 'drink', 'drinks', 'restaurant', 'restaurants', 'eat', 'dining'],
};

/** Which concepts a place answers to, by its facility type. */
export const FACILITY_CONCEPTS: Record<string, Concept[]> = {
  wc: ['wc'],
  wc_male: ['wc'],
  wc_female: ['wc'],
  wc_family: ['wc', 'wc_family', 'baby_care'],
  wc_accessible: ['wc', 'wc_accessible'],
  baby_care: ['baby_care'],
  elevator: ['elevator'],
  escalator: ['escalator'],
  travelator: ['travelator'],
  stairs: ['stairs'],
  ramp: ['ramp'],
  entrance: ['entrance'],
  transit_link: ['entrance', 'metro'],
  car_entrance: ['parking'],
  atm: ['atm'],
  prayer: ['prayer'],
  parking: ['parking'],
  parking_pay: ['parking_pay', 'parking'],
  info: ['info'],
  first_aid: ['first_aid'],
  pharmacy: ['pharmacy'],
  taxi: ['taxi'],
  bus: ['bus'],
  metro: ['metro'],
  play_area: ['play_area'],
  ev_charging: ['ev_charging', 'parking'],
  aed: ['aed', 'first_aid'],
  lost_found: ['lost_found', 'info'],
  stroller: ['stroller'],
  food_court: ['food_court', 'food'],
  emergency_exit: ['emergency_exit'],
};

/**
 * Words for searching by kind of shop. Keys are IMDF occupant categories (or
 * their first segment); values are folded Turkish and English words.
 *
 * The names the app itself displays for a category are here as well, word for
 * word, so that what the screen says can be typed back. An app that passes its
 * own label tables to PlaceSearch (`categoryLabels`) does not depend on this
 * list being complete; a test checks both.
 */
export const CATEGORY_WORDS: Record<string, string[]> = {
  coffee: ['kahve', 'kahveci', 'coffee', 'kafe', 'cafe'],
  cafe: ['kafe', 'cafe', 'kahve', 'coffee'],
  tea: ['cay', 'cay evi', 'tea', 'tea house'],
  restaurant: ['restoran', 'lokanta', 'restaurant'],
  turkish: ['turk mutfagi', 'lokanta', 'restoran', 'turkish', 'turkish cuisine'],
  'turkish.gozleme': ['gozleme'],
  kebab: ['kebap', 'doner', 'kebab'],
  pizza: ['pizza'],
  burgers: ['burger', 'burgers', 'hamburger'],
  chickenshop: ['tavuk', 'chicken'],
  seafood: ['balik', 'balik restorani', 'deniz urunleri', 'seafood', 'fish'],
  seafoodmarket: ['balik', 'balikci', 'fish', 'fishmonger'],
  desserts: ['tatli', 'tatlici', 'dessert', 'desserts'],
  waffles: ['waffle', 'waffles', 'tatli'],
  icecream: ['dondurma', 'ice cream'],
  chocolate: ['cikolata', 'chocolate'],
  delicatessen: ['sarkuteri', 'deli', 'delicatessen'],
  hypermarket: ['market', 'hipermarket', 'supermarket', 'hypermarket'],
  supermarket: ['market', 'supermarket'],
  books: ['kitap', 'kitabevi', 'kitapci', 'book', 'books', 'bookstore', 'bookshop'],
  stationery: ['kirtasiye', 'stationery'],
  toystore: ['oyuncak', 'oyuncakci', 'toy', 'toys'],
  toys: ['oyuncak', 'toy', 'toys'],
  cosmetics: ['kozmetik', 'makyaj', 'cosmetics', 'makeup'],
  perfume: ['parfum', 'parfumeri', 'perfume', 'perfumery'],
  pharmacy: ['eczane', 'pharmacy'],
  opticians: ['optik', 'gozluk', 'optician', 'glasses'],
  eyewear: ['optik', 'gozluk', 'optician', 'glasses', 'eyewear'],
  sportswear: ['spor', 'spor giyim', 'sport', 'sportswear'],
  clothing: ['giyim', 'kiyafet', 'clothing', 'clothes', 'fashion'],
  'clothing.womens': ['kadin', 'kadin giyim', 'women', 'womens', 'womens clothing'],
  'clothing.mens': ['erkek', 'erkek giyim', 'men', 'mens', 'mens clothing'],
  'clothing.childrens': ['cocuk', 'cocuk giyim', 'children', 'childrens', 'childrens clothing', 'kids'],
  shoes: ['ayakkabi', 'ayakkabici', 'shoes'],
  jewelry: ['kuyumcu', 'mucevher', 'taki', 'jewelry', 'jewellery'],
  watches: ['saat', 'watch', 'watches'],
  linens: ['ev tekstili', 'tekstil', 'linens', 'home textile', 'home textiles'],
  homedecor: ['ev', 'dekorasyon', 'home', 'decor'],
  departmentstore: ['buyuk magaza', 'department store'],
  electronicappliances: ['elektronik', 'teknoloji', 'beyaz esya', 'electronics'],
  mobilephones: ['telefon', 'cep telefonu', 'phone', 'phones', 'mobile', 'mobile phones'],
  mobilephonerepair: ['telefon tamiri', 'tamir', 'phone repair'],
  cellphoneaccessories: ['telefon aksesuar', 'telefon aksesuari', 'kilif', 'phone accessories'],
  babyclothesandsupplies: ['bebek', 'bebek urunleri', 'baby', 'baby goods'],
  luggage: ['bavul', 'valiz', 'luggage'],
  leathergoods: ['canta', 'deri', 'bag', 'bags', 'leather'],
  accessories: ['aksesuar', 'accessories'],
  lingerie: ['ic giyim', 'lingerie'],
  hobbyshop: ['hobi', 'hobby'],
  videogamesandconsoles: ['oyun', 'video oyun', 'games', 'video games'],
  musicalinstruments: ['muzik', 'muzik aletleri', 'enstruman', 'music', 'instruments', 'musical instruments'],
  giftshops: ['hediye', 'hediyelik', 'gift', 'gifts'],
  barber: ['berber', 'barber'],
  beautysalon: ['guzellik', 'guzellik salonu', 'kuafor', 'beauty', 'salon'],
  currencyexchange: ['doviz', 'exchange', 'currency'],
  travelagent: ['seyahat', 'seyahat acentesi', 'tur', 'travel', 'travel agent'],
  bank: ['banka', 'bank'],
  courier: ['kargo', 'courier', 'cargo'],
  shoerepair: ['lostra', 'ayakkabi tamiri', 'shoe repair'],
  drycleaning: ['kuru temizleme', 'dry cleaning'],
  locksmith: ['anahtar', 'anahtarci', 'cilingir', 'locksmith', 'keys'],
  sewingalterations: ['terzi', 'tadilat', 'tailor'],
  photography: ['fotograf', 'fotografci', 'photo', 'photo studio'],
  petstore: ['pet', 'pet shop', 'evcil hayvan', 'petshop'],
  hardware: ['yapi market', 'hirdavat', 'hardware', 'diy'],
  florist: ['cicek', 'cicekci', 'florist', 'flowers'],
  cinema: ['sinema', 'cinema', 'movies', 'film'],
  arcade: ['eglence', 'eglence merkezi', 'oyun salonu', 'arcade'],
  gym: ['spor salonu', 'fitness', 'gym'],
};
