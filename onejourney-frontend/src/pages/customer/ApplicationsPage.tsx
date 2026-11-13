import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/services/api';
import type { ApiResponse } from '@/types';
import { AppShell } from '@/components/shared/AppShell';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

interface Application {
  id: string;
  referenceNumber: string;
  productId: string;
  status: string;
  updatedAt: string;
}

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    api.get<ApiResponse<Application[]>>('/applications')
      .then(({ data }) => setApplications(data.data ?? []))
      .catch(() => setError('Applications could not be loaded.'));
  }, []);

  async function withdraw(id: string) {
    setError('');
    try {
      const { data } = await api.post<ApiResponse<Application>>(`/applications/${id}/withdraw`);
      if (!data.success || !data.data) { setError(data.errors.join(', ') || data.message); return; }
      setApplications((current) => current.map((item) => item.id === id ? { ...item, status: data.data!.status, updatedAt: data.data!.updatedAt } : item));
      setMessage('Application withdrawn.');
    } catch { setError('Application could not be withdrawn.'); }
  }

  return (
    <AppShell>
      <section className="mx-auto max-w-5xl px-4 py-12">
        <h1 className="text-3xl font-bold text-primary">Your applications</h1>
        {error && <p className="mt-5 text-danger">{error}</p>}
        {message && <p className="mt-5 text-green-700">{message}</p>}
        <div className="mt-8 space-y-4">
          {applications.map((application) => (
            <Card key={application.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div><p className="font-semibold text-primary">{application.referenceNumber}</p><p className="text-sm text-text-secondary">{application.productId}</p></div>
              <div className="text-sm"><strong>{application.status}</strong><p className="text-text-secondary">{new Date(application.updatedAt).toLocaleString()}</p></div>
              <Link className="text-sm text-accent hover:underline" to={`/customer/applications/${application.id}`}>View application</Link>
              {['Draft', 'Submitted', 'UnderReview'].includes(application.status) && <Button variant="secondary" onClick={() => withdraw(application.id)}>Withdraw</Button>}
            </Card>
          ))}
          {applications.length === 0 && !error && <p className="text-text-secondary">No applications yet.</p>}
        </div>
      </section>
    </AppShell>
  );
}
