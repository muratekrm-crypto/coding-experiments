import type { Messages } from '../../types';
import type en from '../en/landing';

export default {
  metaDescription: 'İşi tek bir yerde planlayın, belgeleyin ve tartışın.',
  accountNav: 'Hesap',
  signIn: 'Giriş yap',
  getStarted: 'Hemen başla',
  headline: 'İşi tek bir yerde planlayın, yazın ve konuşun.',
  intro:
    'NEXUS; görevleri, projeleri, yol haritalarını, belgeleri, veritabanlarını ve takım sohbetini gerçek zamanlı iş birliği ve klavye öncelikli hızla bir araya getirir.',
  createWorkspace: 'Çalışma alanınızı oluşturun',
  features: {
    issues: {
      title: 'Görevler ve panolar',
      body: 'Özel iş akışları, öncelikler, tahminler, alt görevler ve sürükle-bırak panolar.',
    },
    projects: {
      title: 'Projeler ve yol haritaları',
      body: 'Takımlar arasında kilometre taşları, bağımlılıklar, durum güncellemeleri ve zaman çizelgeleri.',
    },
    docs: {
      title: 'Ortak belgeler',
      body: 'İç içe sayfalar, bahsetmeler, tablolar ve sürüm geçmişiyle gerçek zamanlı düzenleme.',
    },
    databases: {
      title: 'Veritabanları',
      body: 'Her türlü yapılandırılmış veri için tipli özellikler, filtreler, sıralamalar ve pano görünümleri.',
    },
    chat: {
      title: 'Takım sohbeti',
      body: 'Kanallar, konular, tepkiler ve bahsetmeler; ilgili işin hemen yanında.',
    },
    api: {
      title: 'Otomasyon ve API',
      body: 'Kurallar, webhook’lar, kapsamlı anahtarlarla REST ve GraphQL API’leri.',
    },
  },
} satisfies Messages<typeof en>;
