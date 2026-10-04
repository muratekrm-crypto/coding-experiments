import type { Messages } from '../../types';
import type en from '../en/onboarding';

export default {
  title: 'Organizasyonunuzu oluşturun',
  subtitle:
    'Bir organizasyon takımlarınızı, projelerinizi, belgelerinizi ve sohbetlerinizi barındırır.',
  orgName: 'Organizasyon adı',
  orgSlug: 'URL',
  slugHint: 'Küçük harf, rakam ve tire kullanın.',
  create: 'Organizasyon oluştur',
  creating: 'Oluşturuluyor…',
  pendingInvites: 'Davet edildiniz',
  noOrgs: 'Henüz hiçbir organizasyonun üyesi değilsiniz.',
  accept: 'Kabul et',
  acceptInvite: '{org} davetini kabul et',
  orCreate: 'Ya da yeni bir organizasyon oluşturun',
  verifyForInvites:
    'Adresinize gönderilen davetleri burada görmek için e-posta adresinizi doğrulayın (ya da davet e-postasındaki bağlantıyı açın).',
} satisfies Messages<typeof en>;
