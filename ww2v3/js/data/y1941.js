/* The Second World War, month by month — 1941 (DATA-B). ES5, IIFE, loads in any order. */
(function () {
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];
  W.years.push({
    y: 1941,
    title: { en: "The War Becomes a World War", tr: "Savaş Dünya Savaşına Dönüşüyor" },
    intro: {
      en: "In 1941 the war burst out of Europe. Britain, alone at the start of the year, gained two giant partners when Hitler invaded the Soviet Union in June and Japan attacked the United States in December. Behind the German lines in the east, the murder of Europe’s Jews became systematic, first with bullets and then with gas. Türkiye, squeezed between the warring blocs, signed treaties with both sides and stayed out of the fighting.",
      tr: "1941’de savaş Avrupa’nın sınırlarını aştı. Yılın başında yalnız kalan İngiltere, haziranda Hitler’in Sovyetler Birliği’ne, aralıkta da Japonya’nın Amerika Birleşik Devletleri’ne saldırmasıyla iki dev ortak kazandı. Doğuda Alman cephesinin gerisinde Avrupa Yahudilerinin katli önce kurşunla, sonra gazla sistemli bir hâl aldı. Savaşan iki blok arasında sıkışan Türkiye her iki tarafla da anlaşmalar imzaladı ve savaşın dışında kalmayı başardı."
    },
    months: [
