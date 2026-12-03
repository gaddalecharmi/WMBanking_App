import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { CustomerLayout } from '@/components/layout/CustomerLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { GenericStatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse, BankAccountSummary, ApplicationSummary } from '@/types';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  Clock,
  FileCheck2,
  LifeBuoy,
  PlusCircle,
  UploadCloud,
  Wallet,
} from 'lucide-react';

interface DashboardData {
  firstName: string;
  fullName: string;
  totalBalance: number;
  accountCount: number;
  applicationCount: number;
  unreadNotifications: number;
  accounts: (BankAccountSummary & { balance: number; createdAt: string })[];
  applications: ApplicationSummary[];
}

interface ActionItem {
  id: string;
  title: string;
  description: string;
  reference: string;
  priority: 'High' | 'Medium' | 'Low';
  status: string;
  actionLabel: string;
  actionUrl: string;
  deadline?: string | null;
}

interface ActivityItem {
  id: string;
  title: string;
  description: string;
  category: string;
  timestamp: string;
}

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatInr(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(amount);
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [actions, setActions] = useState<ActionItem[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);

  useEffect(() => {
    Promise.all([
      api.get<ApiResponse<DashboardData>>('/dashboard'),
      api.get<ApiResponse<ActionItem[]>>('/dashboard/action-center'),
      api.get<ApiResponse<ActivityItem[]>>('/dashboard/recent-activity'),
    ])
      .then(([dRes, aRes, rRes]) => {
        if (dRes.data.success && dRes.data.data) setDashboard(dRes.data.data);
        if (aRes.data.success && aRes.data.data) setActions(aRes.data.data);
        if (rRes.data.success && rRes.data.data) setActivities(rRes.data.data);
      })
      .catch(() => addToast('error', 'Error', 'Failed to load dashboard data.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <CustomerLayout>
        <div className="py-24 flex justify-center">
          <LoadingSpinner size="lg" text="Loading your OneBank dashboard..." />
        </div>
      </CustomerLayout>
    );
  }

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <CustomerLayout unreadCount={dashboard?.unreadNotifications ?? 0}>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* A. Welcome Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-xl border border-border p-6 shadow-sm">
          <div>
            <p className="text-xs font-medium text-accent">{todayFormatted}</p>
            <h1 className="text-2xl sm:text-3xl font-bold text-primary mt-1">
              {getTimeGreeting()}, {dashboard?.firstName ?? 'Customer'}.
            </h1>
            <p className="text-sm text-text-secondary mt-0.5">Welcome back to OneBank.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="rounded-xl bg-background px-4 py-2.5 border border-border">
              <p className="text-[11px] text-text-secondary">Total Balance</p>
              <p className="text-lg font-bold text-primary">{formatInr(dashboard?.totalBalance ?? 0)}</p>
            </div>
            <div className="rounded-xl bg-accent-light/50 px-4 py-2.5 border border-accent/20">
              <p className="text-[11px] text-text-secondary">Pending Actions</p>
              <p className="text-lg font-bold text-accent">{actions.length}</p>
            </div>
          </div>
        </div>

        {/* B. Action Center */}
        <Card className="border-accent/30">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between text-base">
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-warning" /> Action Center
              </span>
              <span className="text-xs font-normal text-text-secondary">
                Clear next steps derived from your account &amp; applications
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {actions.length === 0 ? (
              <div className="rounded-xl bg-background/60 p-5 text-center text-xs text-text-secondary">
                All caught up! You have no pending tasks right now.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3.5">
                {actions.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border bg-background/40 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant={
                            item.priority === 'High'
                              ? 'danger'
                              : item.priority === 'Medium'
                              ? 'warning'
                              : 'info'
                          }
                        >
                          {item.priority} Priority
                        </Badge>
                        <span className="text-[11px] font-mono text-text-secondary">{item.reference}</span>
                      </div>
                      <h3 className="font-semibold text-sm text-primary mt-2">{item.title}</h3>
                      <p className="text-xs text-text-secondary mt-1 leading-relaxed">{item.description}</p>
                      {item.deadline && (
                        <p className="text-[11px] text-accent font-medium mt-1.5 flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {item.deadline}
                        </p>
                      )}
                    </div>
                    <Button size="sm" variant="outline" className="self-start" onClick={() => navigate(item.actionUrl)}>
                      {item.actionLabel} <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* C. Account Overview */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wallet className="h-5 w-5 text-accent" /> Account Overview
                </CardTitle>
                <Button size="sm" variant="ghost" onClick={() => navigate('/accounts')}>
                  View All <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </CardHeader>
              <CardContent>
                {!dashboard?.accounts.length ? (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center space-y-3">
                    <Building2 className="h-8 w-8 text-text-secondary mx-auto" />
                    <p className="text-sm font-medium text-primary">No active OneBank accounts linked yet.</p>
                    <div className="flex justify-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => navigate('/existing-customer')}>
                        Link Existing Account
                      </Button>
                      <Button size="sm" onClick={() => navigate('/open-account')}>
                        Open New Account
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    {dashboard.accounts.map((acct) => (
                      <div
                        key={acct.accountId}
                        className="rounded-xl border border-border bg-white p-5 hover:border-accent/40 transition-colors flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-primary">{acct.accountType} Account</span>
                            <GenericStatusBadge status={acct.accountStatus} />
                          </div>
                          <p className="text-sm font-mono text-text-secondary mt-1">{acct.maskedAccountNumber}</p>
                          {acct.debitCardLast4 && (
                            <p className="text-xs font-mono text-accent font-semibold mt-0.5">Debit Card: XXXX {acct.debitCardLast4}</p>
                          )}
                          <p className="text-2xl font-bold text-primary mt-3">{formatInr(acct.balance)}</p>
                          <p className="text-[11px] text-text-secondary mt-0.5">Available Balance</p>
                        </div>
                        <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-text-secondary">
                          <span>{acct.branch}</span>
                          <button
                            type="button"
                            onClick={() => navigate('/accounts')}
                            className="text-accent font-semibold hover:underline"
                          >
                            Transactions
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Applications */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileCheck2 className="h-5 w-5 text-accent" /> My Applications
                </CardTitle>
                <Button size="sm" variant="ghost" onClick={() => navigate('/applications')}>
                  All Applications <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </CardHeader>
              <CardContent>
                {!dashboard?.applications.length ? (
                  <p className="text-xs text-text-secondary py-2">No applications submitted yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {dashboard.applications.slice(0, 3).map((app) => (
                      <div
                        key={app.applicationId}
                        className="flex items-center justify-between rounded-xl border border-border p-3.5 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-primary">{app.applicationReference}</span>
                            <GenericStatusBadge status={app.applicationStatus} />
                          </div>
                          <p className="text-text-secondary mt-0.5">{app.accountType} Account</p>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => navigate(`/product-applications/${app.applicationId}`)}>
                          Track
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* D. Quick Actions & E. Recent Activity */}
          <div className="space-y-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button variant="outline" size="sm" className="w-full justify-start" onClick={() => navigate('/products')}>
                  <PlusCircle className="h-4 w-4 text-accent" /> Apply for a Product
                </Button>
                <Button variant="outline" size="sm" className="w-full justify-start" onClick={() => navigate('/applications')}>
                  <FileCheck2 className="h-4 w-4 text-accent" /> View Applications
                </Button>
                <Button variant="outline" size="sm" className="w-full justify-start" onClick={() => navigate('/kyc-documents')}>
                  <UploadCloud className="h-4 w-4 text-accent" /> Upload Documents
                </Button>
                <Button variant="outline" size="sm" className="w-full justify-start" onClick={() => navigate('/support')}>
                  <LifeBuoy className="h-4 w-4 text-accent" /> Raise Support Ticket
                </Button>
                <Button variant="outline" size="sm" className="w-full justify-start" onClick={() => navigate('/notifications')}>
                  <Bell className="h-4 w-4 text-accent" /> View Notifications
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Recent Activity</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {activities.length === 0 ? (
                  <p className="text-xs text-text-secondary">No recent activity recorded.</p>
                ) : (
                  activities.map((act) => (
                    <div key={act.id} className="border-l-2 border-accent pl-3 py-0.5 text-xs">
                      <p className="font-semibold text-primary">{act.title}</p>
                      <p className="text-text-secondary mt-0.5">{act.description}</p>
                      <p className="text-[10px] text-text-secondary/70 mt-0.5">
                        {new Date(act.timestamp).toLocaleString('en-IN')}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </CustomerLayout>
  );
}
