import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import {
  Landmark,
  ClipboardList,
  Video,
  MessageSquareText,
  ShieldAlert,
  LogOut,
  ShieldCheck,
  Menu,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function StaffLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isReviewer = user?.role === 'KycReviewer' || user?.role === 'KycAgent' || user?.role === 'Admin';
  const isSupport = user?.role === 'KycReviewer' || user?.role === 'KycAgent' || user?.role === 'SupportAgent' || user?.role === 'Admin';
  const isAdmin = user?.role === 'Admin';

  const navItems = [
    ...(isReviewer ? [{ label: 'Application Queue', path: '/staff/applications', icon: ClipboardList }] : []),
    ...(isReviewer ? [{ label: 'Video KYC Queue', path: '/staff/video-kyc', icon: Video }] : []),
    ...(isSupport ? [{ label: 'Support & AI Copilot', path: '/staff/support', icon: MessageSquareText }] : []),
    ...(isAdmin ? [{ label: 'Users & Audit Logs', path: '/staff/audit', icon: ShieldAlert }] : []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="bg-[#10243D] text-white text-xs py-1.5 px-4 text-center flex items-center justify-center gap-2 z-50">
        <ShieldCheck className="h-3.5 w-3.5 text-accent shrink-0" />
        <span>
          <strong>STAFF PORTAL (DEMO MODE):</strong> Authorized Role — <strong>{user?.role}</strong>. All actions are audit-logged.
        </span>
      </div>

      <div className="flex flex-1">
        <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#142B4A] text-white shrink-0">
          <div className="h-16 flex items-center gap-2.5 px-6 border-b border-white/10">
            <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
              <Landmark className="h-4 w-4 text-white" />
            </div>
            <div className="leading-tight">
              <span className="font-bold text-base">OneBank Staff</span>
              <span className="block text-[10px] text-accent font-medium">{user?.role}</span>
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
                    'flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors',
                    active ? 'bg-accent text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="p-4 border-t border-white/10 text-xs">
            <p className="font-semibold text-white truncate">{user?.fullName}</p>
            <p className="text-white/60 truncate mt-0.5">{user?.email}</p>
          </div>
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
            <aside className="relative z-10 w-64 bg-[#142B4A] text-white flex flex-col">
              <div className="h-16 flex items-center justify-between px-5 border-b border-white/10">
                <span className="font-bold">OneBank Staff</span>
                <button onClick={() => setMobileOpen(false)}><X className="h-5 w-5" /></button>
              </div>
              <nav className="p-3 space-y-1">
                {navItems.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium',
                      location.pathname === item.path ? 'bg-accent text-white' : 'text-white/75'
                    )}
                  >
                    <item.icon className="h-4 w-4" /> {item.label}
                  </Link>
                ))}
              </nav>
            </aside>
          </div>
        )}

        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-16 bg-white border-b border-border px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-lg text-primary">
                <Menu className="h-5 w-5" />
              </button>
              <span className="text-sm font-semibold text-primary">OneBank Operations Workspace</span>
            </div>
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut className="h-3.5 w-3.5" /> Logout
            </Button>
          </header>
          <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}

