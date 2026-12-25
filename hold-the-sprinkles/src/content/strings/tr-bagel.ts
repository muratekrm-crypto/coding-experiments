// The everything bagel's words in Turkish: second wordings for the lines of tr.ts that read otherwise while a bagel is
// on screen (en-bagel.ts says how). The two languages need not change the same lines.
//
// It is a "bagel" everywhere, and nowhere a simit. The order plays on "her şeyli" (with everything on it, as a sandwich
// is ordered) and its opposite, "hiçbir şeysiz". Glazür is two things here, as in English: krem peynir above, kabuk (the crust)
// once it is clean. Sprinkles are still "şeker", by rule 4.

import type { StrKey } from './en.ts';

export const TR_BAGEL: Partial<Record<StrKey, string>> = {
  // --- the order, and how it ends ---
  'ticket.order.item': '1 HER ŞEYLİ BAGEL',
  'ticket.order.note': 'HİÇBİR ŞEYSİZ',
  'ticket.order.stamp': 'HER ŞEYİ VAR',
  'ticket.last.line': '"Aslında... ben donut istemiştim."',
  'receipt.stamp': 'HİÇBİR ŞEYSİZ OLDU',
  'receipt.start': 'Kart basıldığında bagelde',
  'receipt.left': 'Bagelde kalan',
  'receipt.review.5': '"Tam istediğim gibi. Hiçbir şeyi yok. Saç teli de yok."',
  'receipt.review.4': '"Tam istediğim gibi. Hiçbir şeyi yok. Bir saç teli var."',
  'receipt.close': 'Bagele dön',
  'trial.kept': 'Bagel bıraktığınız gibi duruyor.',

  // --- the ground ---
  'sign.edge': 'KREM PEYNİRİN SONU\nÖtesi yalnız personele.\nÖtesi yok.',
  'hud.edge': 'Krem peynirin sonu',
  'hud.place.bad.edge': 'Krem peynirin kenarına fazla yakın.',
  'hud.place.bad.far': 'Fazla uzak. Yakındaki krem peynire bakın.',
  'hud.fanEdge': 'Esintinin ineceği krem peynir yok.',
  'hud.fanAim': 'Kumandayı krem peynire doğrultun.',
  'hud.placed.flag': 'Bayrak dikildi. Sürü çevresindeki krem peynirde çalışıyor.',
  'hint.fan': 'Krem peynire doğrultup {key} tuşuna basın: tavan vantilatörünün esintisi orada uzun bir şerit temizler.',
  'map.legend.clean': 'Temiz kabuk',

  // --- order tickets ---
  'hud.ticketGone': 'Bir sipariş bagelde kalandan fazlasını istiyordu. Raydan indirildi.',
  'tickets.empty': 'Ray boş. Bagel temizlendikçe yeni fişler basılır.',
  'ticket.tut.tile.prompt': 'Küçük bir kareyi kabuğu görünene kadar temizleyin',
  'ticket.tut.pluck.note': 'Susam da şekerden sayılır. Bkz. kural 4. - Yönetim',
  'ticket.red200.order': '{n} altın sarısı susam',
  'ticket.dark2k.order': '{n} Karaman kimyonu tohumu',
  'ticket.dark2k.note': 'Bir moka için. İki kere sorduk.',
  'ticket.tiles15.note': 'Kabuğu görmek istiyorlar. Kontrol amaçlı.',
  'ticket.mint4k.order': '{n} taze soğan pulu',
  'ticket.blue6k.order': '{n} mavi haşhaş tohumu',
  'ticket.yellow18k.order': '{n} sarı biber halkası',
  'ticket.blush30k.order': '{n} pembe biber tanesi',
  'ticket.pistachio50k.order': '{n} kabak çekirdeği',
  'ticket.toasted80k.order': '{n} yanık sarımsak cipsi',
  'ticket.toasted80k.note': 'Altın sarısı değil. Yanığı.',
  'ticket.aqua70k.order': '{n} mavi tuz kristali',

  // --- house rules and milestones ---
  'perk.glazeSkate.name': 'Kabuk pateni',
  'perk.fanBounce.rule': 'Krem peynirin kenarına varan esinti sönmek yerine bir kez, aynalanarak geri döner.',
  'milestone.share': 'Bagelin {p} kadarı temiz',
  'milestone.line.share.100': 'Kapıdan bakınca hâlâ her şeyi üstünde.',
  'milestone.line.share.160': 'Alttaki kabuk çok güzelmiş, öyle diyorlar.',
  'milestone.line.share.500': 'Yarısı her şeyli, yarısı hiçbir şeysiz. Resmen başka bir bagel.',
  'milestone.line.left.100': 'Bagelin yanında kimse nefes almıyor.',

  // --- the Supply Locker ---
  'cat.needsShare': 'Bagelin {p} kadarı temizlenince gelir',
  'cat.scraper.unlock.flavour': 'Kar küreği gibi itilir. Kar dediğiniz de susam.',
  'cat.legs.permits.desc': "Krem peynire konacak bir boru ağzı daha. Tezgâh'a dönmeden orada boşaltın.",
  'cat.crew.bots.flavour': 'Masa toplamak işi. Bu masa bir bagel.',
  'cat.crew.postCount.flavour': 'Tohumların arasına dikildi. Büyümeyecek.',
  'cat.crew.flies.desc': 'Sizi izleyen bir sürü: aletinizin aldığının bir payını da yanınızdaki krem peynirden alır.',

  // --- Lost & Found ---
  'lf.sub': 'Bagelin şimdiye kadar geri verdikleri, çıktıkları bölgeye göre. Her birinin bonusu vardiya boyunca geçerli.',
  'find.pearlEarring.line': 'Karabiber değil. Bakıldı.',

  // --- the Employee Handbook ---
  'hb.job.l1': 'Bagelin üstünde {total} şeker var. Hepsi kalkacak.',
  'hb.job.l5': 'Kural 4. Krem peynirin üstündeki her şey şekerdir. Kural 5. Buna şeker olmayan şeyler de dahildir.',
  'hb.contract.l1': "Pozisyon: en yeni eleman. Görev: Masa 7'deki bagelin şekerlerini almak. Hepsini.",
  'hb.contract.l2': 'Ücret: alınan şeker başına {rate}. Yönetim bütün bagelin hesabını yaptı: kesintilerden önce {sum}.',
  'hb.tiles.l1': 'Krem peynir karolara bölünmüştür. Harita her karonun ne kadar temiz olduğunu gösterir.',
  'hb.zones.l1': 'Bagel {zones} bölgeye ayrılmıştır. Yalnızca sertifikalı bölgelerde çalışılır; bu, sizin için de ekibiniz için de geçerlidir.',
  'hb.clock.l3': 'Kural 15. Mola, mola kartından verilir ({pause}). Bagel bekler.',
  'hb.inlets.l1': "Her izin, krem peynire konacak bir boru ağzı daha demektir. Tezgâh'taki oluk gibi içine boşaltılır.",
  'hb.finds.l1': 'Şekerlerin altından bir şeyler çıkar. Üstündeki şekerler kalkınca kabuğun üstünde parıldayarak durur.',
  'hb.fork.l4': 'Kural 11. Çatal bir şeyler bulmak içindir. Bagel yemek için değil.',
  'hb.flies.l1': 'Sürü sizi izler. Aletiniz kendi işiyle ne alırsa, sürü de payı kadar fazlasını yanınızdaki ve arkanızdaki krem peynirden alır.',
  'hb.fan.l1': "Krem peynire doğrultup {gust} tuşuna basın; kumanda elinizdeyken ya da Cilacı'nın koltuğundayken aynı işi {use} görür: esinti oraya iner, uzun bir şerit boyunca sizden uzaklaşır.",
  'hb.fan.l2': 'En çok {gustReach} m öteye iner. Kumanda elinizdeyken ya da koltuktayken şeridi bagelin üstünde görünür, vantilatör toparlandıkça dolar.',
  'hb.fan.l4': 'Esinti krem peynirin kenarında ve sertifikasız bir bölgede söner; son şekere dokunmaz.',
};
