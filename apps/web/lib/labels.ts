import type { Label, Place } from '@avm/core';

/**
 * Display names, pictograms and colours for facilities and store groups.
 *
 * Colour is never the only cue: every class also has its own pictogram and a
 * text label. The palette is the Okabe–Ito set, which stays distinguishable
 * with the common forms of colour-blindness.
 */

export const FACILITY_LABEL: Record<string, Label> = {
  wc: { tr: 'WC', en: 'Toilets' },
  wc_male: { tr: 'WC (Erkek)', en: 'Toilets (men)' },
  wc_female: { tr: 'WC (Kadın)', en: 'Toilets (women)' },
  wc_family: { tr: 'Aile WC', en: 'Family toilet' },
  wc_accessible: { tr: 'Engelli WC', en: 'Accessible toilet' },
  baby_care: { tr: 'Bebek bakım odası', en: 'Baby care room' },
  elevator: { tr: 'Asansör', en: 'Lift' },
  escalator: { tr: 'Yürüyen merdiven', en: 'Escalator' },
  travelator: { tr: 'Yürüyen bant', en: 'Travelator' },
  stairs: { tr: 'Merdiven', en: 'Stairs' },
  ramp: { tr: 'Rampa', en: 'Ramp' },
  entrance: { tr: 'Giriş / çıkış', en: 'Entrance / exit' },
  transit_link: { tr: 'Toplu taşıma bağlantısı', en: 'Transit link' },
  car_entrance: { tr: 'Otopark girişi', en: 'Car park entrance' },
  // Shown only where the mall itself publishes it; never a place to route to.
  emergency_exit: { tr: 'Acil çıkış', en: 'Emergency exit' },
  atm: { tr: 'ATM', en: 'ATM' },
  prayer: { tr: 'Mescit', en: 'Prayer room' },
  parking: { tr: 'Otopark', en: 'Parking' },
  parking_pay: { tr: 'Otopark ödeme noktası', en: 'Parking pay station' },
  info: { tr: 'Danışma', en: 'Information desk' },
  first_aid: { tr: 'İlk yardım', en: 'First aid' },
  pharmacy: { tr: 'Eczane', en: 'Pharmacy' },
  taxi: { tr: 'Taksi durağı', en: 'Taxi stand' },
  bus: { tr: 'Otobüs durağı', en: 'Bus stop' },
  metro: { tr: 'Metro', en: 'Metro' },
  play_area: { tr: 'Çocuk oyun alanı', en: "Kids' play area" },
  ev_charging: { tr: 'Elektrikli araç şarj', en: 'EV charging' },
  aed: { tr: 'Defibrilatör (AED)', en: 'Defibrillator (AED)' },
  lost_found: { tr: 'Kayıp eşya', en: 'Lost and found' },
  stroller: { tr: 'Bebek arabası kiralama', en: 'Stroller rental' },
  food_court: { tr: 'Yemek katı', en: 'Food court' },
  cashier: { tr: 'Ödeme noktası', en: 'Pay point' },
};

export const GROUP_LABEL: Record<string, Label> = {
  shop: { tr: 'Mağazalar', en: 'Stores' },
  food: { tr: 'Yeme-içme', en: 'Food & drink' },
  leisure: { tr: 'Eğlence', en: 'Entertainment' },
  service: { tr: 'Hizmetler', en: 'Services' },
  market: { tr: 'Market', en: 'Groceries' },
  health: { tr: 'Sağlık', en: 'Health' },
  facility: { tr: 'Tesisler', en: 'Facilities' },
  entrance: { tr: 'Girişler', en: 'Entrances' },
};

