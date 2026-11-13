import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AppShell } from '@/components/shared/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const response = await login({ email, password });
      if (!response.success) {
        setError(response.errors.join(', ') || response.message);
        return;
      }
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(from || '/customer/dashboard', { replace: true });
    } catch {
      setError('Unable to sign in. Check your details and try again.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AppShell>
      <AuthCard title="Welcome back" subtitle="Sign in to continue your banking journey.">
        <form onSubmit={submit} className="space-y-4">
          <Input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button type="submit" className="w-full" isLoading={isLoading}>Sign in</Button>
        </form>
        <p className="mt-6 text-center text-sm text-text-secondary">
          New here? <Link className="text-accent hover:underline" to="/register" state={location.state}>Create an account</Link>
        </p>
      </AuthCard>
    </AppShell>
  );
}

export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="flex min-h-[calc(100vh-73px)] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md p-8">
        <h1 className="text-2xl font-bold text-primary">{title}</h1>
        <p className="mt-2 text-sm text-text-secondary">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </Card>
    </section>
  );
}
