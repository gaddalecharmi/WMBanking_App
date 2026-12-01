import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { CustomerLayout } from '@/components/layout/CustomerLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GenericStatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse } from '@/types';
import { FileText, ArrowRight, PlusCircle, Send, Search } from 'lucide-react';

interface ProductAppItem {
  applicationId: string;
  applicationReference: string;
  productId: string;
  productName: string;
  status: string;
  requestedAmount: number;
  tenureMonths?: number;
  variantName?: string;
  staffMessage?: string;
  submittedAt?: string;
  lastUpdatedAt: string;
}

const STATUS_FILTERS = ['All', 'Draft', 'Submitted', 'UnderReview', 'DocumentsRequired', 'Approved', 'Rejected'];

export default function ApplicationsListPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [apps, setApps] = useState<ProductAppItem[]>([]);
  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadApps = () => {
    setLoading(true);
    api
      .get<ApiResponse<ProductAppItem[]>>(`/applications/my?status=${status}&search=${encodeURIComponent(search)}`)
      .then((res) => {
        if (res.data.success && res.data.data) setApps(res.data.data);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadApps();
  }, [status]);

  const handleSubmitDraft = async (id: string) => {
    const { data } = await api.post<ApiResponse<any>>(`/applications/${id}/submit`);
    if (data.success) {
      addToast('success', 'Submitted!', 'Your draft application has been submitted.');
      loadApps();
    }
  };

  return (
    <CustomerLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
              <FileText className="h-6 w-6 text-accent" /> My Applications
            </h1>
            <p className="text-xs text-text-secondary mt-1">Track product applications, submit drafts, and view full status timelines.</p>
          </div>
          <Button size="sm" onClick={() => navigate('/products')}>
            <PlusCircle className="h-4 w-4" /> Apply for Product
          </Button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex gap-1.5 flex-wrap">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  status === s ? 'bg-primary text-white' : 'bg-white border border-border text-text-secondary hover:text-primary'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Search reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 text-xs"
            />
            <Button size="sm" variant="outline" onClick={loadApps}>
              <Search className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader><CardTitle className="text-base">Applications ({apps.length})</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <LoadingSpinner text="Loading applications..." />
            ) : apps.length === 0 ? (
              <p className="text-xs text-text-secondary py-8 text-center">No applications match the selected filter.</p>
            ) : (
              <div className="space-y-3">
                {apps.map((app) => (
                  <div key={app.applicationId} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border p-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-sm text-primary">{app.applicationReference}</span>
                        <GenericStatusBadge status={app.status} />
                      </div>
                      <p className="text-xs font-medium text-primary mt-1">
                        {app.productName} {app.variantName ? `(${app.variantName})` : ''} • ₹{app.requestedAmount.toLocaleString('en-IN')}
                      </p>
                      {app.staffMessage && (
                        <p className="text-xs text-warning mt-1">Note: {app.staffMessage}</p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {app.status === 'Draft' && (
                        <Button size="sm" onClick={() => handleSubmitDraft(app.applicationId)}>
                          <Send className="h-3.5 w-3.5" /> Submit Draft
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => navigate(`/product-applications/${app.applicationId}`)}>
                        Timeline <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </CustomerLayout>
  );
}
