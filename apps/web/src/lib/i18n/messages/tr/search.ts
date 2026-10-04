import type { Messages } from '../../types';
import type en from '../en/search';

export default {
  title: 'Ara',
  inputLabel: 'Çalışma alanında ara',
  placeholder: 'İş, proje, belge, kişi ara…',
  submit: 'Ara',
  everywhere: '“{query}” için her yerde ara',
  types: {
    all: 'Tümü',
    issue: 'İşler',
    project: 'Projeler',
    document: 'Belgeler',
    team: 'Ekipler',
    user: 'Kişiler',
    channel: 'Kanallar',
    message: 'Mesajlar',
  },
  filters: {
    type: 'Sonuç türü',
    team: 'Ekip',
    allTeams: 'Tüm ekipler',
    project: 'Proje',
    allProjects: 'Tüm projeler',
  },
  results: {
    zero: 'Sonuç yok',
    one: '{count} sonuç',
    other: '{count} sonuç',
  },
  groupHeading: '{type} ({count})',
  resultsLabel: 'Arama sonuçları',
  noResultsTitle: '“{query}” için sonuç bulunamadı',
  noResultsBody:
    'Başka kelimeler deneyin, filtreleri kaldırın veya ENG-42 gibi bir iş kimliği arayın.',
  emptyTitle: 'Çalışma alanınızda arayın',
  emptyBody:
    'İşleri, projeleri, belgeleri, mesajları, kişileri ve ekipleri bulun. Tam ifade için "tırnak", bir kelimeyi dışlamak için -kelime kullanın.',
  recent: {
    title: 'Son aramalar',
    clear: 'Temizle',
    clearLabel: 'Son aramaları temizle',
    none: 'Son aramalarınız burada görünür.',
  },
  error: 'Arama başarısız oldu. Lütfen tekrar deneyin.',
  tooLong: 'Arama metni en fazla {max} karakter olabilir.',
  searching: 'Aranıyor…',
  keyboardHint: 'Sonuçlar arasında ok tuşlarıyla gezinin, açmak için Enter tuşuna basın.',
  meta: {
    by: '{name} tarafından',
    inChannel: '{channel} içinde',
    inSpace: '{space} alanında',
    directMessage: 'Doğrudan mesaj',
    privateTeam: 'Özel',
  },
} satisfies Messages<typeof en>;
