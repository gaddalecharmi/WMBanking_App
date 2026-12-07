import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { AppShell } from '@/components/shared/AppShell';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { GenericStatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { ApiResponse, ApplicationStatusDetail } from '@/types';
import { CheckCircle2, Clock, Circle, ArrowLeft, Info, Video, VideoOff, Mic, MicOff, PhoneOff } from 'lucide-react';

export default function ApplicationTrackingPage() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<ApplicationStatusDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [inMeeting, setInMeeting] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const loadStatus = () => {
    if (!applicationId) return;
    api
      .get<ApiResponse<ApplicationStatusDetail>>(`/onboarding/${applicationId}/status`)
      .then((res) => {
        if (res.data.success && res.data.data) setData(res.data.data);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStatus();
  }, [applicationId]);

  useEffect(() => {
    if (!data || !['AppointmentScheduled', 'VideoKycPending', 'UnderReview'].includes(data.status)) {
      return;
    }
    const timer = setInterval(loadStatus, 5000);
    return () => clearInterval(timer);
  }, [data?.status, applicationId]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleJoinMeeting = async () => {
    setInMeeting(true);
    setMediaError('');
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        streamRef.current = stream;
        setCameraActive(true);
        if (videoRef.current) videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraActive(false);
      setMediaError('Camera/microphone permission not granted. You are still connected to the session.');
    }
  };

  const handleLeaveMeeting = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
    setInMeeting(false);
  };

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

            {/* Video KYC Live Meeting Room */}
            {(data.appointmentStatus === 'Scheduled' || data.appointmentStatus === 'InProgress') && (
              <div className={`rounded-xl border p-4 space-y-3 ${
                data.appointmentStatus === 'InProgress'
                  ? 'border-success/40 bg-success/5'
                  : 'border-border bg-background'
              }`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-primary flex items-center gap-2">
                      <Video className={`h-4 w-4 ${data.appointmentStatus === 'InProgress' ? 'text-success' : 'text-accent'}`} />
                      {data.appointmentStatus === 'InProgress'
                        ? 'Video KYC Session Is Live Now'
                        : 'Scheduled Video KYC Session'}
                    </p>
                    <p className="text-xs text-text-secondary mt-0.5">
                      Slot: {data.appointmentDate} ({data.appointmentSlot}) —{' '}
                      {data.appointmentStatus === 'InProgress'
                        ? 'Your KYC Agent is waiting in the meeting room.'
                        : 'Waiting for your KYC Agent to start the call.'}
                    </p>
                  </div>
                  {!inMeeting ? (
                    <Button
                      size="sm"
                      variant={data.appointmentStatus === 'InProgress' ? 'success' : 'outline'}
                      onClick={handleJoinMeeting}
                    >
                      <Video className="h-4 w-4" />
                      {data.appointmentStatus === 'InProgress' ? 'Join Video KYC Meeting' : 'Test Camera & Join Waiting Room'}
                    </Button>
                  ) : (
                    <Button size="sm" variant="danger" onClick={handleLeaveMeeting}>
                      <PhoneOff className="h-4 w-4" /> Leave Call
                    </Button>
                  )}
                </div>

                {inMeeting && (
                  <div className="rounded-xl bg-primary text-white p-4 space-y-3">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="aspect-video rounded-lg bg-black/50 overflow-hidden flex items-center justify-center relative">
                        {cameraActive ? (
                          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                        ) : (
                          <div className="text-center text-xs text-white/70 p-3">
                            <VideoOff className="h-6 w-6 mx-auto mb-1" />
                            Camera Preview Unavailable
                          </div>
                        )}
                        <span className="absolute bottom-2 left-2 text-[10px] bg-black/60 px-2 py-0.5 rounded">You</span>
                      </div>
                      <div className="aspect-video rounded-lg bg-white/10 flex flex-col items-center justify-center p-4 text-center">
                        <Video className="h-8 w-8 text-accent mb-2" />
                        <p className="text-xs font-semibold">OneBank KYC Agent</p>
                        <p className="text-[11px] text-white/75 mt-1">
                          {data.appointmentStatus === 'InProgress'
                            ? 'Connected — Keep your original PAN & Aadhaar visible.'
                            : 'Waiting for agent to start session...'}
                        </p>
                      </div>
                    </div>
                    {mediaError && <p className="text-[11px] text-warning">{mediaError}</p>}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/75">Keep original PAN &amp; Aadhaar ready</span>
                      <button
                        type="button"
                        onClick={() => setMicMuted((m) => !m)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25"
                      >
                        {micMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                        {micMuted ? 'Unmute' : 'Mute'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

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

