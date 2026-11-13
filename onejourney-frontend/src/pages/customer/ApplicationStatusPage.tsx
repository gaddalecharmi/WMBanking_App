import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '@/services/api';
import type { ApiResponse } from '@/types';
import { AppShell } from '@/components/shared/AppShell';
import { Card } from '@/components/ui/Card';

interface Application {
  id: string;
  referenceNumber: string;
  productId: string;
  status: string;
  updatedAt: string;
}

const STEPS = [
  { title: 'Application received', description: 'Your application has been saved and submitted to WM Banking.' },
  { title: 'Initial checks', description: 'Our team is checking your personal and eligibility details.' },
  { title: 'Documents and KYC verification', description: 'Your uploaded documents are being reviewed.' },
  { title: 'Credit and affordability review', description: 'We are completing responsible lending and affordability checks.' },
  { title: 'Decision', description: 'We will notify you when a final decision is available.' },
];

function activeStep(status: string) {
  if (status === 'Draft') return 0;
  if (status === 'Submitted') return 1;
  if (status === 'UnderReview') return 2;
  if (status === 'ActionRequired') return 2;
  return 4;
}

export default function ApplicationStatusPage() {
  const { id = '' } = useParams();
  const [application, setApplication] = useState<Application | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<ApiResponse<Application>>(`/applications/${id}`)
      .then(({ data }) => {
        if (!data.success || !data.data) {
          setError(data.errors.join(', ') || data.message);
          return;
        }
        setApplication(data.data);
      })
      .catch(() => setError('Application status could not be loaded.'));
  }, [id]);

  const currentStep = useMemo(() => activeStep(application?.status ?? 'Draft'), [application?.status]);

  return (
    <AppShell>
      <section className="mx-auto max-w-4xl px-4 py-12">
        <Link to="/customer/applications" className="text-sm text-accent hover:underline">Back to applications</Link>
        {error && <p className="mt-5 text-danger">{error}</p>}
        {application && (
          <>
            <div className="mt-5">
              <p className="text-sm text-text-secondary">Application {application.referenceNumber}</p>
              <h1 className="mt-1 text-3xl font-bold capitalize text-primary">{application.productId.split('-').join(' ')}</h1>
              <p className="mt-2 text-sm text-text-secondary">Last updated {new Date(application.updatedAt).toLocaleString()}</p>
            </div>
            <Card className="mt-8 p-6">
              <h2 className="text-xl font-semibold text-primary">Application progress</h2>
              <div className="relative mt-8">
                <div className="absolute left-5 top-5 h-[calc(100%-2.5rem)] w-1 bg-border" />
                <div className="space-y-8">
                  {STEPS.map((step, index) => {
                    const complete = index < currentStep || (index === currentStep && ['Approved', 'Rejected'].includes(application.status));
                    const active = index === currentStep && !complete;
                    return (
                      <div key={step.title} className="relative flex gap-4">
                        <div className={`z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${complete ? 'bg-green-600' : active ? 'animate-pulse bg-accent' : 'bg-gray-300'}`}>
                          {complete ? '✓' : index + 1}
                        </div>
                        <div className="pt-1">
                          <h3 className={`font-semibold ${complete || active ? 'text-primary' : 'text-text-secondary'}`}>{step.title}</h3>
                          <p className="mt-1 text-sm text-text-secondary">{step.description}</p>
                          {active && <p className="mt-2 text-xs font-medium text-accent">Current stage</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              {application.status === 'ActionRequired' && <p className="mt-6 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">Action required: please review your documents or contact support.</p>}
              {application.status === 'Approved' && <p className="mt-6 rounded-lg bg-green-50 p-4 text-sm text-green-800">Your application has been approved. We will share the next steps shortly.</p>}
              {application.status === 'Rejected' && <p className="mt-6 rounded-lg bg-red-50 p-4 text-sm text-red-800">Your application was not approved. Contact support if you need clarification.</p>}
              {application.status === 'Withdrawn' && <p className="mt-6 rounded-lg bg-gray-100 p-4 text-sm text-text-secondary">This application was withdrawn.</p>}
            </Card>
          </>
        )}
      </section>
    </AppShell>
  );
}
