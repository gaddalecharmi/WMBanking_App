import { AppShell } from '@/components/shared/AppShell';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/context/AuthContext';

export default function ProfilePage() {
  const { user } = useAuth();

  return (
    <AppShell>
      <section className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-bold text-primary">Your profile</h1>
        <Card className="mt-8 space-y-5 p-6">
          <ProfileRow label="Full name" value={user?.fullName} />
          <ProfileRow label="Email" value={user?.email} />
          <ProfileRow label="Role" value={user?.role} />
        </Card>
      </section>
    </AppShell>
  );
}

function ProfileRow({ label, value }: { label: string; value?: string }) {
  return <div><p className="text-xs uppercase tracking-wide text-text-secondary">{label}</p><p className="mt-1 text-primary">{value || 'Not provided'}</p></div>;
}
