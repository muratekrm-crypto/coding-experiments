import type { Messages } from '../../types';
import type en from '../en/nav';

export default {
  primary: 'Ana menü',
  inbox: 'Gelen kutusu',
  myIssues: 'Görevlerim',
  projects: 'Projeler',
  calendar: 'Takvim',
  documents: 'Belgeler',
  chat: 'Sohbet',
  directMessages: 'Doğrudan mesajlar',
  dashboards: 'Panolar',
  automations: 'Otomasyonlar',
  settings: 'Ayarlar',
  search: 'Ara',
  commandPalette: 'Komut paleti',
  shortcuts: 'Klavye kısayolları',
  switchOrg: 'Organizasyon değiştir',
  createOrg: 'Organizasyon oluştur',
  openMenu: 'Menüyü aç',
  closeMenu: 'Menüyü kapat',
  account: 'Hesap',
  theme: 'Tema',
  themeSystem: 'Sistem',
  themeLight: 'Açık',
  themeDark: 'Koyu',
  language: 'Dil',
  newIssue: 'Yeni görev',
  shortcutGroups: { general: 'Genel', navigation: 'Gezinme', lists: 'Listeler' },
  listShortcuts: {
    next: 'Listede sonraki öğe',
    previous: 'Listede önceki öğe',
    open: 'Odaktaki öğeyi aç',
    select: 'Odaktaki öğeyi seç',
  },
  palette: {
    description:
      'Bir komut yazın veya arayın. Ok tuşlarıyla gezinin, çalıştırmak için Enter’a basın.',
    noResults: 'Sonuç yok',
    groups: {
      navigate: 'Git',
      organizations: 'Organizasyonlar',
      preferences: 'Tercihler',
      help: 'Yardım',
    },
  },
} satisfies Messages<typeof en>;
