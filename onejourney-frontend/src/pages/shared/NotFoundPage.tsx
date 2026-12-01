import { useNavigate } from 'react-router-dom';
import { AppShell } from '@/components/shared/AppShell';
import { Button } from '@/components/ui/Button';
import { FileQuestion } from 'lucide-react';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <div className="w-16 h-16 rounded-full bg-accent-light text-accent flex items-center justify-center mx-auto mb-5">
          <FileQuestion className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-bold text-primary">Page Not Found</h1>
        <p className="mt-2 text-sm text-text-secondary">
          The page you are looking for does not exist or has been moved.
        </p>
        <Button className="mt-6" onClick={() => navigate('/welcome')}>Go to Welcome Page</Button>
      </div>
    </AppShell>
  );
}

