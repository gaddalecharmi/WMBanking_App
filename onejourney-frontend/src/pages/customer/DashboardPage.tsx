import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '@/components/shared/AppShell';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <AppShell>
      <section className="mx-auto max-w-6xl px-4 py-12">
        <p className="text-sm text-accent">Customer dashboard</p>
        <h1 className="mt-2 text-4xl font-bold text-primary">Welcome, {user?.fullName}</h1>
        <p className="mt-3 text-text-secondary">Everything you need for your banking journey in one place.</p>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <Card className="p-6"><p className="text-sm text-text-secondary">Active applications</p><p className="mt-2 text-3xl font-bold text-primary">0</p></Card>
          <Card className="p-6"><p className="text-sm text-text-secondary">Pending actions</p><p className="mt-2 text-3xl font-bold text-primary">0</p></Card>
          <Card className="p-6"><p className="text-sm text-text-secondary">Documents verified</p><p className="mt-2 text-3xl font-bold text-primary">0</p></Card>
        </div>
        <div className="mt-8 flex flex-wrap gap-4">
          <Button onClick={() => navigate('/customer/products')}>Explore products</Button>
          <Link to="/customer/profile"><Button variant="outline">View profile</Button></Link>
        </div>
      </section>
    </AppShell>
  );
}
