import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { CustomerLayout } from '@/components/layout/CustomerLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { GenericStatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { ApiResponse } from '@/types';
import { ArrowLeft, CheckCircle2, Info, FileText } from 'lucide-react';

export default function ProductApplicationDetailPage() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!applicationId) return;
    api
      .get<ApiResponse<any>>(`/applications/${applicationId}`)
      .then((res) => {
        if (res.data.success && res.data.data) setData(res.data.data);
      })
      .finally(() => setLoading(false));
  }, [applicationId]);

  if (loading) {
    return (
      <CustomerLayout>
        <div className="py-24 flex justify-center"><LoadingSpinner size="lg" text="Loading application timeline..." /></div>
      </CustomerLayout>
    );
  }

  if (!data) {
    return (
      <CustomerLayout>
        <div className="py-20 text-center">
          <p className="font-bold text-primary">Application not found</p>
          <Button className="mt-4" onClick={() => navigate('/applications')}>Back to Applications</Button>
        </div>
      </CustomerLayout>
    );
  }

  return (
    <CustomerLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <Button variant="ghost" size="sm" onClick={() => navigate('/applications')}>
          <ArrowLeft className="h-4 w-4" /> Back to My Applications
        </Button>

        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
              <div>
                <p className="text-xs text-text-secondary">Application Reference</p>
                <h1 className="text-2xl font-mono font-bold text-primary">{data.applicationReference}</h1>
                <p className="text-xs text-text-secondary mt-1">
                  {data.productName} {data.variantName ? `(${data.variantName})` : ''} • ₹{Number(data.requestedAmount).toLocaleString('en-IN')}
                </p>
              </div>
              <GenericStatusBadge status={data.status} />
            </div>

            <div className="rounded-xl bg-accent-light/40 border border-accent/30 p-4 text-xs space-y-1">
              <p className="font-bold text-primary">{data.friendlyStatus}</p>
              {data.staffMessage && (
                <p className="text-primary flex items-center gap-1.5 pt-1">
                  <Info className="h-4 w-4 text-accent shrink-0" /> {data.staffMessage}
                </p>
              )}
              {data.rejectionReason && (
                <p className="text-danger font-medium pt-1">Reason: {data.rejectionReason}</p>
              )}
            </div>

            {data.fulfillment && (
              <div className="rounded-xl border border-success/30 bg-success/5 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-success/20 pb-3">
                  <div>
                    <p className="text-sm font-bold text-primary flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-success" /> {data.fulfillment.title}
                    </p>
                    <p className="text-xs text-text-secondary mt-0.5">
                      {data.fulfillment.referenceLabel}: <strong className="font-mono text-primary">{data.fulfillment.referenceValue}</strong>
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => navigate('/accounts')}>
                    View My Accounts
                  </Button>
                </div>

                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  {data.fulfillment.metrics?.map((m: any) => (
                    <div key={m.label} className="rounded-lg bg-white border border-border p-3">
                      <span className="text-text-secondary block">{m.label}</span>
                      <strong className="text-primary text-sm mt-0.5 block">{m.value}</strong>
                    </div>
                  ))}
                </div>

                <div className="text-xs space-y-1">
                  <p className="font-semibold text-primary">What Happens Next:</p>
                  <ul className="space-y-1 text-text-secondary list-disc pl-4">
                    {data.fulfillment.nextSteps?.map((step: string, i: number) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Status History Timeline</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {data.timeline.map((h: any, idx: number) => (
                <div key={h.historyId} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className="w-7 h-7 rounded-full bg-accent-light text-accent flex items-center justify-center shrink-0">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    {idx < data.timeline.length - 1 && <div className="w-0.5 flex-1 bg-border my-1" />}
                  </div>
                  <div className="pb-4 text-xs">
                    <div className="flex items-center gap-2">
                      <GenericStatusBadge status={h.newStatus} />
                      <span className="text-text-secondary">{new Date(h.changedAt).toLocaleString('en-IN')}</span>
                    </div>
                    <p className="font-medium text-primary mt-1">{h.customerMessage || h.reason}</p>
                    <p className="text-[11px] text-text-secondary">By: {h.changedByName}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2"><FileText className="h-4 w-4 text-accent" /> Linked KYC Documents</CardTitle>
              <Button size="sm" variant="outline" onClick={() => navigate('/kyc-documents')}>Manage Docs</Button>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {data.documents.length === 0 ? (
                <p className="text-text-secondary">No documents linked yet.</p>
              ) : (
                data.documents.map((d: any) => (
                  <div key={d.documentId} className="rounded-lg border border-border p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-primary">{d.documentType}</p>
                      <p className="text-text-secondary">{d.fileName}</p>
                      {d.rejectionReason && <p className="text-danger mt-0.5">{d.rejectionReason}</p>}
                    </div>
                    <GenericStatusBadge status={d.verificationStatus} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </CustomerLayout>
  );
}