export const CATEGORY_LABEL: Record<string, Label> = {
  books: { tr: 'Kitabevi', en: 'Bookshop' },
  toystore: { tr: 'Oyuncak', en: 'Toys' },
  cosmetics: { tr: 'Kozmetik', en: 'Cosmetics' },
  pharmacy: { tr: 'Eczane', en: 'Pharmacy' },
  opticians: { tr: 'Optik', en: 'Optician' },
  'eyewear.opticians': { tr: 'Optik', en: 'Optician' },
  restaurant: { tr: 'Restoran', en: 'Restaurant' },
  sportswear: { tr: 'Spor giyim', en: 'Sportswear' },
  'clothing.childrens': { tr: 'Çocuk giyim', en: "Children's clothing" },
  'clothing.womens': { tr: 'Kadın giyim', en: "Women's clothing" },
  'clothing.mens': { tr: 'Erkek giyim', en: "Men's clothing" },
  shoes: { tr: 'Ayakkabı', en: 'Shoes' },
  coffee: { tr: 'Kahve', en: 'Coffee' },
  cafe: { tr: 'Kafe', en: 'Café' },
  tea: { tr: 'Çay evi', en: 'Tea house' },
  linens: { tr: 'Ev tekstili', en: 'Home textiles' },
  homedecor: { tr: 'Ev dekorasyon', en: 'Home décor' },
  jewelry: { tr: 'Kuyumcu', en: 'Jewellery' },
  watches: { tr: 'Saat', en: 'Watches' },
  departmentstore: { tr: 'Büyük mağaza', en: 'Department store' },
  chocolate: { tr: 'Çikolata', en: 'Chocolate' },
  mobilephones: { tr: 'Telefon', en: 'Mobile phones' },
  mobilephonerepair: { tr: 'Telefon tamiri', en: 'Phone repair' },
  cellphoneaccessories: { tr: 'Telefon aksesuarı', en: 'Phone accessories' },
  babyclothesandsupplies: { tr: 'Bebek ürünleri', en: 'Baby goods' },
  delicatessen: { tr: 'Şarküteri', en: 'Delicatessen' },
  electronicappliances: { tr: 'Elektronik', en: 'Electronics' },
  hypermarket: { tr: 'Hipermarket', en: 'Hypermarket' },
  photography: { tr: 'Fotoğrafçı', en: 'Photo studio' },
  courier: { tr: 'Kargo', en: 'Courier' },
  sewingalterations: { tr: 'Terzi', en: 'Tailor' },
  shoerepair: { tr: 'Lostra', en: 'Shoe repair' },
  drycleaning: { tr: 'Kuru temizleme', en: 'Dry cleaning' },
  locksmith: { tr: 'Anahtarcı', en: 'Locksmith' },
  bank: { tr: 'Banka', en: 'Bank' },
  petstore: { tr: 'Pet shop', en: 'Pet shop' },
  hardware: { tr: 'Yapı market', en: 'Hardware' },
  florist: { tr: 'Çiçekçi', en: 'Florist' },
  seafoodmarket: { tr: 'Balıkçı', en: 'Fishmonger' },
  seafood: { tr: 'Balık restoranı', en: 'Seafood' },
  stationery: { tr: 'Kırtasiye', en: 'Stationery' },
  luggage: { tr: 'Bavul', en: 'Luggage' },
  accessories: { tr: 'Aksesuar', en: 'Accessories' },
  perfume: { tr: 'Parfümeri', en: 'Perfumery' },
  lingerie: { tr: 'İç giyim', en: 'Lingerie' },
  hobbyshop: { tr: 'Hobi', en: 'Hobby' },
  leathergoods: { tr: 'Çanta', en: 'Bags' },
  videogamesandconsoles: { tr: 'Oyun', en: 'Video games' },
  barber: { tr: 'Berber', en: 'Barber' },
  beautysalon: { tr: 'Güzellik salonu', en: 'Beauty salon' },
  currencyexchange: { tr: 'Döviz', en: 'Currency exchange' },
  travelagent: { tr: 'Seyahat acentesi', en: 'Travel agent' },
  giftshops: { tr: 'Hediyelik', en: 'Gifts' },
  cinema: { tr: 'Sinema', en: 'Cinema' },
  gym: { tr: 'Spor salonu', en: 'Gym' },
  musicalinstruments: { tr: 'Müzik aletleri', en: 'Musical instruments' },
  waffles: { tr: 'Waffle', en: 'Waffles' },
  turkish: { tr: 'Türk mutfağı', en: 'Turkish cuisine' },
  'turkish.gozleme': { tr: 'Gözleme', en: 'Gözleme' },
  arcade: { tr: 'Eğlence merkezi', en: 'Arcade' },
  kebab: { tr: 'Kebap / döner', en: 'Kebab' },
  chickenshop: { tr: 'Tavuk', en: 'Chicken' },
  pizza: { tr: 'Pizza', en: 'Pizza' },
  burgers: { tr: 'Burger', en: 'Burgers' },
  desserts: { tr: 'Tatlı', en: 'Desserts' },
  icecream: { tr: 'Dondurma', en: 'Ice cream' },
};

