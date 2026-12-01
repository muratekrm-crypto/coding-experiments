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
  tagline: { tr: 'İstanbul\'daki AVM\'ler ve kat planlarının durumu', en: 'İstanbul\'s malls and the state of their floor plans' },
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
  // Mall list, mall pages, the about page and the not-found page.
  nearMeActive: { tr: 'Yakınlığa göre sıralandı. Konumunuz bu cihazdan çıkmaz: hiçbir yere gönderilmez ve saklanmaz.', en: 'Sorted by distance. Your location does not leave this device: it is not sent anywhere and not stored.' },
  distanceUnknown: { tr: 'uzaklık bilinmiyor', en: 'distance unknown' },
  positionUnknown: { tr: 'Konumu bilinmiyor', en: 'Position unknown' },
  mapMissing: { tr: '{n} AVM haritada yok: kaynaklarda konumları bulunmuyor. Hepsi listede yer alıyor.', en: '{n} malls are not on the map: no source gives their position. All of them are in the list.' },
  mapMissingOne: { tr: '1 AVM haritada yok: kaynaklarda konumu bulunmuyor. Listede yer alıyor.', en: '1 mall is not on the map: no source gives its position. It is in the list.' },
  mapShowList: { tr: 'Listeyi aç', en: 'Open the list' },
  closeMatches: { tr: 'tam eşleşme yok; yazdığınıza en yakın adlar', en: 'no exact match; the closest names to what you typed' },
  discMapCanvas: { tr: 'İstanbul AVM haritası', en: 'Map of İstanbul malls' },
  discZoomIn: { tr: 'Yakınlaştır', en: 'Zoom in' },
  discZoomOut: { tr: 'Uzaklaştır', en: 'Zoom out' },
  gradeLegendTitle: { tr: 'Harfler ne anlama geliyor?', en: 'What do the letters mean?' },
  gradeLegendIntro: { tr: 'Harf, AVM\'nin kat planı için elimizde ya da resmî sitesinde hangi verinin bulunduğunu gösterir. Makine değerlendirmesidir; henüz bir kişi doğrulamadı.', en: 'The letter says what data exists for the mall\'s floor plan, in hand or on its official site. It was assessed by machine; no person has confirmed it yet.' },
  osmCredit: { tr: '© OpenStreetMap katkıda bulunanları', en: '© OpenStreetMap contributors' },
  osmCreditUse: { tr: 'Konum ve ilçe verisi', en: 'Position and district data' },
  osmDataDate: { tr: 'veri tarihi', en: 'data of' },
  registryDate: { tr: 'Kayıt', en: 'Registry' },
  mallParking: { tr: 'Otopark', en: 'Parking' },
  mallTransit: { tr: 'Toplu taşıma', en: 'Public transport' },
  noSourceYet: { tr: 'Bu bilgi için henüz bir kaynak kaydedilmedi.', en: 'No source has been recorded for this yet.' },
  alsoKnownAs: { tr: 'Diğer adları', en: 'Also known as' },
  sourceNotesEnglish: { tr: 'Kaynak notları (durum ve veri kapsamı gerekçeleri) şimdilik yalnızca İngilizce yazılıyor.', en: '' },
  wsReachable: { tr: 'Taramada okunabildi', en: 'Read by the survey' },
  wsNoneKnown: { tr: 'OpenStreetMap, AYD ve Wikidata\'da resmî web sitesi kaydı yok', en: 'No official website is recorded in OpenStreetMap, AYD or Wikidata' },
  wsNotWorking: { tr: 'Çalışan bir resmî web sitesine ulaşılamadı', en: 'No working official website could be reached' },
  wsNoAnswer: { tr: 'Resmî site web aramasıyla bulundu; tarama ortamından yanıt vermedi', en: 'Official site found by web search; it did not answer from the survey environment' },
  wikipediaLead: { tr: 'Vikipedi (yalnızca ipucu)', en: 'Wikipedia (lead only)' },
  siteTools: { tr: 'Bilgi ve görünüm ayarları', en: 'Information and display settings' },
  notFoundTitle: { tr: 'Sayfa bulunamadı', en: 'Page not found' },
  notFoundBody: { tr: 'Bu adreste bir sayfa yok. AVM kaldırılmış, adı değişmiş ya da bağlantı yanlış yazılmış olabilir.', en: 'There is no page at this address. The mall may have been removed or renamed, or the link may be mistyped.' },
  notFoundBack: { tr: 'AVM listesine dön', en: 'Back to the mall list' },
  titleHome: { tr: 'AVM listesi ve haritası', en: 'Mall list and map' },
  titleAbout: { tr: 'Veri, doğruluk ve gizlilik', en: 'Data, accuracy and privacy' },
  titleDemo: { tr: 'Demo AVM (örnek veri)', en: 'Demo AVM (sample data)' },
  nearMe: { tr: 'Yakınımda', en: 'Near me' },
  nearMeHint: { tr: 'Konumunuz yalnızca bu cihazda, listeyi sıralamak için kullanılır; hiçbir yere gönderilmez ve saklanmaz.', en: 'Your location is used on this device only, to sort the list; it is not sent anywhere and not stored.' },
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
  pickHint: { tr: 'Başlangıç için haritada bir koridora ya da bir mağazaya dokunun.', en: 'Tap a corridor or a store on the map to set your start.' },
  pointOnMap: { tr: 'Haritada seçilen nokta', en: 'Point picked on the map' },
  entrances: { tr: 'Girişler', en: 'Entrances' },
  swap: { tr: 'Yer değiştir', en: 'Swap' },
  routeFastest: { tr: 'En hızlı', en: 'Fastest' },
  routeStepFree: { tr: 'Basamaksız', en: 'Step-free' },
  routeNoEscalator: { tr: 'Bebek arabası', en: 'Stroller' },
  routeStepFreeHint: { tr: 'Yalnızca asansör ve rampa; basamak yok.', en: 'Lifts and ramps only; no steps.' },
  routeNoEscalatorHint: { tr: 'Yürüyen merdiven ve merdiven yok; asansör, rampa ve yürüyen bant kullanılır.', en: 'No escalators or stairs; uses lifts, ramps and travelators.' },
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
  reportThanks: { tr: 'Teşekkürler. Bildiriminiz bu cihazda saklandı. Bir kişi inceleyip onaylamadan haritada hiçbir şey değişmez.', en: 'Thank you. Your report is stored on this device. Nothing on the map changes until a person has checked it.' },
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
  skipToMap: { tr: 'Listeyi atla, haritaya geç', en: 'Skip the list, go to the map' },
  skipToContent: { tr: 'İçeriğe geç', en: 'Skip to content' },
  loading: { tr: 'Yükleniyor…', en: 'Loading…' },
  place: { tr: 'Yer', en: 'Place' },
  selected: { tr: 'seçili', en: 'selected' },
  mallInfo: { tr: 'AVM bilgileri', en: 'Mall information' },
  indoorMap: { tr: 'İç mekân haritası', en: 'Indoor map' },
  km: { tr: 'km', en: 'km' },
  needs: { tr: 'Sıradaki adım', en: 'Next step' },
  // ---- indoor map screen: added after the independent check of the prototype ----
  phone: { tr: 'Telefon', en: 'Phone' },
  clearSearch: { tr: 'Aramayı temizle', en: 'Clear search' },
  routeOption: { tr: 'Rota seçeneği', en: 'Route option' },
  routeFastestHint: { tr: 'Merdiven, yürüyen merdiven ve asansör kullanılabilir.', en: 'May use stairs, escalators and lifts.' },
  stepOf: { tr: 'Adım', en: 'Step' },
  startLabel: { tr: 'Başlangıç', en: 'Start' },
  startRemove: { tr: 'Başlangıcı kaldır', en: 'Remove the start' },
  startNext: { tr: 'Şimdi gideceğiniz yeri arayın ya da haritada seçin.', en: 'Now search for your destination, or pick it on the map.' },
  linkBadFrom: { tr: 'Bağlantıdaki başlangıç noktası bu AVM\'de bulunamadı; başlangıç ayarlanmadı.', en: 'The starting point in the link was not found in this mall; no start was set.' },
  linkBadTo: { tr: 'Bağlantıdaki varış noktası bu AVM\'de bulunamadı; rota açılmadı.', en: 'The destination in the link was not found in this mall; no route was opened.' },
  linkBadLevel: { tr: 'Bağlantıdaki kat bu AVM\'de yok; varsayılan kat gösteriliyor.', en: 'The floor in the link does not exist in this mall; the default floor is shown.' },
  pickCancel: { tr: 'Vazgeç', en: 'Cancel' },
  pickOutside: { tr: 'Seçtiğiniz nokta binanın dışında. Bina içinde bir yere dokunun.', en: 'That point is outside the building. Tap a place inside it.' },
  pickNotWalkable: { tr: 'Buradan başlanamaz. Bir koridora ya da bir mağazaya dokunun.', en: 'A route cannot start there. Tap a corridor or a store.' },
  pickNoPlan: { tr: 'Bu katın planı yok; başlangıç noktası burada seçilemez. Planı olan bir kata geçin.', en: 'This floor has no plan, so a start cannot be picked on it. Switch to a floor that has one.' },
  floorNoPlanMap: { tr: 'Bu katın planı henüz sayısallaştırılmadı. Mağaza rehberindeki kayıtlar liste görünümünde.', en: 'This floor has not been digitised yet. Its directory entries are in the list view.' },
  near: { tr: '{x} yakınında', en: 'near {x}' },
  nearLabel: { tr: 'Yakınında', en: 'Near' },
  zoomIn: { tr: 'Yakınlaştır', en: 'Zoom in' },
  zoomOut: { tr: 'Uzaklaştır', en: 'Zoom out' },
  resetView: { tr: 'Tüm binayı göster', en: 'Show the whole building' },
  mapControls: { tr: 'Harita denetimleri', en: 'Map controls' },
  sampleAttribution: { tr: 'Demo AVM: yapay örnek veri (üçüncü taraf kaynağı yok).', en: 'Demo AVM: synthetic sample data (no third-party source).' },
  legendCategoryCue: { tr: 'Haritada her mağaza, kategorisinin simgesiyle işaretlidir; kategori yalnızca renkle gösterilmez.', en: 'On the map every store carries the pictogram of its category; category is never shown by colour alone.' },
  legendUnknownEscalator: { tr: 'Yürüyen merdiven, yönü doğrulanmadı (soru işaretli) — rotalarda kullanılmaz', en: 'Escalator, direction not verified (question mark) — not used in routes' },
  reportAbout: { tr: 'Konu', en: 'About' },
  reportChooseType: { tr: 'Seçin…', en: 'Choose…' },
  reportNeedsContent: { tr: 'Bir sorun türü seçin ya da bir açıklama yazın.', en: 'Choose a problem type or write a description.' },
  reportOtherNeedsNote: { tr: '“Diğer” için kısa bir açıklama yazın.', en: 'Please describe the problem when you choose “Other”.' },
  reportPhotoHint: { tr: 'Fotoğraf çekebilir ya da galeriden seçebilirsiniz. Küçültülmüş bir kopyası bildirimle birlikte yalnızca bu cihazda saklanır.', en: 'Take a photo or choose one from your gallery. A reduced copy is kept with the report, on this device only.' },
  reportPhotoNotKept: { tr: 'Fotoğraf saklanamadı; bildirim fotoğrafsız kaydedildi.', en: 'The photo could not be kept; the report was saved without it.' },
  reportNotStored: { tr: 'Cihaz depolaması kullanılamıyor: bildirim yalnızca bu sayfa açıkken görünür.', en: 'Device storage is unavailable: the report exists only while this page is open.' },
  reportQueueLater: { tr: 'İnceleme kuyruğu yönetim uygulamasıyla birlikte gelecek; o zamana kadar hiçbir bildirim bir yere gönderilmez.', en: 'A review queue comes with the admin app; until then no report is sent anywhere.' },
  reportPhotoKept: { tr: 'Fotoğrafın küçültülmüş kopyası', en: 'Reduced copy of the photo' },
  myReports: { tr: 'Bildirimlerim', en: 'My reports' },
  myReportsEmpty: { tr: 'Bu cihazda saklanan bildirim yok.', en: 'No reports are stored on this device.' },
  reportDelete: { tr: 'Bildirimi sil', en: 'Delete report' },
  reportNew: { tr: 'Yeni bildirim', en: 'New report' },
  reportNoNote: { tr: 'Açıklama yok', en: 'No description' },
  copyLink: { tr: 'Bağlantıyı kopyala', en: 'Copy link' },
  linkCopied: { tr: 'Bağlantı kopyalandı.', en: 'Link copied.' },
  // Cross-cutting additions: search results without a position, a route to where one already is, emergency exits.
  notOnMapYet: { tr: 'Haritada henüz yeri yok', en: 'Not on the map yet' },
  notOnMapYetHint: { tr: 'AVM rehberinde yer alıyor; bulunduğu katın planı henüz hazırlanmadı. Haritada gösterilemez, yol tarifi verilemez.', en: 'Listed in the mall directory; the plan of its floor is not ready yet. It cannot be shown on the map or routed to.' },
  showFloor: { tr: 'Katı göster', en: 'Show the floor' },
  emergencyOnly: { tr: 'Yalnızca acil durumda', en: 'For emergencies only' },
  emergencyExitNote: { tr: 'Acil çıkış: yalnızca acil durumda kullanılır. Yol tarifi buraya verilmez, hiçbir rota buradan geçmez.', en: 'Emergency exit: for emergencies only. No directions are given to it and no route passes through it.' },
  publishedIn: { tr: 'AVM\'nin yayımladığı yer', en: 'Published by the mall in' },
  legendEmergencyExit: { tr: 'Acil çıkış: yalnızca AVM yayımlıyorsa gösterilir; rotalarda hiç kullanılmaz', en: 'Emergency exit: shown only where the mall publishes it; never used in routes' },
  linkNotRoutableFrom: { tr: 'Bağlantıdaki başlangıç noktasından yol tarifi verilemez; başlangıç ayarlanmadı.', en: 'No directions can start at the place in the link; no start was set.' },
  linkNotRoutableTo: { tr: 'Bağlantıdaki yere yol tarifi verilemez; rota açılmadı.', en: 'No directions can be given to the place in the link; no route was opened.' },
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
