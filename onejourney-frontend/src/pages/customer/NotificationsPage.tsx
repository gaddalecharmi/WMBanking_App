import { useEffect, useState } from 'react';
import api from '@/services/api';
import { CustomerLayout } from '@/components/layout/CustomerLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { ApiResponse, NotificationItem } from '@/types';
import { Bell, CheckCheck, Check } from 'lucide-react';

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<ApiResponse<NotificationItem[]>>('/notifications')
      .then((res) => {
        if (res.data.success && res.data.data) setItems(res.data.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const markRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    setItems((prev) => prev.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n)));
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  return (
    <CustomerLayout unreadCount={items.filter((n) => !n.isRead).length}>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <Bell className="h-6 w-6 text-accent" /> Notifications
          </h1>
          {items.some((n) => !n.isRead) && (
            <Button size="sm" variant="outline" onClick={markAllRead}>
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          )}
        </div>

        <Card>
          <CardHeader><CardTitle className="text-base">Recent Alerts</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <LoadingSpinner text="Loading notifications..." />
            ) : items.length === 0 ? (
              <p className="text-xs text-text-secondary py-6 text-center">No notifications yet.</p>
            ) : (
              items.map((n) => (
                <div
                  key={n.notificationId}
                  className={`rounded-xl border p-4 flex items-start justify-between gap-4 ${
                    n.isRead ? 'border-border bg-white' : 'border-accent/40 bg-accent-light/25'
                  }`}
                >
                  <div>
                    <p className="font-semibold text-sm text-primary">{n.title}</p>
                    <p className="text-xs text-text-secondary mt-1">{n.message}</p>
                    <p className="text-[11px] text-text-secondary/70 mt-1.5">
                      {new Date(n.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                  {!n.isRead && (
                    <Button size="sm" variant="ghost" onClick={() => markRead(n.notificationId)}>
                      <Check className="h-4 w-4" /> Mark Read
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </CustomerLayout>
  );
}

