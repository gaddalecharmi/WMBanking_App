import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { AppShell } from '@/components/shared/AppShell';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { GenericStatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { ApiResponse, ApplicationStatusDetail } from '@/types';
import { CheckCircle2, Clock, Circle, ArrowLeft, Info } from 'lucide-react';

export default function ApplicationTrackingPage() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<ApplicationStatusDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!applicationId) return;
    api
      .get<ApiResponse<ApplicationStatusDetail>>(`/onboarding/${applicationId}/status`)
      .then((res) => {
        if (res.data.success && res.data.data) setData(res.data.data);
      })
      .finally(() => setLoading(false));
  }, [applicationId]);

  if (loading) {
    return (
      <AppShell>
        <div className="py-24 flex justify-center"><LoadingSpinner size="lg" text="Loading application timeline..." /></div>
      </AppShell>
    );
  }

  if (!data) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl px-4 py-16 text-center">
          <h1 className="text-xl font-bold text-primary">Application not found</h1>
          <Button className="mt-4" onClick={() => navigate('/welcome')}>Back to Home</Button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>

        <Card>
          <CardContent className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-5">
              <div>
                <p className="text-xs text-text-secondary">Application Reference</p>
                <h1 className="text-2xl font-mono font-bold text-primary">{data.applicationReference}</h1>
                <p className="text-xs text-text-secondary mt-1">
                  {data.accountType} Account • Mobile +91 {data.maskedMobile}
                </p>
              </div>
              <GenericStatusBadge status={data.status} />
            </div>

            <div className="rounded-xl bg-accent-light/40 border border-accent/30 p-4 space-y-1">
              <p className="text-sm font-bold text-primary">{data.statusLabel}</p>
              {data.nextAction && <p className="text-xs text-text-secondary">Next step: {data.nextAction}</p>}
              {data.staffMessage && (
                <p className="text-xs text-primary mt-2 flex items-center gap-1.5">
                  <Info className="h-4 w-4 text-accent shrink-0" /> Staff Note: {data.staffMessage}
                </p>
              )}
            </div>

            {/* Visual Timeline */}
            <div className="space-y-4 pt-2">
              {data.timeline.map((step, idx) => (
                <div key={step.step} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        step.status === 'completed'
                          ? 'bg-success/15 text-success'
                          : step.status === 'current'
                          ? 'bg-accent/15 text-accent ring-4 ring-accent/10'
                          : 'bg-background text-text-secondary/40'
                      }`}
                    >
                      {step.status === 'completed' ? (
                        <CheckCircle2 className="h-5 w-5" />
                      ) : step.status === 'current' ? (
                        <Clock className="h-5 w-5" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </div>
                    {idx < data.timeline.length - 1 && <div className="w-0.5 flex-1 bg-border my-1" />}
                  </div>
                  <div className="pb-5 flex-1">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <p className={`text-sm font-semibold ${step.status === 'pending' ? 'text-text-secondary' : 'text-primary'}`}>
                        {step.label}
                      </p>
                      {step.completedAt && <span className="text-[11px] text-text-secondary">{step.completedAt}</span>}
                    </div>
                    {step.description && <p className="text-xs text-text-secondary mt-0.5">{step.description}</p>}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

