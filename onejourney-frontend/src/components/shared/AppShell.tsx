import { Link, useNavigate } from 'react-router-dom';
import { Landmark, ShieldCheck, LogOut, LayoutDashboard, Video, HelpCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Demo Notice Banner */}
      <div className="bg-primary text-white text-xs py-1.5 px-4 text-center flex items-center justify-center gap-2">
        <ShieldCheck className="h-3.5 w-3.5 text-accent shrink-0" />
        <span>
          <strong>DEMO MODE:</strong> This application is not connected to real banking systems. All accounts &amp; data are fictional.
        </span>
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 h-16">
          <Link to="/welcome" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary-light flex items-center justify-center shadow-sm">
              <Landmark className="h-5 w-5 text-white" />
            </div>
            <div className="leading-tight">
              <span className="text-lg font-bold text-primary tracking-tight">OneBank</span>
              <span className="block text-[11px] font-medium text-accent -mt-0.5">EaseBanking</span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <Link to="/welcome" className="text-text-secondary hover:text-primary transition-colors">Home</Link>
            <a href="/welcome#security" className="text-text-secondary hover:text-primary transition-colors">Security</a>
            <Link to="/help" className="text-text-secondary hover:text-primary transition-colors flex items-center gap-1">
              <HelpCircle className="h-4 w-4" /> Help
            </Link>
            <a href="/welcome#contact" className="text-text-secondary hover:text-primary transition-colors">Contact</a>
          </nav>

          <div className="flex items-center gap-3">
            {isAuthenticated && user ? (
              <>
                {user.role === 'Customer' && (
                  <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
                    <LayoutDashboard className="h-4 w-4" /> Dashboard
                  </Button>
                )}
                {(user.role === 'KycAgent' || user.role === 'Admin') && (
                  <Button variant="secondary" size="sm" onClick={() => navigate('/staff/video-kyc')}>
                    <Video className="h-4 w-4" /> Video KYC Portal
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={logout}>
                  <LogOut className="h-4 w-4" /> Logout
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
                  Login
                </Button>
                <Button size="sm" onClick={() => navigate('/open-account')}>
                  Open Account
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer id="contact" className="bg-primary text-white/80 border-t border-primary-light">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid sm:grid-cols-3 gap-8 text-sm">
            <div>
              <div className="flex items-center gap-2 text-white font-bold text-base mb-2">
                <Landmark className="h-5 w-5 text-accent" /> OneBank • EaseBanking
              </div>
              <p className="text-white/60 text-xs leading-relaxed">
                Banking made simple. Banking made secure. Student demonstration project — not a real financial institution.
              </p>
            </div>
            <div>
              <p className="text-white font-semibold mb-2">Quick Links</p>
              <ul className="space-y-1.5 text-xs">
                <li><Link to="/existing-customer" className="hover:text-accent">Existing Customer Registration</Link></li>
                <li><Link to="/open-account" className="hover:text-accent">New Account Video KYC</Link></li>
                <li><Link to="/login" className="hover:text-accent">MPIN &amp; Staff Login</Link></li>
                <li><Link to="/help" className="hover:text-accent">Help &amp; Security Tips</Link></li>
              </ul>
            </div>
            <div>
              <p className="text-white font-semibold mb-2">Demo Support</p>
              <p className="text-xs text-white/60">24x7 Demo Helpline: 1800-000-1234 (Fictional)</p>
              <p className="text-xs text-white/60 mt-1">Email: support@onebank.demo</p>
            </div>
          </div>
          <div className="mt-8 pt-6 border-t border-white/10 text-xs text-white/40 flex flex-col sm:flex-row justify-between gap-2">
            <span>&copy; {new Date().getFullYear()} OneBank EaseBanking (Demo Application).</span>
            <span>Demo Banking Application — Fictional Data Only</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
