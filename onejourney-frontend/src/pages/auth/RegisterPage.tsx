import { FormEvent, useState } from 'react';
import axios from 'axios';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthCard } from './LoginPage';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ fullName: '', email: '', phoneNumber: '', password: '', confirmPassword: '', acceptTerms: false });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const update = (key: keyof typeof form, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!form.acceptTerms) {
      setError('Please accept the terms to continue.');
      return;
    }
    setIsLoading(true);
    try {
      const response = await register(form);
      if (!response.success) {
        setError(response.errors.join(', ') || response.message);
        return;
      }
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(from || '/customer/dashboard', { replace: true });
    } catch (requestError) {
      if (axios.isAxiosError(requestError)) {
        const response = requestError.response?.data as { errors?: string[]; message?: string } | undefined;
        setError(response?.errors?.join(', ') || response?.message || 'Unable to create your account. Please try again.');
      } else {
        setError('Unable to create your account. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthCard title="Create your account" subtitle="Start your transparent banking journey.">
      <form onSubmit={submit} className="space-y-4">
        <Input placeholder="Full name" value={form.fullName} onChange={(e) => update('fullName', e.target.value)} required />
        <Input type="email" placeholder="Email address" value={form.email} onChange={(e) => update('email', e.target.value)} required />
        <Input type="tel" placeholder="Phone number" value={form.phoneNumber} onChange={(e) => update('phoneNumber', e.target.value)} required />
        <Input type="password" placeholder="Password" value={form.password} onChange={(e) => update('password', e.target.value)} minLength={8} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}" title="Use at least 8 characters with uppercase, lowercase, number, and special character." required />
        <p className="-mt-2 text-xs text-text-secondary">Use 8+ characters with uppercase, lowercase, a number, and a special character.</p>
        <Input type="password" placeholder="Confirm password" value={form.confirmPassword} onChange={(e) => update('confirmPassword', e.target.value)} required />
        <label className="flex gap-2 text-sm text-text-secondary">
          <input type="checkbox" checked={form.acceptTerms} onChange={(e) => update('acceptTerms', e.target.checked)} />
          I agree to the terms and privacy policy.
        </label>
        {error && <p className="text-sm text-danger">{error}</p>}
        <Button type="submit" className="w-full" isLoading={isLoading}>Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-text-secondary">
        Already registered? <Link className="text-accent hover:underline" to="/login">Sign in</Link>
      </p>
    </AuthCard>
  );
}
