import type { Metadata } from 'next';
import { NotFoundPage } from '@/components/NotFoundPage';

export const metadata: Metadata = { title: 'Sayfa bulunamadı' };

export default function NotFound() {
  return <NotFoundPage />;
}
