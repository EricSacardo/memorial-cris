import type { Metadata } from 'next';
import Admin from '@/components/Admin';

export const metadata: Metadata = {
  title: 'Cuidar das memórias · Para sempre, Cris',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <Admin />;
}
