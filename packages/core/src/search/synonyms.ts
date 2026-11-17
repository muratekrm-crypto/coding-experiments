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
  | 'food';

export const CONCEPT_SYNONYMS: Record<Concept, string[]> = {
  wc: ['wc', 'tuvalet', 'tuvaletler', 'lavabo', 'lavabolar', 'toilet', 'toilets', 'restroom', 'restrooms', 'bathroom', 'washroom'],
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
  parking: ['otopark', 'park yeri', 'parking', 'car park', 'garage'],
  parking_pay: ['otopark odeme', 'odeme noktasi', 'otopark odeme noktasi', 'pay station', 'parking payment', 'pay machine'],
  info: ['danisma', 'bilgi', 'musteri hizmetleri', 'information', 'info', 'info desk', 'help desk'],
  first_aid: ['ilk yardim', 'revir', 'saglik odasi', 'first aid', 'medical'],
  pharmacy: ['eczane', 'pharmacy', 'chemist', 'drugstore'],
  taxi: ['taksi', 'taksi duragi', 'taxi', 'cab'],
  bus: ['otobus', 'otobus duragi', 'bus', 'bus stop'],
  metro: ['metro', 'marmaray', 'metrobus', 'istasyon', 'subway', 'station'],
  play_area: ['cocuk oyun alani', 'cocuk oyun', 'oyun alani', 'oyun parki', 'play area', 'playground', 'kids area'],
  ev_charging: ['sarj istasyonu', 'elektrikli arac sarj', 'arac sarj', 'sarj', 'ev charging', 'charging'],
  aed: ['defibrilator', 'aed'],
  lost_found: ['kayip esya', 'lost and found', 'lost property'],
  stroller: ['bebek arabasi', 'stroller', 'pushchair'],
  food_court: ['yemek kati', 'yemek alani', 'food court'],
  food: ['yemek', 'yeme icme', 'restoran', 'restoranlar', 'lokanta', 'kafe', 'kafeler', 'food', 'restaurant', 'restaurants', 'eat', 'dining'],
};

/** Which concepts a place answers to, by its facility type. */
export const FACILITY_CONCEPTS: Record<string, Concept[]> = {
  wc: ['wc'],
  wc_male: ['wc'],
  wc_female: ['wc'],
  wc_family: ['wc', 'baby_care'],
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
};

/**
 * Words for searching by kind of shop. Keys are IMDF occupant categories (or
 * their first segment); values are folded Turkish and English words.
 */
export const CATEGORY_WORDS: Record<string, string[]> = {
  coffee: ['kahve', 'kahveci', 'coffee', 'kafe', 'cafe'],
  cafe: ['kafe', 'cafe', 'kahve', 'coffee'],
  tea: ['cay', 'tea'],
  restaurant: ['restoran', 'lokanta', 'restaurant'],
  turkish: ['turk mutfagi', 'lokanta', 'restoran', 'turkish'],
  kebab: ['kebap', 'doner', 'kebab'],
  pizza: ['pizza'],
  burgers: ['burger', 'hamburger'],
  chickenshop: ['tavuk', 'chicken'],
  seafood: ['balik', 'deniz urunleri', 'seafood', 'fish'],
  seafoodmarket: ['balik', 'balikci', 'fish'],
  desserts: ['tatli', 'tatlici', 'dessert'],
  waffles: ['waffle', 'tatli'],
  icecream: ['dondurma', 'ice cream'],
  chocolate: ['cikolata', 'chocolate'],
  delicatessen: ['sarkuteri', 'deli'],
  hypermarket: ['market', 'hipermarket', 'supermarket', 'hypermarket'],
  supermarket: ['market', 'supermarket'],
  books: ['kitap', 'kitabevi', 'kitapci', 'book', 'books', 'bookstore'],
  stationery: ['kirtasiye', 'stationery'],
  toystore: ['oyuncak', 'oyuncakci', 'toy', 'toys'],
  toys: ['oyuncak', 'toy', 'toys'],
  cosmetics: ['kozmetik', 'makyaj', 'cosmetics', 'makeup'],
  perfume: ['parfum', 'parfumeri', 'perfume'],
  pharmacy: ['eczane', 'pharmacy'],
  opticians: ['optik', 'gozluk', 'optician', 'glasses'],
  eyewear: ['optik', 'gozluk', 'glasses', 'eyewear'],
  sportswear: ['spor', 'spor giyim', 'sport', 'sportswear'],
  clothing: ['giyim', 'kiyafet', 'clothing', 'clothes', 'fashion'],
  shoes: ['ayakkabi', 'ayakkabici', 'shoes'],
  jewelry: ['kuyumcu', 'mucevher', 'taki', 'jewelry', 'jewellery'],
  watches: ['saat', 'watch', 'watches'],
  linens: ['ev tekstili', 'tekstil', 'linens', 'home textile'],
  homedecor: ['ev', 'dekorasyon', 'home', 'decor'],
  departmentstore: ['buyuk magaza', 'department store'],
  electronicappliances: ['elektronik', 'teknoloji', 'beyaz esya', 'electronics'],
  mobilephones: ['telefon', 'cep telefonu', 'phone', 'mobile'],
  mobilephonerepair: ['telefon tamiri', 'tamir', 'phone repair'],
  cellphoneaccessories: ['telefon aksesuar', 'kilif', 'phone accessories'],
  babyclothesandsupplies: ['bebek', 'baby'],
  luggage: ['bavul', 'valiz', 'luggage'],
  leathergoods: ['canta', 'deri', 'bag', 'bags', 'leather'],
  accessories: ['aksesuar', 'accessories'],
  lingerie: ['ic giyim', 'lingerie'],
  hobbyshop: ['hobi', 'hobby'],
  videogamesandconsoles: ['oyun', 'video oyun', 'games', 'video games'],
  musicalinstruments: ['muzik', 'enstruman', 'music', 'instruments'],
  giftshops: ['hediye', 'hediyelik', 'gift', 'gifts'],
  barber: ['berber', 'barber'],
  beautysalon: ['guzellik', 'kuafor', 'beauty', 'salon'],
  currencyexchange: ['doviz', 'exchange', 'currency'],
  travelagent: ['seyahat', 'tur', 'travel'],
  bank: ['banka', 'bank'],
  courier: ['kargo', 'courier', 'cargo'],
  shoerepair: ['lostra', 'ayakkabi tamiri', 'shoe repair'],
  drycleaning: ['kuru temizleme', 'dry cleaning'],
  locksmith: ['anahtar', 'cilingir', 'locksmith', 'keys'],
  sewingalterations: ['terzi', 'tadilat', 'tailor'],
  photography: ['fotograf', 'fotografci', 'photo'],
  petstore: ['pet', 'evcil hayvan', 'petshop'],
  hardware: ['yapi market', 'hirdavat', 'hardware', 'diy'],
  florist: ['cicek', 'cicekci', 'florist', 'flowers'],
  cinema: ['sinema', 'cinema', 'movies', 'film'],
  arcade: ['eglence', 'oyun salonu', 'arcade'],
  gym: ['spor salonu', 'fitness', 'gym'],
};
