import { useEffect, useState } from 'react';
import api from '@/services/api';
import { StaffLayout } from '@/components/layout/StaffLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { GenericStatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse, StaffAppointment } from '@/types';
import {
  Video,
  Mic,
  MicOff,
  VideoOff,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserCheck,
  FileText,
  Clock,
} from 'lucide-react';

export default function StaffVideoKycPage() {
  const { addToast } = useToast();
  const [appointments, setAppointments] = useState<StaffAppointment[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [inCall, setInCall] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [comments, setComments] = useState('');
  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    identityReviewed: false,
    detailsChecked: false,
    panReviewed: false,
    livePresenceChecked: false,
    addressChecked: false,
  });

  const loadQueue = async () => {
    setLoading(true);
    try {
      const { data } = await api.get<ApiResponse<StaffAppointment[]>>('/staff/video-kyc/appointments');
      if (data.success && data.data) setAppointments(data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  useEffect(() => {
    if (!inCall) return;
    const t = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [inCall]);

  const openAppointment = async (appointmentId: string) => {
    const { data } = await api.get<ApiResponse<any>>(`/staff/video-kyc/appointments/${appointmentId}`);
    if (data.success && data.data) {
      setSelected(data.data);
      setInCall(false);
      setCallSeconds(0);
      setComments('');
    }
  };

  const handleStartCall = async () => {
    if (!selected) return;
    await api.post(`/staff/video-kyc/${selected.application.applicationId}/start`);
    setInCall(true);
    setCallSeconds(0);
    addToast('info', 'Simulated Video KYC Started', 'Review checklist and record your verification decision.');
  };

  const handleComplete = async (decision: 'Successful' | 'MoreInfoRequired' | 'Failed') => {
    if (!selected) return;
    try {
      const { data } = await api.post<ApiResponse<any>>(
        `/staff/video-kyc/${selected.application.applicationId}/complete`,
        { checklist, decision, comments }
      );
      if (data.success) {
        setInCall(false);
        addToast('success', 'Decision Recorded', `Verification marked as ${decision}.`);
        await loadQueue();
        await openAppointment(selected.appointmentId);
      }
    } catch (err: any) {
      addToast('error', 'Error', err.response?.data?.message || 'Provide comments for rejection or more info.');
    }
  };

  const handleApproveAndActivate = async () => {
    if (!selected) return;
    try {
      const { data } = await api.post<ApiResponse<any>>(
        `/staff/applications/${selected.application.applicationId}/approve`
      );
      if (data.success) {
        addToast('success', 'Account Activated!', `Account ${data.data?.maskedAccountNumber} is now active.`);
        await loadQueue();
        await openAppointment(selected.appointmentId);
      }
    } catch (err: any) {
      addToast('error', 'Activation Blocked', err.response?.data?.message || 'Could not activate account.');
      await loadQueue();
      await openAppointment(selected.appointmentId);
    }
  };

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  if (loading) {
    return (
      <StaffLayout>
        <div className="py-24 flex justify-center"><LoadingSpinner size="lg" text="Loading Video KYC Queue..." /></div>
      </StaffLayout>
    );
  }

  return (
    <StaffLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
              <Video className="h-6 w-6 text-accent" /> Staff Video KYC Portal
            </h1>
            <p className="text-xs text-text-secondary">
              Review scheduled Video KYC appointments, complete verification checklists, and activate approved accounts.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => window.location.href = '/staff/applications'}>
            Product Application Queue
          </Button>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left Queue */}
          <div className="lg:col-span-4 space-y-3">
            <Card>
              <CardHeader><CardTitle className="text-sm">Appointments Queue ({appointments.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2.5">
                {appointments.map((a) => (
                  <div
                    key={a.appointmentId}
                    onClick={() => openAppointment(a.appointmentId)}
                    className={`rounded-xl border p-3.5 cursor-pointer transition-all ${
                      selected?.appointmentId === a.appointmentId
                        ? 'border-accent bg-accent-light/30'
                        : 'border-border hover:border-accent/50 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-xs text-primary">{a.applicationReference}</span>
                      <GenericStatusBadge status={a.applicationStatus} />
                    </div>
                    <p className="font-semibold text-sm text-primary mt-1">{a.applicantName}</p>
                    <p className="text-xs text-text-secondary flex items-center gap-1 mt-0.5">
                      <Clock className="h-3 w-3" /> {a.appointmentDate} • {a.startTime} - {a.endTime} IST
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Right Workspace */}
          <div className="lg:col-span-8">
            {!selected ? (
              <Card>
                <CardContent className="py-20 text-center text-sm text-text-secondary">
                  Select an appointment from the queue to inspect documents and start a Simulated Video KYC session.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {/* Simulated Video Call Card */}
                <Card className="overflow-hidden">
                  <div className="bg-primary text-white px-5 py-3 flex items-center justify-between text-xs">
                    <span className="font-semibold flex items-center gap-2">
                      <Video className="h-4 w-4 text-accent" /> Video KYC Verification Session
                    </span>
                    {inCall && <span className="font-mono bg-white/10 px-2.5 py-0.5 rounded">{formatTimer(callSeconds)}</span>}
                  </div>
                  <CardContent className="p-5">
                    {!inCall ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <h2 className="text-lg font-bold text-primary">{selected.applicantName}</h2>
                          <p className="text-xs text-text-secondary">
                            Ref: {selected.application.applicationReference} • Mobile: +91 {selected.application.maskedMobile}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button onClick={handleStartCall}>
                            <Video className="h-4 w-4" /> Start Simulated Video KYC
                          </Button>
                          {selected.application.applicationStatus === 'UnderReview' && (
                            <Button variant="success" onClick={handleApproveAndActivate}>
                              <CheckCircle2 className="h-4 w-4" /> Approve &amp; Activate Account
                            </Button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid sm:grid-cols-2 gap-4">
                          <div className="aspect-video rounded-xl bg-primary/95 text-white flex flex-col items-center justify-center p-4">
                            <UserCheck className="h-10 w-10 text-accent mb-2" />
                            <p className="text-sm font-semibold">{selected.applicantName}</p>
                            <p className="text-[11px] text-white/60">Applicant Video Placeholder</p>
                          </div>
                          <div className="aspect-video rounded-xl bg-primary-light text-white flex flex-col items-center justify-center p-4">
                            <Video className="h-10 w-10 text-accent mb-2" />
                            <p className="text-sm font-semibold">KYC Agent (You)</p>
                            <p className="text-[11px] text-white/60">Connection: Simulated HD</p>
                          </div>
                        </div>
                        <div className="flex justify-center gap-3">
                          <Button size="sm" variant="outline" onClick={() => setMicOn((m) => !m)}>
                            {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4 text-danger" />}
                            {micOn ? 'Mic On' : 'Muted'}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setCamOn((c) => !c)}>
                            {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4 text-danger" />}
                            {camOn ? 'Camera On' : 'Camera Off'}
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => setInCall(false)}>
                            End Call
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Documents & Verification Checklist */}
                <div className="grid sm:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader><CardTitle className="text-sm flex items-center gap-2"><FileText className="h-4 w-4 text-accent" /> Uploaded KYC Documents</CardTitle></CardHeader>
                    <CardContent className="space-y-2 text-xs">
                      {selected.documents.map((d: any) => (
                        <div key={d.documentId} className="flex items-center justify-between rounded-lg border border-border p-2.5">
                          <div>
                            <p className="font-semibold text-primary">{d.documentType}</p>
                            <p className="text-text-secondary">{d.fileName}</p>
                          </div>
                          <GenericStatusBadge status={d.verificationStatus} />
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader><CardTitle className="text-sm">Agent Verification Checklist</CardTitle></CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      {[
                        { key: 'identityReviewed', label: 'Applicant identity reviewed' },
                        { key: 'detailsChecked', label: 'Personal details verified' },
                        { key: 'panReviewed', label: 'PAN / ID document reviewed' },
                        { key: 'livePresenceChecked', label: 'Live presence confirmed' },
                        { key: 'addressChecked', label: 'Address details reviewed' },
                      ].map((item) => (
                        <label key={item.key} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checklist[item.key]}
                            onChange={(e) => setChecklist({ ...checklist, [item.key]: e.target.checked })}
                            className="h-4 w-4 accent-accent"
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}

                      <textarea
                        rows={2}
                        placeholder="Agent notes / reason (required if requesting info or rejecting)..."
                        value={comments}
                        onChange={(e) => setComments(e.target.value)}
                        className="w-full rounded-lg border border-border p-2 text-xs"
                      />

                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button size="sm" variant="success" onClick={() => handleComplete('Successful')}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verification Successful
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleComplete('MoreInfoRequired')}>
                          <AlertTriangle className="h-3.5 w-3.5 text-warning" /> More Info
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => handleComplete('Failed')}>
                          <XCircle className="h-3.5 w-3.5" /> Fail
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </StaffLayout>
  );
}

