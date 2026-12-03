import { useEffect, useState } from 'react';
import api from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { StaffLayout } from '@/components/layout/StaffLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse } from '@/types';
import { ShieldAlert, Users, UserPlus, Trash2, Power } from 'lucide-react';

export default function StaffAuditPage() {
  const { user: currentUser } = useAuth();
  const { addToast } = useToast();

  const [users, setUsers] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState('KycReviewer');
  const [password, setPassword] = useState('');

  const loadAll = async () => {
    try {
      const [uRes, lRes] = await Promise.all([
        api.get<ApiResponse<any[]>>('/admin/users'),
        api.get<ApiResponse<any[]>>('/admin/audit-logs'),
      ]);
      if (uRes.data.success && uRes.data.data) setUsers(uRes.data.data);
      if (lRes.data.success && lRes.data.data) setLogs(lRes.data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !password.trim()) {
      addToast('warning', 'Required Fields', 'Please enter full name, email, and password.');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.post<ApiResponse<any>>('/admin/users', {
        fullName,
        email,
        phoneNumber,
        role,
        password,
      });
      if (data.success) {
        addToast('success', 'User Added', data.message);
        setFullName('');
        setEmail('');
        setPhoneNumber('');
        setPassword('');
        setShowAdd(false);
        await loadAll();
      }
    } catch (err: any) {
      addToast('error', 'Failed to Add User', err.response?.data?.message || 'Could not create user.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (id: string) => {
    try {
      const { data } = await api.patch<ApiResponse<any>>(`/admin/users/${id}/toggle-active`);
      if (data.success) {
        addToast('info', 'Status Updated', data.message);
        await loadAll();
      }
    } catch (err: any) {
      addToast('error', 'Action Failed', err.response?.data?.message || 'Could not update user.');
    }
  };

  const handleRemoveUser = async (id: string, userEmail: string) => {
    try {
      const { data } = await api.delete<ApiResponse<any>>(`/admin/users/${id}`);
      if (data.success) {
        addToast('success', 'User Removed', `Removed ${userEmail}`);
        await loadAll();
      }
    } catch (err: any) {
      addToast('error', 'Remove Failed', err.response?.data?.message || 'Could not remove user.');
    }
  };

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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-accent" /> Admin: Users, Roles &amp; Audit Logs
          </h1>
          <Button size="sm" onClick={() => setShowAdd((prev) => !prev)}>
            <UserPlus className="h-4 w-4" /> {showAdd ? 'Cancel' : 'Add Staff / User'}
          </Button>
        </div>

        {showAdd && (
          <Card>
            <CardHeader><CardTitle className="text-base">Add New Staff Member or User</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleAddUser} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs">
                <div>
                  <label className="block font-medium text-primary mb-1">Full Name</label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Ananya Rao" />
                </div>
                <div>
                  <label className="block font-medium text-primary mb-1">Email</label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ananya@onebank.in" />
                </div>
                <div>
                  <label className="block font-medium text-primary mb-1">Mobile (Optional)</label>
                  <Input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="9876543210" />
                </div>
                <div>
                  <label className="block font-medium text-primary mb-1">Role</label>
                  <select value={role} onChange={(e) => setRole(e.target.value)} className="h-11 w-full rounded-lg border border-border px-3 bg-white">
                    <option value="KycReviewer">KycReviewer</option>
                    <option value="KycAgent">KycAgent</option>
                    <option value="SupportAgent">SupportAgent</option>
                    <option value="Admin">Admin</option>
                    <option value="Customer">Customer</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-primary mb-1">Password</label>
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 8 chars + @1A" />
                </div>
                <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
                  <Button type="submit" size="sm" isLoading={saving}>
                    <UserPlus className="h-4 w-4" /> Create User
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4 text-accent" /> Registered Users &amp; Roles ({users.length})</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-text-secondary">
                <tr>
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id || u.email === currentUser?.email;
                  return (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-4 font-semibold text-primary">{u.fullName}</td>
                      <td className="py-2.5 pr-4 text-text-secondary">{u.email}</td>
                      <td className="py-2.5 pr-4"><Badge variant="info">{u.role}</Badge></td>
                      <td className="py-2.5 pr-4"><Badge variant={u.isActive ? 'success' : 'danger'}>{u.isActive ? 'Active' : 'Inactive'}</Badge></td>
                      <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isSelf}
                          onClick={() => handleToggleActive(u.id)}
                        >
                          <Power className="h-3.5 w-3.5" /> {u.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={isSelf}
                          onClick={() => handleRemoveUser(u.id, u.email)}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Recent Security &amp; Workflow Audit Logs ({logs.length})</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-text-secondary">
                <tr><th className="py-2 pr-4">Timestamp (IST)</th><th className="py-2 pr-4">Action</th><th className="py-2 pr-4">Entity</th><th className="py-2">Metadata</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((l) => (
                  <tr key={l.auditId}>
                    <td className="py-2 pr-4 text-text-secondary whitespace-nowrap">{new Date(l.timestamp).toLocaleString('en-IN')}</td>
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
