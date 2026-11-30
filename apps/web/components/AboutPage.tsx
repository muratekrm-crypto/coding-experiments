'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { Icon } from '@/lib/icons';
import { OsmCredit } from './OsmCredit';
import { PageTitle } from './PageTitle';

/*
 * The privacy section says what this prototype does today, and every sentence
 * of it is checked by a test or by the build: no cookie, no third-party
 * request, nothing fetched ahead of a click on the mall list. What a notice
 * under KVKK (art. 10) also has to say can only come from whoever will operate
 * the app, so those points are listed as open instead of being made up.
 */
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
      'AVM\'lerin çalışma saatleri, otopark ve toplu taşıma bilgileri için henüz kaynak toplanmamıştır; AVM sayfalarında "Bilinmiyor" olarak görünür.',
    ],
    sourcesTitle: 'Veri kaynakları ve lisanslar',
    osm: ' — Open Database License (ODbL) 1.0. AVM konumları ve ilçe sınırları OpenStreetMap\'ten alınmıştır; AVM kaydı bu yüzden aynı lisansla paylaşılır.',
    sources: [
      'Wikidata — CC0 1.0.',
      'AYD (Alışveriş Merkezleri ve Yatırımcıları Derneği) AVM rehberi — çapraz kontrol kaynağı.',
      'Vikipedi "İstanbul\'daki alışveriş merkezleri listesi" — CC BY-SA 4.0, yalnızca ipucu.',
      'Harita yazı tipi: Noto Sans — SIL Open Font License 1.1.',
      'Bu uygulama hiçbir AVM veya marka ile bağlantılı değildir.',
    ],
    privacyTitle: 'Gizlilik',
    privacyDraftTag: 'KVKK aydınlatma metni taslağı',
    privacyDraft:
      'Bu bölüm bir taslaktır. Uygulamayı işletecek kişi ya da kuruluş henüz belirlenmediği için bir aydınlatma metninde bulunması gereken bazı bilgiler eksiktir. İlk liste prototipin bugün ne yaptığını, ikinci liste yayından önce nelerin tamamlanması gerektiğini söyler.',
    privacyNowTitle: 'Prototip bugün ne yapıyor',
    privacy: [
      'Hesap, üyelik ya da sunucuya gönderilen bir form yoktur; sizden kişisel veri toplanmaz.',
      'Favorileriniz, park yeri notunuz, sorun bildirimleriniz ile dil ve karşıtlık tercihiniz yalnızca bu cihazın tarayıcı deposunda tutulur ve hiçbir yere gönderilmez. Tarayıcınızda bu sitenin verilerini silerek hepsini kaldırabilirsiniz.',
      'Konumunuz yalnızca "Yakınımda" düğmesine bastığınızda istenir ve yalnızca bu cihazda, listeyi yakınlığa göre sıralamak için kullanılır; hiçbir yere gönderilmez ve saklanmaz. AVM sayfaları siz açmadan önceden yüklenmez; bu yüzden nerede olduğunuz ya da ne aradığınız ağ isteklerinden de anlaşılamaz.',
      'Çerez, analitik, reklam ya da izleme kodu yoktur. Harita, yazı tipleri ve veriler bu siteden yüklenir; başka hiçbir sunucuya istek yapılmaz.',
      'Her web sitesinde olduğu gibi, açtığınız sayfalar bu sitenin sunucusundan istenir. Sunucu kayıtlarında (IP adresi, zaman, istenen sayfa) neyin, ne kadar süreyle tutulacağını işletmeci belirleyecektir.',
      'İç mekânda "mavi nokta" yalnızca gerçek iç mekân konumlama altyapısı (ör. BLE işaretçileri) olan AVM\'lerde gösterilir; GPS\'ten uydurulmaz.',
    ],
    privacyTodoTitle: 'Yayından önce tamamlanacaklar',
    privacyTodoIntro: 'Bunları yalnızca işletmeci sağlayabilir; burada tahminle doldurulmamıştır.',
    privacyTodo: [
      'Veri sorumlusunun kimliği ve iletişim bilgileri.',
      'Kişisel verilerin hangi amaçla işleneceği ve işlemenin hukuki sebebi.',
      'Verilerin kimlere ve hangi amaçla aktarılabileceği (barındırma hizmeti dâhil).',
      'Sunucu kayıtlarının ve inceleme kuyruğuna gönderilecek sorun bildirimlerinin saklama süreleri.',
      'KVKK\'nın 11. maddesindeki haklarınızı nasıl kullanabileceğiniz ve başvuru yolu.',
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
      'No source has been collected yet for the malls\' opening hours, parking or public transport; the mall pages show them as "Unknown".',
    ],
    sourcesTitle: 'Data sources and licences',
    osm: ' — Open Database License (ODbL) 1.0. Mall positions and district boundaries come from OpenStreetMap, so the mall registry is shared under the same licence.',
    sources: [
      'Wikidata — CC0 1.0.',
      'AYD (Turkish shopping-centre association) directory — used as a cross-reference.',
      'Turkish Wikipedia list of İstanbul malls — CC BY-SA 4.0, as a lead only.',
      'Map font: Noto Sans — SIL Open Font License 1.1.',
      'This app is not affiliated with any mall or brand.',
    ],
    privacyTitle: 'Privacy',
    privacyDraftTag: 'draft notice under KVKK',
    privacyDraft:
      'This section is a draft. Who will operate the app has not been decided, so some of what a privacy notice must say is missing. The first list says what the prototype does today; the second says what has to be completed before launch.',
    privacyNowTitle: 'What the prototype does today',
    privacy: [
      'There is no account, no sign-up and no form that is sent to a server; no personal data is collected from you.',
      'Your favourites, parking note, problem reports and your language and contrast settings are kept in this device\'s browser storage only and are not sent anywhere. Clearing this site\'s data in your browser removes all of them.',
      'Your location is requested only when you press "Near me" and is used on this device only, to sort the list by distance; it is not sent anywhere and not stored. Mall pages are not fetched before you open them, so neither where you are nor what you search for can be read from the network requests either.',
      'There are no cookies and no analytics, advertising or tracking code. The map, the fonts and the data are loaded from this site; no request goes to any other server.',
      'As with any website, the pages you open are requested from this site\'s server. What its logs keep (IP address, time, page requested), and for how long, is for the operator to decide.',
      'An indoor "blue dot" is shown only where a mall has real indoor positioning (e.g. BLE beacons); it is never faked from GPS.',
    ],
    privacyTodoTitle: 'To be completed before launch',
    privacyTodoIntro: 'Only the operator can supply these; nothing here has been filled in by guesswork.',
    privacyTodo: [
      'The identity and contact details of the data controller.',
      'The purposes for which personal data will be processed, and the legal basis.',
      'To whom data may be transferred and for what purpose (including the hosting provider).',
      'Retention periods for server logs and for problem reports sent to the review queue.',
      'How to exercise your rights under article 11 of KVKK, and where to apply.',
    ],
  },
} as const;

