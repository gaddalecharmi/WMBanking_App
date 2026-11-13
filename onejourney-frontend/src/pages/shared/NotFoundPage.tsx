import { Link } from 'react-router-dom';
import { AppShell } from '@/components/shared/AppShell';

export default function NotFoundPage() {
  return <AppShell><section className="mx-auto max-w-xl px-4 py-20 text-center"><h1 className="text-4xl font-bold text-primary">Page not found</h1><p className="mt-3 text-text-secondary">The address you entered does not exist.</p><Link className="mt-6 inline-block text-accent hover:underline" to="/">Return home</Link></section></AppShell>;
}
