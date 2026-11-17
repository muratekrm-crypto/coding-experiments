'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { Icon } from '@/lib/icons';

const TEXT = {
  tr: {
    title: 'Veri, doğruluk ve gizlilik',
    ruleTitle: 'Harita gerçeği birebir yansıtmalı',
    rule: [
      'Bu uygulamada gerçek bir AVM\'ye ait hiçbir çizgi tahminle ya da hafızadan çizilmez. Her özellik bir kaynağa, alınma tarihine, yönteme ve doğrulayan kişiye bağlanır.',
      'Doğrulanmamış bilgi "Doğrulanmadı", planı olmayan AVM "Kat planı hazırlanıyor" olarak gösterilir. Eksik ve dürüst, eksiksiz ve yanlıştan iyidir.',
      'Demo AVM kurgusaldır. Arayüzü, aramayı ve yol tarifini gerçek bir AVM çizmeden gösterebilmek için üretilmiştir ve her ekranda "Örnek veri" olarak işaretlenir.',
    ],
    stateTitle: 'Şu anki durum (Faz 0)',
    state: [
      'AVM kaydı kaynaklardan otomatik derlenmiş bir taslaktır; hiçbir satır henüz bir kişi tarafından doğrulanmamıştır.',
      'Gerçek AVM\'ler için kat planı yoktur. Yalnızca Demo AVM\'nin iç mekân haritası vardır.',
      'Veri kapsamı notları (A–E) resmî siteler taranarak makine tarafından verilmiştir.',
    ],
    sourcesTitle: 'Veri kaynakları ve lisanslar',
    sources: [
      '© OpenStreetMap katkıda bulunanları — ODbL 1.0 (AVM konumları, ilçe sınırları).',
      'Wikidata — CC0 1.0.',
      'AYD (Alışveriş Merkezleri ve Yatırımcıları Derneği) AVM rehberi — çapraz kontrol kaynağı.',
      'Vikipedi "İstanbul\'daki alışveriş merkezleri listesi" — CC BY-SA 4.0, yalnızca ipucu.',
      'Harita yazı tipi: Noto Sans — SIL Open Font License 1.1.',
      'Bu uygulama hiçbir AVM veya marka ile bağlantılı değildir.',
    ],
    privacyTitle: 'Gizlilik (KVKK taslak bilgilendirme)',
    privacy: [
      'Konumunuz yalnızca cihazınızda, listeyi yakınlığa göre sıralamak için kullanılır; sunucuya gönderilmez ve saklanmaz.',
      'Favoriler, park yeri notu ve sorun bildirimleri (prototipte) yalnızca bu cihazın tarayıcı deposunda tutulur.',
      'Açık rızanız olmadan izleme, reklam veya analitik çerezi kullanılmaz.',
      'İç mekânda "mavi nokta" yalnızca gerçek iç mekân konumlama (ör. BLE işaretçileri) olan AVM\'lerde gösterilir; GPS\'ten uydurulmaz.',
    ],
  },
  en: {
    title: 'Data, accuracy and privacy',
    ruleTitle: 'The map must match reality',
    rule: [
      'Nothing about a real mall is ever drawn from a guess or from memory in this app. Every feature is tied to a source, a retrieval date, a method and the person who verified it.',
      'Unverified information is shown as "Not verified", and a mall without a plan as "Floor plan in progress". Honest and partial beats complete and wrong.',
      'Demo AVM is fictional. It exists so that the interface, search and directions can be shown without drawing a real mall, and it is marked "Sample data" on every screen.',
    ],
    stateTitle: 'Where things stand (Phase 0)',
    state: [
      'The mall registry is a draft compiled automatically from the sources; no row has been verified by a person yet.',
      'There are no floor plans of real malls. Only Demo AVM has an indoor map.',
      'Data-coverage grades (A–E) were assigned by machine from the official websites.',
    ],
    sourcesTitle: 'Data sources and licences',
    sources: [
      '© OpenStreetMap contributors — ODbL 1.0 (mall positions, district boundaries).',
      'Wikidata — CC0 1.0.',
      'AYD (Turkish shopping-centre association) directory — used as a cross-reference.',
      'Turkish Wikipedia list of İstanbul malls — CC BY-SA 4.0, as a lead only.',
      'Map font: Noto Sans — SIL Open Font License 1.1.',
      'This app is not affiliated with any mall or brand.',
    ],
    privacyTitle: 'Privacy (draft notice under KVKK)',
    privacy: [
      'Your location is used on your device only, to sort the list by distance; it is not sent to a server or stored.',
      'Favourites, the parking note and problem reports (in this prototype) stay in this device\'s browser storage.',
      'No tracking, advertising or analytics cookies are used without your explicit consent.',
      'An indoor "blue dot" is shown only where a mall has real indoor positioning (e.g. BLE beacons); it is never faked from GPS.',
    ],
  },
} as const;

export function AboutPage() {
  const { lang, t } = useI18n();
  const c = TEXT[lang];
  return (
    <article className="about">
      <Link href="/" className="back"><Icon name="left" size={16} /> {t('back')}</Link>
      <h1>{c.title}</h1>
      <h2>{c.ruleTitle}</h2>
      <ul>{c.rule.map((x) => <li key={x}>{x}</li>)}</ul>
      <h2>{c.stateTitle}</h2>
      <ul>{c.state.map((x) => <li key={x}>{x}</li>)}</ul>
      <h2>{c.sourcesTitle}</h2>
      <ul>{c.sources.map((x) => <li key={x}>{x}</li>)}</ul>
      <h2>{c.privacyTitle}</h2>
      <ul>{c.privacy.map((x) => <li key={x}>{x}</li>)}</ul>
    </article>
  );
}
