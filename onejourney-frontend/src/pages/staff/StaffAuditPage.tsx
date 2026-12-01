import { useEffect, useState } from 'react';
import api from '@/services/api';
import { StaffLayout } from '@/components/layout/StaffLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { ApiResponse } from '@/types';
import { ShieldAlert, Users } from 'lucide-react';

export default function StaffAuditPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get<ApiResponse<any[]>>('/admin/users'),
      api.get<ApiResponse<any[]>>('/admin/audit-logs'),
    ])
      .then(([uRes, lRes]) => {
        if (uRes.data.success && uRes.data.data) setUsers(uRes.data.data);
        if (lRes.data.success && lRes.data.data) setLogs(lRes.data.data);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <StaffLayout>
        <div className="py-24 flex justify-center"><LoadingSpinner size="lg" text="Loading Admin console..." /></div>
      </StaffLayout>
    );
  }

  return (
    <StaffLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
          <ShieldAlert className="h-6 w-6 text-accent" /> Admin: Users, Roles &amp; Audit Logs
        </h1>

        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4 text-accent" /> Registered Users &amp; Roles ({users.length})</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-text-secondary">
                <tr><th className="py-2 pr-4">Name</th><th className="py-2 pr-4">Email</th><th className="py-2 pr-4">Role</th><th className="py-2">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-4 font-semibold text-primary">{u.fullName}</td>
                    <td className="py-2.5 pr-4 text-text-secondary">{u.email}</td>
                    <td className="py-2.5 pr-4"><Badge variant="info">{u.role}</Badge></td>
                    <td className="py-2.5"><Badge variant={u.isActive ? 'success' : 'danger'}>{u.isActive ? 'Active' : 'Inactive'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Recent Security &amp; Workflow Audit Logs ({logs.length})</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-text-secondary">
                <tr><th className="py-2 pr-4">Timestamp (UTC)</th><th className="py-2 pr-4">Action</th><th className="py-2 pr-4">Entity</th><th className="py-2">Metadata</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((l) => (
                  <tr key={l.auditId}>
                    <td className="py-2 pr-4 text-text-secondary whitespace-nowrap">{new Date(l.timestamp).toLocaleString()}</td>
                    <td className="py-2 pr-4 font-semibold text-primary">{l.action}</td>
                    <td className="py-2 pr-4 font-mono">{l.entityType}</td>
                    <td className="py-2 text-text-secondary">{l.metadata || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </StaffLayout>
  );
}