/** Fill tint and outline per render class of a unit. */
export const RENDER_STYLE: Record<string, { fill: string; line: string; icon: string }> = {
  shop: { fill: '#d6ebf9', line: '#3d8fc6', icon: 'shop' },
  food: { fill: '#fde6bd', line: '#c28500', icon: 'food' },
  leisure: { fill: '#f4d6e7', line: '#b0528a', icon: 'leisure' },
  service: { fill: '#cdeee4', line: '#007e5c', icon: 'service' },
  market: { fill: '#faf4bd', line: '#9a9100', icon: 'market' },
  health: { fill: '#f8d3c2', line: '#b54f00', icon: 'health' },
  facility: { fill: '#d3e3f3', line: '#005e93', icon: 'info' },
  connector: { fill: '#e5dcf3', line: '#6f4aa3', icon: 'elevator' },
  room: { fill: '#e9edf2', line: '#7d8793', icon: 'shop' },
  walkway: { fill: '#ffffff', line: '#aab3bd', icon: '' },
  outdoor: { fill: '#e9f3e1', line: '#8fa97c', icon: '' },
  green: { fill: '#cfe5c0', line: '#6f9a55', icon: '' },
  parking: { fill: '#eceff3', line: '#8b95a1', icon: 'parking' },
  nonpublic: { fill: '#dde1e6', line: '#9aa3ad', icon: '' },
  void: { fill: '#f4f6f8', line: '#9aa3ad', icon: '' },
};

export const FACILITY_FAMILY: Record<string, string> = {
  wc: 'sanitary', wc_male: 'sanitary', wc_female: 'sanitary', wc_family: 'sanitary', wc_accessible: 'sanitary',
  baby_care: 'sanitary', elevator: 'vertical', escalator: 'vertical', travelator: 'vertical', stairs: 'vertical',
  ramp: 'vertical', entrance: 'entrance', transit_link: 'entrance', car_entrance: 'transport', atm: 'service',
  prayer: 'service', info: 'service', lost_found: 'service', stroller: 'service', play_area: 'service',
  food_court: 'food', first_aid: 'health', pharmacy: 'health', aed: 'health', parking: 'transport',
  parking_pay: 'transport', taxi: 'transport', bus: 'transport', metro: 'transport', ev_charging: 'transport',
  cashier: 'service', emergency_exit: 'health',
};

export const FAMILY_COLOUR: Record<string, string> = {
  sanitary: '#0072B2',
  vertical: '#6f4aa3',
  entrance: '#00795c',
  service: '#39424e',
  health: '#c4440a',
  transport: '#1d5f8a',
  food: '#a86f00',
  shop: '#2f7fb8',
  leisure: '#a3457c',
  market: '#807800',
};

export function iconOf(place: Place): string {
  if (place.facility) {
    if (place.facility === 'transit_link') return 'metro';
    if (place.facility === 'car_entrance') return 'parking';
    if (place.facility === 'cashier') return 'parking_pay';
    return place.facility;
  }
  return RENDER_STYLE[place.group]?.icon || 'shop';
}

export function familyOf(place: Place): string {
  if (place.facility) return FACILITY_FAMILY[place.facility] ?? 'service';
  return place.group === 'service' ? 'service' : place.group;
}

export function categoryLabel(place: Place): Label {
  if (place.kind !== 'tenant') return FACILITY_LABEL[place.facility ?? ''] ?? { tr: 'Tesis', en: 'Facility' };
  return (
    CATEGORY_LABEL[place.category] ??
    CATEGORY_LABEL[place.category.split('.')[0] ?? ''] ??
    GROUP_LABEL[place.group] ?? { tr: 'Mağaza', en: 'Store' }
  );
}

/** "Mo-Su 10:00-22:00" → "Her gün 10:00–22:00". Anything else is shown as written. */
export function formatHours(hours: string | null | undefined, everyDay: string): string | null {
  if (!hours) return null;
  const match = /^Mo-Su (\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(hours.trim());
  if (match) return `${everyDay} ${match[1]}–${match[2]}`;
  return hours;
}
