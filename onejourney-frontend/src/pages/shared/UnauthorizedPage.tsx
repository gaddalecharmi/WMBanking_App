import { useNavigate } from 'react-router-dom';
import { AppShell } from '@/components/shared/AppShell';
import { Button } from '@/components/ui/Button';
import { ShieldOff } from 'lucide-react';

export default function UnauthorizedPage() {
  const navigate = useNavigate();
  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <div className="w-16 h-16 rounded-full bg-danger/10 text-danger flex items-center justify-center mx-auto mb-5">
          <ShieldOff className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-bold text-primary">Access Denied</h1>
        <p className="mt-2 text-sm text-text-secondary">
          You do not have permission to view this page. Please sign in with an authorized account.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="outline" onClick={() => navigate('/welcome')}>Back to Home</Button>
          <Button onClick={() => navigate('/login')}>Sign In</Button>
        </div>
      </div>
    </AppShell>
  );
}

