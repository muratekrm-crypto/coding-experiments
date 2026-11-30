import type { Metadata } from 'next';
import { AboutPage } from '@/components/AboutPage';

export const metadata: Metadata = { title: 'Veri, doğruluk ve gizlilik' };

export default function Page() {
  return <AboutPage />;
}
