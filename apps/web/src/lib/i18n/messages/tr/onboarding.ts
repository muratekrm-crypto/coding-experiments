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
} satisfies Messages<typeof en>;
