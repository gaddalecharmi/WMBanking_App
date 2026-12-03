import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { StaffLayout } from '@/components/layout/StaffLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GenericStatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse } from '@/types';
import { CheckCircle2, XCircle, FileWarning, Video, ClipboardList, FileText, Eye } from 'lucide-react';

export default function StaffPortalPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [stats, setStats] = useState<any>(null);
  const [queue, setQueue] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [reason, setReason] = useState('');
  const [docTypeReq, setDocTypeReq] = useState('Address Proof');

  const loadData = async () => {
    setLoading(true);
    try {
      const [sRes, qRes] = await Promise.all([
        api.get<ApiResponse<any>>('/staff/dashboard'),
        api.get<ApiResponse<any[]>>(`/staff/applications?status=${statusFilter}`),
      ]);
      if (sRes.data.success) setStats(sRes.data.data);
      if (qRes.data.success && qRes.data.data) setQueue(qRes.data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const openDetail = async (id: string) => {
    const { data } = await api.get<ApiResponse<any>>(`/staff/applications/${id}`);
    if (data.success) {
      setSelected(data.data);
      setReason('');
    }
  };

  const handleApprove = async () => {
    if (!selected) return;
    await api.post(`/staff/applications/product/${selected.applicationId}/approve`, {
      reason: reason || 'Verified and approved',
      customerMessage: 'Congratulations! Your OneBank application has been approved.',
    });
    addToast('success', 'Approved', 'Application approved and customer notified.');
    await loadData();
    await openDetail(selected.applicationId);
  };

  const handleReject = async () => {
    if (!selected || !reason.trim()) {
      addToast('warning', 'Reason Required', 'Please enter a rejection reason.');
      return;
    }
    await api.post(`/staff/applications/product/${selected.applicationId}/reject`, {
      reason,
      customerMessage: reason,
    });
    addToast('info', 'Rejected', 'Application rejected with reason.');
    await loadData();
    await openDetail(selected.applicationId);
  };

  const handleRequestDocs = async () => {
    if (!selected || !reason.trim()) {
      addToast('warning', 'Message Required', 'Please enter what document/clarification is needed.');
      return;
    }
    await api.post(`/staff/applications/product/${selected.applicationId}/request-documents`, {
      documentType: docTypeReq,
      reason,
      customerMessage: reason,
    });
    addToast('info', 'Requested', 'Customer notified to upload requested document.');
    await loadData();
    await openDetail(selected.applicationId);
  };

  const handleReviewDoc = async (docId: string, decision: 'Verified' | 'Rejected') => {
    let rejReason = '';
    if (decision === 'Rejected') {
      rejReason = reason.trim() || 'Document unclear; please upload a clear PDF/image.';
    }
    await api.post(`/staff/documents/${docId}/review`, {
      decision,
      rejectionReason: rejReason,
    });
    addToast('success', `Document ${decision}`, 'KYC document status updated.');
    if (selected) await openDetail(selected.applicationId);
    await loadData();
  };

  const handlePreviewDoc = async (docId: string) => {
    try {
      const res = await api.get(`/kyc/documents/${docId}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      addToast('warning', 'Preview Unavailable', 'This is a seeded placeholder record with no physical file on disk.');
    }
  };

  return (
    <StaffLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
              <ClipboardList className="h-6 w-6 text-accent" /> Staff Application &amp; KYC Review Portal
            </h1>
            <p className="text-xs text-text-secondary">Review customer product applications, verify KYC documents, and record decisions.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate('/staff/video-kyc')}>
            <Video className="h-4 w-4 text-accent" /> Video KYC Queue ({stats?.scheduledVideoKycs ?? 0})
          </Button>
        </div>

        {/* Metrics */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Pending Review', val: stats.pendingApps },
              { label: 'Docs Required', val: stats.docsRequiredApps },
              { label: 'Pending Docs', val: stats.pendingDocs },
              { label: 'Approved', val: stats.approvedApps },
              { label: 'Rejected', val: stats.rejectedApps },
            ].map((m) => (
              <Card key={m.label}>
                <CardContent className="p-4">
                  <p className="text-xs text-text-secondary">{m.label}</p>
                  <p className="text-2xl font-bold text-primary mt-1">{m.val}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2 flex-wrap">
            {['All', 'Submitted', 'UnderReview', 'DocumentsRequired', 'Approved', 'Rejected'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  statusFilter === s ? 'bg-primary text-white' : 'bg-white border border-border text-text-secondary'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-text-secondary">Priority:</span>
            {['All', 'High', 'Medium', 'Low'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriorityFilter(p)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  priorityFilter === p ? 'bg-accent text-white' : 'bg-white border border-border text-text-secondary'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {(() => {
          const getPriority = (status: string) =>
            status === 'DocumentsRequired' || status === 'Submitted'
              ? 'High'
              : status === 'UnderReview'
              ? 'Medium'
              : 'Low';
          const rank: Record<string, number> = { High: 0, Medium: 1, Low: 2 };
          const prioritizedQueue = queue
            .map((item) => ({ ...item, triagePriority: getPriority(item.status) }))
            .filter((item) => priorityFilter === 'All' || item.triagePriority === priorityFilter)
            .sort((a, b) => rank[a.triagePriority] - rank[b.triagePriority]);

          return (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Queue */}
          <div className="lg:col-span-5 space-y-2.5">
            <Card>
              <CardHeader><CardTitle className="text-sm">Application Queue ({prioritizedQueue.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2.5">
                {loading ? (
                  <LoadingSpinner text="Loading queue..." />
                ) : prioritizedQueue.length === 0 ? (
                  <p className="text-xs text-text-secondary py-6 text-center">No applications in this queue.</p>
                ) : (
                  prioritizedQueue.map((item) => (
                    <div
                      key={item.applicationId}
                      onClick={() => openDetail(item.applicationId)}
                      className={`rounded-xl border p-3.5 cursor-pointer text-xs transition-all ${
                        selected?.applicationId === item.applicationId
                          ? 'border-accent bg-accent-light/30'
                          : 'border-border bg-white hover:border-accent/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-primary">{item.applicationReference}</span>
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.triagePriority === 'High'
                              ? 'bg-danger/10 text-danger'
                              : item.triagePriority === 'Medium'
                              ? 'bg-warning/15 text-warning'
                              : 'bg-background text-text-secondary'
                          }`}>
                            {item.triagePriority} Priority
                          </span>
                          <GenericStatusBadge status={item.status} />
                        </div>
                      </div>
                      <p className="font-semibold text-primary mt-1">{item.customerName}</p>
                      <p className="text-text-secondary">{item.productName} • ₹{Number(item.requestedAmount).toLocaleString('en-IN')}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Detail & Decision */}
          <div className="lg:col-span-7">
            {!selected ? (
              <Card>
                <CardContent className="py-20 text-center text-sm text-text-secondary">
                  Select an application from the queue to inspect customer KYC documents and record a decision.
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-6 space-y-5 text-xs">
                  <div className="flex items-center justify-between border-b border-border pb-4">
                    <div>
                      <span className="font-mono text-lg font-bold text-primary">{selected.applicationReference}</span>
                      <p className="text-text-secondary">{selected.customer?.fullName} • {selected.productName} • ₹{Number(selected.requestedAmount).toLocaleString('en-IN')}</p>
                    </div>
                    <GenericStatusBadge status={selected.status} />
                  </div>

                  {/* KYC Docs Review */}
                  <div className="space-y-2">
                    <p className="font-bold text-primary flex items-center gap-1.5"><FileText className="h-4 w-4 text-accent" /> Customer KYC Documents</p>
                    {selected.documents.map((d: any) => (
                      <div key={d.documentId} className="rounded-lg border border-border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-primary">{d.documentType}</span>
                            <GenericStatusBadge status={d.verificationStatus} />
                            {d.aiConfidenceScore != null && (
                              <span className="text-[11px] font-medium text-text-secondary">
                                AI Score: {d.aiConfidenceScore}%
                              </span>
                            )}
                          </div>
                          <p className="text-text-secondary">{d.fileName}</p>
                          {d.aiVerificationSummary && (
                            <p className={`text-[11px] mt-1 ${d.aiVerificationStatus === 'AiFlagged' ? 'text-warning font-medium' : 'text-accent'}`}>
                              {d.aiVerificationSummary}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => handlePreviewDoc(d.documentId)}>
                            <Eye className="h-3.5 w-3.5" /> Inspect
                          </Button>
                          <Button size="sm" variant="success" onClick={() => handleReviewDoc(d.documentId, 'Verified')}>Verify</Button>
                          <Button size="sm" variant="danger" onClick={() => handleReviewDoc(d.documentId, 'Rejected')}>Reject</Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Decision Controls */}
                  <div className="rounded-xl bg-background p-4 space-y-3 border border-border">
                    <p className="font-bold text-primary">Reviewer Action</p>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-medium mb-1">Document Type (if requesting docs)</label>
                        <select value={docTypeReq} onChange={(e) => setDocTypeReq(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-white px-3">
                          <option>PAN Card</option><option>Identity Proof</option><option>Address Proof</option><option>Income Proof</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Reason / Customer Message</label>
                        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Enter reason or message..." className="h-10" />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="success" onClick={handleApprove}>
                        <CheckCircle2 className="h-4 w-4" /> Approve Application
                      </Button>
                      <Button size="sm" variant="outline" onClick={handleRequestDocs}>
                        <FileWarning className="h-4 w-4 text-warning" /> Request Documents
                      </Button>
                      <Button size="sm" variant="danger" onClick={handleReject}>
                        <XCircle className="h-4 w-4" /> Reject Application
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
          );
        })()}
      </div>
    </StaffLayout>
  );
}

