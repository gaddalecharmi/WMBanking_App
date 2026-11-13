import { Link, useNavigate } from 'react-router-dom';
import { Landmark } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold text-primary">
            <Landmark className="h-6 w-6 text-accent" />
            One<span className="text-accent">Journey</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link to="/customer/products" className="text-text-secondary hover:text-primary">Products</Link>
            <Link to="/help" className="text-text-secondary hover:text-primary">Help</Link>
            {isAuthenticated ? (
              <>
                <Link to="/customer/dashboard" className="text-text-secondary hover:text-primary">
                  {user?.fullName ?? 'Dashboard'}
                </Link>
                {user?.role === 'Customer' && (
                  <>
                    <Link to="/customer/applications" className="text-text-secondary hover:text-primary">Applications</Link>
                    <Link to="/customer/support" className="text-text-secondary hover:text-primary">Support</Link>
                  </>
                )}
                {(user?.role === 'SupportAgent' || user?.role === 'Admin') && (
                  <Link to="/agent" className="text-text-secondary hover:text-primary">Agent workspace</Link>
                )}
                <Button size="sm" variant="ghost" onClick={() => { logout(); navigate('/'); }}>
                  Sign out
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={() => navigate('/login')}>Sign in</Button>
            )}
          </nav>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
