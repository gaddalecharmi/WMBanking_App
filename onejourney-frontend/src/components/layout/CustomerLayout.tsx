import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import {
  Landmark,
  LayoutDashboard,
  Wallet,
  ShoppingBag,
  FileText,
  ShieldCheck,
  Bell,
  LifeBuoy,
  UserCog,
  Search,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface CustomerLayoutProps {
  children: React.ReactNode;
  unreadCount?: number;
}

const navItems = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'My Accounts', path: '/accounts', icon: Wallet },
  { label: 'Products & Services', path: '/products', icon: ShoppingBag },
  { label: 'My Applications', path: '/applications', icon: FileText },
  { label: 'KYC & Documents', path: '/kyc-documents', icon: ShieldCheck },
  { label: 'Notifications', path: '/notifications', icon: Bell },
  { label: 'Customer Support', path: '/support', icon: LifeBuoy },
  { label: 'Profile & Settings', path: '/profile', icon: UserCog },
];

export function CustomerLayout({ children, unreadCount = 0 }: CustomerLayoutProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    if (q.includes('account') || q.includes('balance')) navigate('/accounts');
    else if (q.includes('loan') || q.includes('card') || q.includes('deposit') || q.includes('product')) navigate('/products');
    else if (q.includes('kyc') || q.includes('doc')) navigate('/kyc-documents');
    else if (q.includes('support') || q.includes('ticket') || q.includes('help')) navigate('/support');
    else if (q.includes('notif')) navigate('/notifications');
    else if (q.includes('profile') || q.includes('mpin')) navigate('/profile');
    else navigate('/applications');
    setSearchQuery('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Demo Notice Banner */}
      <div className="bg-[#10243D] text-white text-xs py-1.5 px-4 text-center flex items-center justify-center gap-2 z-50">
        <ShieldCheck className="h-3.5 w-3.5 text-accent shrink-0" />
        <span>
          <strong>DEMO MODE:</strong> This application is not connected to real banking systems. All balances &amp; transactions are fictional.
        </span>
      </div>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#142B4A] text-white shrink-0">
          <div className="h-16 flex items-center gap-2.5 px-6 border-b border-white/10">
            <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
              <Landmark className="h-4 w-4 text-white" />
            </div>
            <div className="leading-tight">
              <span className="font-bold text-base tracking-tight">OneBank</span>
              <span className="block text-[10px] text-accent font-medium">EaseBanking Portal</span>
            </div>
          </div>

          <nav className="flex-1 px-3 py-5 space-y-1">
            {navItems.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    'flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors',
                    active
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  )}
                >
                  <span className="flex items-center gap-3">
                    <item.icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.path === '/notifications' && unreadCount > 0 && (
                    <span className="rounded-full bg-danger px-2 py-0.5 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="p-4 border-t border-white/10">
            <div className="rounded-xl bg-white/5 p-3 text-xs">
              <p className="font-semibold text-white truncate">{user?.fullName}</p>
              <p className="text-white/60 truncate mt-0.5">{user?.email}</p>
            </div>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
            <aside className="relative z-10 w-64 bg-[#142B4A] text-white flex flex-col">
              <div className="h-16 flex items-center justify-between px-5 border-b border-white/10">
                <span className="font-bold text-base">OneBank</span>
                <button onClick={() => setMobileOpen(false)} className="p-1 text-white/70 hover:text-white">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 px-3 py-4 space-y-1">
                {navItems.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium',
                      location.pathname === item.path ? 'bg-accent text-white' : 'text-white/75 hover:bg-white/10'
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                ))}
              </nav>
            </aside>
          </div>
        )}

        {/* Main Content Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Header */}
          <header className="h-16 bg-white border-b border-border px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
            <div className="flex items-center gap-3 flex-1">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-lg text-primary hover:bg-background"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>

              <form onSubmit={handleSearch} className="hidden sm:flex items-center relative max-w-md w-full">
                <Search className="h-4 w-4 text-text-secondary absolute left-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search banking services (loans, accounts, KYC, support)..."
                  className="w-full h-9 pl-9 pr-4 rounded-lg border border-border bg-background text-xs text-primary placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
              </form>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/notifications')}
                className="relative p-2 rounded-lg text-text-secondary hover:text-primary hover:bg-background"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-danger" />
                )}
              </button>

              <div className="hidden md:flex items-center gap-2 pl-2 border-l border-border">
                <div className="w-8 h-8 rounded-full bg-accent-light text-accent font-bold text-xs flex items-center justify-center">
                  {user?.fullName?.charAt(0) ?? 'C'}
                </div>
                <span className="text-xs font-semibold text-primary">{user?.fullName}</span>
              </div>

              <Button variant="outline" size="sm" onClick={logout}>
                <LogOut className="h-3.5 w-3.5" /> Logout
              </Button>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}

