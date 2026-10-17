// Static bilingual pages.
import { formatNumber, RELIABILITY, VERDICTS } from "./i18n.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function methodPage(lang, stats) {
  const tr = lang === "tr";
  const n = (x) => formatNumber(x || 0, lang);
  const rel = Object.entries(RELIABILITY).map(([k, v]) => `<dt><span class="rel ${k}">${esc(tr ? v[1] : v[0])}</span></dt><dd>${esc(tr ? v[3] : v[2])}</dd>`).join("");
  const ver = Object.entries(VERDICTS).map(([k, v]) => `<span class="stamp-inline ${k}">${esc(tr ? v[1] : v[0])}</span>`).join(" ");
  if (tr) return `
    <div class="eyebrow">Yöntem</div>
    <h1>Bu site nasıl hazırlandı</h1>
    <p>Site, Birinci Dünya Savaşı'nı ${n(stats.chapters)} bölümde anlatır: 1871–1914 arasını özetleyen bir prolog, Haziran 1914'ten Kasım 1918'e kadar her ay için bir bölüm ve 1918–1923 yıllarını, Lozan Antlaşması'na ve Türkiye Cumhuriyeti'nin kuruluşuna kadar anlatan bir epilog.</p>
    <h2>Araştırma</h2>
    <p>Bölümler savaş üzerine yazılmış temel akademik literatüre dayanır: Hew Strachan, Christopher Clark, Margaret MacMillan, David Stevenson, Alexander Watson, Eugene Rogan, Edward J. Erickson, Mustafa Aksakal, M. Şükrü Hanioğlu, Erik-Jan Zürcher ve daha pek çok tarihçinin eserleri; bunlara ek olarak antlaşma, telgraf ve emir gibi yayımlanmış belgeler ile hatıratlar. Her bölüm kendi kaynaklarını listeler. Bölümlerde toplam ${n(stats.sources)} ayrı kaynak gösterilmiştir${stats.bibliography ? `; ${n(stats.bibliography)} eserlik genel kaynakça bunlara ${n(stats.bibExtra ?? 0)} eser daha ekler, böylece site toplam ${n(stats.allSources ?? stats.sources)} ayrı esere dayanır` : ""}.</p>
    <p>İlber Ortaylı ve Celâl Şengör'ün eserlerine ve görüşlerine özellikle başvuruldu. Onlara yalnızca kaynağını gösterebildiğimiz görüşler atfedildi; ayrıntılar <a href="#scholars">ayrı sayfada</a>.</p>
    <h2>Doğruluk kontrolü</h2>
    <p>Her tarih, sayı ve alıntı mümkün olan her yerde ikinci bir kaynakla karşılaştırıldı. Ciddi tarihçilerin anlaşamadığı yerlerde, özellikle kayıp sayılarında, metin bir aralık verir ve bunu açıkça söyler. Her bölümün doğruluk kontrolü kısmı, yaygın bir ya da birkaç iddiayı sınar ve şu damgalardan birini vurur: ${ver}.</p>
    <p class="note">Sınırlar: Yazım sırasında canlı internet erişimi kısıtlıydı. Bu yüzden bazı ayrıntılar ikinci bir çevrimiçi kaynakla değil, literatür bilgisine dayanarak kontrol edildi. Emin olunamayan ayrıntılar metinden çıkarıldı ya da temkinli bir dille verildi.</p>
    <h2>Alıntılar</h2>
    <p>Her alıntının yanında güvenilirliğini gösteren bir etiket vardır:</p>
    <dl class="deflist">${rel}</dl>
    <h2>Filmler</h2>
    <p>Her bölümün kısa bir animasyon filmi vardır. Film, o ayın belirleyici gelişmesini sahneler: bir odada alınan bir karar, imzalanan bir antlaşma, şafakta bir çıkarma. Filmler tarayıcınızda WebGL ile canlı olarak oluşturulur ve gotik çizgi roman animasyonundan esinlenen karanlık, mürekkepli bir üslupla çizilir: sert gölgeler, tarama çizgileri, yağmur, duman ve lamba ışığı. Ses yoktur; altyazılar sitenin dilinde görünür.</p>
    <p>Karakterler yalnızca o dönemde yazıya geçirilmiş ya da tanıkların aktardığı sözleri söyler. Her filmin sonunda bu sözlerin kaynakları listelenir. Yüzler, odalar ve manzaralar fotoğraf ve tasvirlere dayanan sanatsal canlandırmalardır, portre değildir. Şiddet sahneleri kan ve vahşet göstermeden, ölçülü biçimde verilir.</p>
    <p>Mustafa Kemal, İsmet, Enver, Talat, Churchill, Lenin ve dönemin diğer önemli isimleri filmlerde ancak o ay gerçekten içinde bulundukları olaylarda görünür. Bir kişi bir filmde ilk kez göründüğünde ekranın köşesinde adı ve o tarihteki görevi ya da rütbesi yazar: 1915'te Yarbay Mustafa Kemal, 1918'de 7. Ordu Komutanı Mustafa Kemal Paşa; 1917'den önce Talat Bey, sonra Sadrazam Talat Paşa. Gerekirse sonraki adı da eklenir (sonradan Atatürk, sonradan İsmet İnönü).</p>
    <h2>Hassas konular</h2>
    <p>1915 Ermeni tehciri ve katliamları, Süryani, Rum ve Müslüman sivillerin kayıpları, Arap İsyanı ve tartışmalı diğer konular kanıtlarıyla ve akademik görüşlerin tüm yelpazesiyle anlatılır; gerektiğinde Türkiye Cumhuriyeti'nin resmî tutumu da belirtilir. Sayılar, kaynaklar ayrıştığında aralık olarak verilir.</p>
    <h2>Takvimler</h2>
    <p>Tüm tarihler günümüz takvimine (Gregoryen) göredir. Şubat 1918'e kadar Rusya'nın kullandığı Jülyen takvimi 13 gün geriydi; bu yüzden "Şubat" ve "Ekim" devrimleri bizim takvimimizde Mart ve Kasım'a düşer. Osmanlı Devleti'nin kullandığı Rumi takvim, önem taşıdığı yerlerde ayrıca belirtilir.</p>`;
  return `
    <div class="eyebrow">Method</div>
    <h1>How this site was made</h1>
    <p>The site tells the First World War in ${n(stats.chapters)} chapters: a prologue on the years 1871–1914, one chapter for every month from June 1914 to November 1918, and an epilogue on 1918–1923 that ends with the Treaty of Lausanne and the founding of the Republic of Turkey.</p>
    <h2>Research</h2>
    <p>The chapters are written from the standard scholarly literature on the war: the work of Hew Strachan, Christopher Clark, Margaret MacMillan, David Stevenson, Alexander Watson, Eugene Rogan, Edward J. Erickson, Mustafa Aksakal, M. Şükrü Hanioğlu, Erik-Jan Zürcher and many other historians, together with published documents such as treaties, telegrams and orders, and memoirs. Every chapter lists its own sources. Together the chapters cite ${n(stats.sources)} distinct sources${stats.bibliography ? `; the general bibliography of ${n(stats.bibliography)} works adds ${n(stats.bibExtra ?? 0)} more, so the site rests on ${n(stats.allSources ?? stats.sources)} distinct works in all` : ""}.</p>
    <p>The work of İlber Ortaylı and Celâl Şengör was consulted in particular. Only views we can cite are attributed to them; the details are on <a href="#scholars">their own page</a>.</p>
    <h2>Checking the facts</h2>
    <p>Every date, number and quotation was checked against a second source wherever possible. Where serious historians disagree, above all on casualty figures, the text gives a range and says so. Each chapter's fact check tests one or more popular claims and stamps each one ${ver}.</p>
    <p class="note">Limits: live web access was restricted while the chapters were written, so some details were checked against knowledge of the literature rather than a second online source. Details that could not be confirmed were removed or stated with caution.</p>
    <h2>Quotations</h2>
    <p>Every quotation carries a label that shows how reliable it is:</p>
    <dl class="deflist">${rel}</dl>
    <h2>The films</h2>
    <p>Every chapter has a short animated film. It stages the month's defining development: a decision taken in a room, a treaty signed, a landing at dawn. The films are rendered live in your browser with WebGL, drawn in a dark, inked style inspired by gothic comic-book animation: hard shadows, hatching, rain, smoke and lamplight. There is no sound; subtitles appear in the site's language.</p>
    <p>Characters speak only words that were written down at the time or recalled by witnesses, and each film ends with the sources of those words. Faces, rooms and landscapes are artistic reconstructions based on photographs and descriptions, not portraits. Violence is shown with restraint and without gore.</p>
    <p>Mustafa Kemal, İsmet, Enver, Talat, Churchill, Lenin and the other leading figures of the time appear only in events they really took part in that month. The first time a figure appears in a film, a card in the corner gives their name and their office or rank at that date: Lieutenant-Colonel Mustafa Kemal in 1915, Mustafa Kemal Pasha commanding the Seventh Army in 1918; Talat Bey before 1917, Grand Vizier Talat Pasha after. Where it helps, the card adds the name they took later (later Atatürk, later İsmet İnönü).</p>
    <h2>Sensitive subjects</h2>
    <p>The Armenian deportations and massacres of 1915, the losses of Assyrian, Greek and Muslim civilians, the Arab Revolt and other contested subjects are described with the evidence and the range of scholarly positions, including the official position of the Republic of Turkey where it applies. Numbers are given as ranges where sources differ.</p>
    <h2>Calendars</h2>
    <p>All dates follow the modern (Gregorian) calendar. Russia used the Julian calendar, 13 days behind, until February 1918, which is why its "February" and "October" revolutions fall in March and November on our calendar. The Ottoman Rumi calendar is mentioned where it matters.</p>`;
}
