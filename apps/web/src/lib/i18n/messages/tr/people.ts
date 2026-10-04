import type { Messages } from '../../types';
import type en from '../en/people';

export default {
  title: 'Kişiler',
  profileOf: '{name} profili',
  role: 'Rol',
  email: 'E-posta',
  joined: '{when} katıldı',
  localTime: 'Yerel saat',
  localTimeValue: '{time} ({zone})',
  you: 'Siz',
  teams: 'Ekipler',
  noTeams: 'Görebildiğiniz hiçbir ekibin üyesi değil.',
  teamLead: 'Lider',
  openIssues: 'Atanmış açık işler',
  noIssues: 'Atanmış açık iş yok.',
  moreIssues: 'En son güncellenen {count} iş gösteriliyor.',
  activity: 'Son etkinlikler',
  noActivity: 'Görebildiğiniz bir son etkinlik yok.',
  notFoundTitle: 'Kişi bulunamadı',
  notFoundBody: 'Bu kişi bu kuruluşun üyesi değil.',
  backToMembers: 'Üyeler',
  loadError: 'Bu profil yüklenemedi.',
} satisfies Messages<typeof en>;