export function AboutPage() {
  const { lang, t } = useI18n();
  const c = TEXT[lang];
  return (
    <article className="about">
      <PageTitle k="titleAbout" />
      <Link href="/" className="back" prefetch={false}><Icon name="left" size={16} /> {t('back')}</Link>
      <h1>{c.title}</h1>
      <h2>{c.ruleTitle}</h2>
      <ul>{c.rule.map((x) => <li key={x}>{x}</li>)}</ul>
      <h2>{c.stateTitle}</h2>
      <ul>{c.state.map((x) => <li key={x}>{x}</li>)}</ul>
      <h2>{c.sourcesTitle}</h2>
      <ul data-testid="about-sources">
        <li><OsmCredit />{c.osm}</li>
        {c.sources.map((x) => <li key={x}>{x}</li>)}
      </ul>
      <section aria-labelledby="privacy-h" data-testid="privacy">
        <h2 id="privacy-h">{c.privacyTitle} <span className="unverified-tag">{c.privacyDraftTag}</span></h2>
        <p>{c.privacyDraft}</p>
        <h3>{c.privacyNowTitle}</h3>
        <ul>{c.privacy.map((x) => <li key={x}>{x}</li>)}</ul>
        <h3>{c.privacyTodoTitle}</h3>
        <p className="muted">{c.privacyTodoIntro}</p>
        <ul data-testid="privacy-todo">{c.privacyTodo.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>
    </article>
  );
}
