'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Label, Lang } from '@avm/core';

/**
 * UI strings. Turkish is the default language; English is complete. Adding a
 * language means adding a column here and, for right-to-left scripts, its code
 * to RTL — the layout uses logical CSS properties throughout, so it mirrors.
 */
const STRINGS = {
  appName: { tr: 'İstanbul AVM Haritaları', en: 'İstanbul Mall Maps' },
  tagline: { tr: 'Kat kat, doğrulanmış AVM iç mekân haritaları', en: 'Verified, floor-by-floor indoor maps of malls' },
  language: { tr: 'Dil', en: 'Language' },
  highContrast: { tr: 'Yüksek karşıtlık', en: 'High contrast' },
  about: { tr: 'Veri ve gizlilik', en: 'Data & privacy' },
  back: { tr: 'Geri', en: 'Back' },
  close: { tr: 'Kapat', en: 'Close' },
  search: { tr: 'Ara', en: 'Search' },
  searchMalls: { tr: 'AVM, ilçe veya adres ara', en: 'Search mall, district or address' },
  searchInMall: { tr: 'Mağaza, yemek veya hizmet ara', en: 'Search stores, food or facilities' },
  allDistricts: { tr: 'Tüm ilçeler', en: 'All districts' },
  bothSides: { tr: 'İki yaka', en: 'Both sides' },
  europe: { tr: 'Avrupa', en: 'European side' },
  anatolia: { tr: 'Anadolu', en: 'Anatolian side' },
  allCoverage: { tr: 'Tüm kapsam', en: 'Any coverage' },
  withMap: { tr: 'Haritası olanlar', en: 'With an indoor map' },
  favourites: { tr: 'Favoriler', en: 'Favourites' },
  addFavourite: { tr: 'Favorilere ekle', en: 'Add to favourites' },
  removeFavourite: { tr: 'Favorilerden çıkar', en: 'Remove from favourites' },
  nearMe: { tr: 'Yakınımda', en: 'Near me' },
  nearMeHint: { tr: 'Konumunuz yalnızca bu cihazda, sıralama için kullanılır; gönderilmez.', en: 'Your location is used on this device only, to sort the list; it is never sent.' },
  nearMeDenied: { tr: 'Konum alınamadı.', en: 'Location unavailable.' },
  list: { tr: 'Liste', en: 'List' },
  map: { tr: 'Harita', en: 'Map' },
  malls: { tr: 'AVM', en: 'malls' },
  noResults: { tr: 'Sonuç bulunamadı.', en: 'No results.' },
  sampleBadge: { tr: 'Örnek veri', en: 'Sample data' },
  sampleVenue: { tr: 'Kurgusal mekân — gerçek bir AVM değildir', en: 'Fictional venue — not a real mall' },
  openDemo: { tr: 'Demo AVM haritasını aç', en: 'Open the Demo AVM map' },
  planInProgress: { tr: 'Kat planı hazırlanıyor', en: 'Floor plan in progress' },
  notVerified: { tr: 'Doğrulanmadı', en: 'Not verified' },
  verified: { tr: 'Doğrulandı', en: 'Verified' },
  lastVerified: { tr: 'Son doğrulama', en: 'Last verified' },
  never: { tr: 'henüz yapılmadı', en: 'not yet' },
  registryDraft: { tr: 'Kayıt taslağı: bu liste kaynaklardan otomatik derlendi; hiçbir satır henüz bir kişi tarafından doğrulanmadı.', en: 'Registry draft: this list was compiled automatically from the sources shown; no row has been verified by a person yet.' },
  coverage: { tr: 'Veri kapsamı', en: 'Data coverage' },
  gradeA: { tr: 'A · İşletme CAD/IMDF verisi', en: 'A · Operator CAD/IMDF' },
  gradeB: { tr: 'B · Resmî vektör / etkileşimli harita', en: 'B · Official vector / interactive map' },
  gradeC: { tr: 'C · Resmî görsel kat planı', en: 'C · Official raster floor plan' },
  gradeD: { tr: 'D · Yalnızca mağaza rehberi', en: 'D · Store directory only' },
  gradeE: { tr: 'E · Yayımlanmış veri yok', en: 'E · Nothing published' },
  gradeUnknown: { tr: '? · Değerlendirilemedi', en: '? · Not assessed' },
  gradeNote: { tr: 'Not, resmî site taranarak makine tarafından verildi; kişi onayı bekliyor.', en: 'Grade assigned by machine from the official site; awaiting human confirmation.' },
  status: { tr: 'Durum', en: 'Status' },
  statusOpen: { tr: 'Açık', en: 'Open' },
  statusClosed: { tr: 'Kapalı', en: 'Closed' },
  statusRenamed: { tr: 'Adı değişmiş', en: 'Renamed' },
  statusRenovating: { tr: 'Tadilatta', en: 'Renovating' },
  statusUnknown: { tr: 'Bilinmiyor', en: 'Unknown' },
  confidence: { tr: 'güven', en: 'confidence' },
  low: { tr: 'düşük', en: 'low' },
  medium: { tr: 'orta', en: 'medium' },
  high: { tr: 'yüksek', en: 'high' },
  district: { tr: 'İlçe', en: 'District' },
  side: { tr: 'Yaka', en: 'Side' },
  address: { tr: 'Adres', en: 'Address' },
  website: { tr: 'Web sitesi', en: 'Website' },
  opened: { tr: 'Açılış yılı', en: 'Opened' },
  sources: { tr: 'Kaynaklar', en: 'Sources' },
  source: { tr: 'Kaynak', en: 'Source' },
  unknown: { tr: 'Bilinmiyor', en: 'Unknown' },
  storeListMissing: { tr: 'Bu AVM için mağaza listesi henüz derlenmedi.', en: 'The store list for this mall has not been compiled yet.' },
  planMissingBody: { tr: 'Bu AVM için doğrulanmış bir kat planı yok. Tahmine dayalı bir plan göstermiyoruz.', en: 'There is no verified floor plan for this mall. We do not show a guessed one.' },
  edgeCase: { tr: 'Kapsam kararı bekliyor', en: 'Inclusion decision pending' },
  floors: { tr: 'Katlar', en: 'Floors' },
  floor: { tr: 'Kat', en: 'Floor' },
  unit: { tr: 'Birim no', en: 'Unit' },
  hours: { tr: 'Çalışma saatleri', en: 'Hours' },
  everyDay: { tr: 'Her gün', en: 'Every day' },
  category: { tr: 'Kategori', en: 'Category' },
  directionsTo: { tr: 'Yol tarifi al', en: 'Directions' },
  startHere: { tr: 'Buradan başla', en: 'Start here' },
  reportProblem: { tr: 'Sorun bildir', en: 'Report a problem' },
  from: { tr: 'Nereden', en: 'From' },
  to: { tr: 'Nereye', en: 'To' },
  chooseStart: { tr: 'Başlangıç seçin', en: 'Choose a start' },
  chooseOnMap: { tr: 'Haritadan seç', en: 'Pick on the map' },
  pickHint: { tr: 'Başlangıç noktası için haritaya dokunun.', en: 'Tap the map to set your starting point.' },
  pointOnMap: { tr: 'Haritada seçilen nokta', en: 'Point picked on the map' },
  entrances: { tr: 'Girişler', en: 'Entrances' },
  swap: { tr: 'Yer değiştir', en: 'Swap' },
  routeFastest: { tr: 'En hızlı', en: 'Fastest' },
  routeStepFree: { tr: 'Basamaksız', en: 'Step-free' },
  routeNoEscalator: { tr: 'Yürüyen merdivensiz', en: 'No escalators' },
  routeStepFreeHint: { tr: 'Yalnızca asansör ve rampa', en: 'Lifts and ramps only' },
  routeNoEscalatorHint: { tr: 'Yürüyen merdiven kullanılmaz', en: 'Avoids escalators' },
  noRoute: { tr: 'Bu seçenekle bir rota bulunamadı.', en: 'No route found with this option.' },
  minutes: { tr: 'dk', en: 'min' },
  metres: { tr: 'm', en: 'm' },
  steps: { tr: 'Adımlar', en: 'Steps' },
  showOnMap: { tr: 'Haritada göster', en: 'Show on map' },
  clearRoute: { tr: 'Rotayı kapat', en: 'Clear route' },
  walkingTime: { tr: 'Yürüme süresi (tahmini)', en: 'Walking time (estimate)' },
  viewList: { tr: 'Liste görünümü', en: 'List view' },
  viewMap: { tr: 'Harita görünümü', en: 'Map view' },
  listViewIntro: { tr: 'Bu kattaki tüm yerler. Haritanın ekran okuyucu dostu karşılığıdır.', en: 'Every place on this floor. A screen-reader friendly alternative to the map.' },
  chipFood: { tr: 'Yemek', en: 'Food' },
  chipWc: { tr: 'WC', en: 'WC' },
  chipElevator: { tr: 'Asansör', en: 'Lift' },
  chipEscalator: { tr: 'Yürüyen merdiven', en: 'Escalator' },
  chipExits: { tr: 'Çıkışlar', en: 'Exits' },
  chipAtm: { tr: 'ATM', en: 'ATM' },
  chipPrayer: { tr: 'Mescit', en: 'Prayer room' },
  chipParking: { tr: 'Otopark', en: 'Parking' },
  results: { tr: 'sonuç', en: 'results' },
  onOtherFloors: { tr: 'Diğer katlarda', en: 'On other floors' },
  directionUnknown: { tr: 'Yön doğrulanmadı — rotalarda kullanılmaz', en: 'Direction not verified — not used in routes' },
  servesFloors: { tr: 'Hizmet verdiği katlar', en: 'Floors served' },
  goesTo: { tr: 'Yön', en: 'Direction' },
  up: { tr: 'yukarı', en: 'up' },
  down: { tr: 'aşağı', en: 'down' },
  accessible: { tr: 'Tekerlekli sandalyeye uygun', en: 'Wheelchair accessible' },
  carParkAccess: { tr: 'Otoparka iner', en: 'Reaches the car park' },
  opensTo: { tr: 'Açıldığı yer', en: 'Opens to' },
  parkedTitle: { tr: 'Arabam nerede?', en: 'Where did I park?' },
  parkedSave: { tr: 'Park yerimi kaydet', en: 'Save my parking spot' },
  parkedSaved: { tr: 'Park yeriniz', en: 'You parked at' },
  parkedGo: { tr: 'Arabama git', en: 'Take me to my car' },
  parkedClear: { tr: 'Sil', en: 'Clear' },
  parkedNote: { tr: 'Not (isteğe bağlı): sütun no, renk…', en: 'Note (optional): pillar number, colour…' },
  parkedHint: { tr: 'Yalnızca bu cihazda saklanır.', en: 'Stored on this device only.' },
  reportTitle: { tr: 'Sorun bildir', en: 'Report a problem' },
  reportType: { tr: 'Sorun türü', en: 'Problem type' },
  reportMoved: { tr: 'Mağaza taşınmış', en: 'Store has moved' },
  reportClosed: { tr: 'Mağaza kapanmış', en: 'Store has closed' },
  reportWrongFacility: { tr: 'Tesis yanlış gösterilmiş', en: 'Facility shown wrongly' },
  reportOther: { tr: 'Diğer', en: 'Other' },
  reportNote: { tr: 'Açıklama', en: 'Description' },
  reportPhoto: { tr: 'Fotoğraf (isteğe bağlı)', en: 'Photo (optional)' },
  reportSend: { tr: 'Gönder', en: 'Send' },
  reportThanks: { tr: 'Teşekkürler. Bildiriminiz inceleme kuyruğuna alındı; onaylanmadan haritada hiçbir şey değişmez.', en: 'Thank you. Your report is in the review queue; nothing on the map changes until it is checked.' },
  reportPrototype: { tr: 'Prototip: bildirimler yalnızca bu cihazda saklanır.', en: 'Prototype: reports are stored on this device only.' },
  legend: { tr: 'Gösterim', en: 'Legend' },
  view3d: { tr: '2,5B', en: '2.5D' },
  blueDot: { tr: 'Canlı konum bu mekânda yok: iç mekân konumlama altyapısı olmayan yerde GPS ile konum uydurmuyoruz.', en: 'No live position here: without indoor positioning we do not fake one from GPS.' },
  offlineReady: { tr: 'Çevrimdışı paket', en: 'Offline pack' },
  attribution: { tr: 'Veri kaynakları', en: 'Data sources' },
  unmatchedDirectory: { tr: 'Rehberde var, planda yeri belirlenmedi', en: 'Listed in the directory, not yet placed on a plan' },
  floorNoPlan: { tr: 'Bu katın planı henüz sayısallaştırılmadı. Aşağıda mağaza rehberindeki kayıtlar yer alıyor.', en: 'This floor has not been digitised yet. The directory entries for it are listed below.' },
  dataset: { tr: 'Veri sürümü', en: 'Dataset version' },
  scanQr: { tr: 'QR ile başla', en: 'Start from a QR code' },
  qrHint: { tr: 'Anlaşmalı AVM\'lerdeki QR kodlar bu bağlantıyı açar; başlangıç noktanız hazır gelir.', en: 'QR codes at partner malls open this link with your starting point already set.' },
  shareStart: { tr: 'Bu noktanın bağlantısı', en: 'Link to this point' },
  nextStep: { tr: 'Sonraki', en: 'Next' },
  prevStep: { tr: 'Önceki', en: 'Previous' },
  skipToContent: { tr: 'İçeriğe geç', en: 'Skip to content' },
  loading: { tr: 'Yükleniyor…', en: 'Loading…' },
  place: { tr: 'Yer', en: 'Place' },
  selected: { tr: 'seçili', en: 'selected' },
  mallInfo: { tr: 'AVM bilgileri', en: 'Mall information' },
  indoorMap: { tr: 'İç mekân haritası', en: 'Indoor map' },
  km: { tr: 'km', en: 'km' },
  needs: { tr: 'Sıradaki adım', en: 'Next step' },
} as const;

export type StringKey = keyof typeof STRINGS;
const RTL: string[] = ['ar', 'fa', 'he', 'ur'];

interface I18n {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: StringKey) => string;
  /** Text of a label in the current language, falling back to Turkish. */
  l: (label: Label | null | undefined) => string;
  contrast: boolean;
  setContrast: (on: boolean) => void;
}

const Context = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('tr');
  const [contrast, setContrastState] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem('avm.lang');
      if (stored === 'tr' || stored === 'en') setLangState(stored);
      setContrastState(window.localStorage.getItem('avm.contrast') === '1');
    } catch {
      /* storage may be unavailable; defaults apply */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = RTL.includes(lang) ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.contrast = contrast ? 'high' : 'normal';
  }, [contrast]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem('avm.lang', next);
    } catch {
      /* ignore */
    }
  }, []);
  const setContrast = useCallback((on: boolean) => {
    setContrastState(on);
    try {
      window.localStorage.setItem('avm.contrast', on ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<I18n>(
    () => ({
      lang,
      setLang,
      t: (key) => STRINGS[key][lang],
      l: (label) => (label ? label[lang] ?? label.tr ?? label.en ?? '' : ''),
      contrast,
      setContrast,
    }),
    [lang, setLang, contrast, setContrast],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
