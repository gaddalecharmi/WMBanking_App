import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { AppShell } from '@/components/shared/AppShell';
import { StepProgress } from '@/components/shared/StepProgress';
import { OtpInput } from '@/components/shared/OtpInput';
import { AccountOpeningTermsText } from '@/components/shared/TermsContent';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardContent } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse, AppointmentSlot } from '@/types';
import {
  Smartphone,
  User,
  FileText,
  UploadCloud,
  Calendar,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Trash2,
  AlertCircle,
  Clock,
  ShieldCheck,
  Edit3,
} from 'lucide-react';

const STEPS = [
  'Mobile',
  'Personal',
  'KYC Details',
  'Documents',
  'Video Slot',
  'Review',
  'Submitted',
];

export default function OpenAccountFlow() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [step, setStep] = useState(0); // 0..6
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // App identity
  const [applicationId, setApplicationId] = useState('');
  const [applicationRef, setApplicationRef] = useState('');
  const [accountType, setAccountType] = useState('Savings');

  // Step 0: Mobile + OTP
  const [mobile, setMobile] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);

  // Step 1: Personal
  const [personal, setPersonal] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    dateOfBirth: '',
    gender: 'Prefer not to say',
    email: '',
    fathersName: '',
    occupation: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });

  // Step 2: KYC
  const [kyc, setKyc] = useState({
    panNumber: '',
    identityDocType: 'Passport',
    identityDocNumber: '',
    addressProofType: 'Utility Bill',
    addressProofNumber: '',
    consentKyc: false,
  });

  // Step 3: Documents
  const [docType, setDocType] = useState('PAN Card');
  const [uploadedDocs, setUploadedDocs] = useState<
    { documentId: string; documentType: string; fileName: string; fileSize: number; verificationStatus: string }[]
  >([]);

  // Step 4: Video KYC Scheduler
  const today = new Date();
  const availableDates = Array.from({ length: 10 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i + 1);
    return d.toISOString().split('T')[0];
  });
  const [selectedDate, setSelectedDate] = useState(availableDates[0]);
  const [slots, setSlots] = useState<AppointmentSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<AppointmentSlot | null>(null);
  const [prepAck, setPrepAck] = useState(false);
  const [bookedAppt, setBookedAppt] = useState<{ date: string; startTime: string; endTime: string } | null>(null);

  // Step 5: Review & Consent
  const [consents, setConsents] = useState({
    confirmAccuracy: false,
    consentPrivacy: false,
    acceptTerms: false,
    acknowledgeReview: false,
    marketingOptIn: false,
  });
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  // Step 6: Confirmation
  const [submissionResult, setSubmissionResult] = useState<{
    applicationReference: string;
    accountType: string;
    maskedMobile: string;
    status: string;
    appointmentDate: string;
    appointmentTime: string;
  } | null>(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  useEffect(() => {
    if (step === 4 && selectedDate) {
      api
        .get<ApiResponse<AppointmentSlot[]>>(`/onboarding/appointments/available-slots?date=${selectedDate}`)
        .then((res) => {
          if (res.data.success && res.data.data) setSlots(res.data.data);
        })
        .catch(() => {});
    }
  }, [step, selectedDate]);

  const isValidMobile = /^[6-9]\d{9}$/.test(mobile);

  const handleSendOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<ApiResponse<{ demoOtpHint?: string }>>('/auth/mobile/start-verification', {
        mobileNumber: mobile,
      });
      if (data.success) {
        setOtpSent(true);
        setDemoOtpHint(data.data?.demoOtpHint ?? null);
        setCountdown(60);
        addToast('success', 'OTP Sent', 'Verify your mobile number to start your application.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndStart = async () => {
    setError('');
    setLoading(true);
    try {
      const vRes = await api.post<ApiResponse<unknown>>('/auth/mobile/verify-otp', {
        mobileNumber: mobile,
        otp,
        purpose: 'Registration',
      });
      if (!vRes.data.success) {
        setError(vRes.data.message);
        return;
      }

      const startRes = await api.post<ApiResponse<{ applicationId: string; applicationReference: string }>>(
        '/onboarding/start',
        { mobileNumber: mobile, accountType }
      );
      if (startRes.data.success && startRes.data.data) {
        setApplicationId(startRes.data.data.applicationId);
        setApplicationRef(startRes.data.data.applicationReference);
        setStep(1);
        addToast('success', 'Application Created', `Reference: ${startRes.data.data.applicationReference}`);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePersonal = async () => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.put<ApiResponse<unknown>>(`/onboarding/${applicationId}/personal-details`, personal);
      if (data.success) {
        setStep(2);
      } else {
        setError(data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Check all required personal details.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveKyc = async () => {
    setError('');
    if (!kyc.consentKyc) {
      setError('Please consent to KYC processing to continue.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.put<ApiResponse<unknown>>(`/onboarding/${applicationId}/kyc-details`, kyc);
      if (data.success) {
        setStep(3);
      } else {
        setError(data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Check all required KYC fields.');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadFile = async (file: File) => {
    setError('');
    const formData = new FormData();
    formData.append('documentType', docType);
    formData.append('file', file);
    setLoading(true);
    try {
      const { data } = await api.post<ApiResponse<any>>(`/onboarding/${applicationId}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (data.success && data.data) {
        setUploadedDocs((prev) => [data.data, ...prev]);
        addToast('success', 'Uploaded', `${file.name} uploaded securely.`);
      } else {
        setError(data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Document upload failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      await api.delete(`/onboarding/${applicationId}/documents/${docId}`);
      setUploadedDocs((prev) => prev.filter((d) => d.documentId !== docId));
    } catch {
      addToast('error', 'Error', 'Could not remove document.');
    }
  };

  const handleBookSlot = async () => {
    if (!selectedSlot) return;
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<ApiResponse<any>>(`/onboarding/${applicationId}/appointments`, {
        date: selectedSlot.date,
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
      });
      if (data.success && data.data) {
        setBookedAppt(data.data);
        addToast('success', 'Appointment Booked', `${data.data.date} at ${data.data.startTime} IST`);
        setStep(5);
      } else {
        setError(data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Could not book slot.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitApplication = async () => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<ApiResponse<any>>(`/onboarding/${applicationId}/submit`, consents);
      if (data.success && data.data) {
        setSubmissionResult(data.data);
        setStep(6);
        addToast('success', 'Application Submitted!', 'Your Video KYC application is confirmed.');
      } else {
        setError(data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Submission failed.');
    } finally {
      setLoading(false);
    }
  };

  const maskPan = (pan: string) => (pan.length >= 6 ? `${pan.slice(0, 5)}****${pan.slice(-1)}` : pan);

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-10">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-primary">Open your first OneBank account</h1>
            <p className="text-xs sm:text-sm text-text-secondary">
              Complete your details, upload KYC documents, and schedule Video KYC.
            </p>
          </div>
          {applicationRef && (
            <div className="rounded-lg bg-accent-light px-3 py-1.5 text-xs font-mono font-bold text-accent">
              Ref: {applicationRef}
            </div>
          )}
        </div>

        <StepProgress steps={STEPS} currentStep={step} />

        <Card>
          <CardContent className="p-6 sm:p-8">
            {error && (
              <div className="mb-6 flex items-start gap-2 rounded-xl bg-danger/10 border border-danger/30 p-3.5 text-sm text-danger">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* STEP 0: MOBILE VERIFICATION */}
            {step === 0 && (
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <Smartphone className="h-6 w-6 text-accent" />
                  <h2 className="text-xl font-bold text-primary">Step 1: Mobile Verification</h2>
                </div>

                <div>
                  <label className="block text-xs font-medium text-primary mb-2">Account Type</label>
                  <div className="grid grid-cols-2 gap-3">
                    {['Savings', 'Current'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setAccountType(t)}
                        className={`rounded-xl border-2 p-3 text-sm font-semibold transition-all ${
                          accountType === t ? 'border-accent bg-accent-light/30 text-primary' : 'border-border text-text-secondary'
                        }`}
                      >
                        OneBank {t} Account
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-primary mb-2">Mobile Number (+91)</label>
                  <div className="flex gap-2">
                    <div className="h-11 px-4 rounded-lg border border-border bg-background flex items-center text-sm font-semibold text-primary">+91</div>
                    <Input
                      type="tel"
                      maxLength={10}
                      disabled={otpSent}
                      placeholder="10-digit Indian mobile number"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    />
                  </div>
                </div>

                {!otpSent ? (
                  <Button className="w-full" disabled={!isValidMobile} isLoading={loading} onClick={handleSendOtp}>
                    Send Verification OTP <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <div className="space-y-4 pt-2 border-t border-border">
                    {demoOtpHint && (
                      <div className="text-xs bg-accent-light border border-accent/30 rounded-lg p-2.5 text-center">
                        <strong>Verification OTP:</strong> <span className="font-mono font-bold text-accent">{demoOtpHint}</span>
                      </div>
                    )}
                    <OtpInput value={otp} onChange={setOtp} disabled={loading} />
                    <div className="flex justify-between items-center text-xs">
                      <button type="button" onClick={() => setOtpSent(false)} className="text-text-secondary hover:text-primary">
                        Change Mobile
                      </button>
                      <span className="text-text-secondary">
                        {countdown > 0 ? `Resend in ${countdown}s` : (
                          <button type="button" onClick={handleSendOtp} className="text-accent font-semibold">Resend OTP</button>
                        )}
                      </span>
                    </div>
                    <Button className="w-full" disabled={otp.length !== 6} isLoading={loading} onClick={handleVerifyAndStart}>
                      Verify &amp; Start Application <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* STEP 1: PERSONAL DETAILS */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <User className="h-6 w-6 text-accent" />
                  <h2 className="text-xl font-bold text-primary">Step 2: Personal &amp; Address Details</h2>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">First Name *</label>
                    <Input value={personal.firstName} onChange={(e) => setPersonal({ ...personal, firstName: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">Middle Name</label>
                    <Input value={personal.middleName} onChange={(e) => setPersonal({ ...personal, middleName: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">Last Name *</label>
                    <Input value={personal.lastName} onChange={(e) => setPersonal({ ...personal, lastName: e.target.value })} />
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">Date of Birth (18+) *</label>
                    <Input type="date" value={personal.dateOfBirth} onChange={(e) => setPersonal({ ...personal, dateOfBirth: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">Email Address *</label>
                    <Input type="email" value={personal.email} onChange={(e) => setPersonal({ ...personal, email: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">Occupation</label>
                    <Input value={personal.occupation} onChange={(e) => setPersonal({ ...personal, occupation: e.target.value })} />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">Address Line 1 *</label>
                    <Input value={personal.addressLine1} onChange={(e) => setPersonal({ ...personal, addressLine1: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">Address Line 2</label>
                    <Input value={personal.addressLine2} onChange={(e) => setPersonal({ ...personal, addressLine2: e.target.value })} />
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">City *</label>
                    <Input value={personal.city} onChange={(e) => setPersonal({ ...personal, city: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">State *</label>
                    <Input value={personal.state} onChange={(e) => setPersonal({ ...personal, state: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">PIN Code *</label>
                    <Input maxLength={6} value={personal.postalCode} onChange={(e) => setPersonal({ ...personal, postalCode: e.target.value.replace(/\D/g, '').slice(0, 6) })} />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button isLoading={loading} onClick={handleSavePersonal}>
                    Save &amp; Continue <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 2: KYC DETAILS */}
            {step === 2 && (
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <FileText className="h-6 w-6 text-accent" />
                  <h2 className="text-xl font-bold text-primary">Step 3: KYC Details</h2>
                </div>

                <div className="rounded-xl bg-background p-4 text-xs text-text-secondary">
                  Please enter accurate KYC details for verification.
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">PAN (10 characters)</label>
                    <Input
                      maxLength={10}
                      placeholder="ABCDE1234F"
                      value={kyc.panNumber}
                      onChange={(e) => setKyc({ ...kyc, panNumber: e.target.value.toUpperCase() })}
                    />
                    {kyc.panNumber.length >= 6 && (
                      <p className="text-[11px] text-text-secondary mt-1">Masked display: {maskPan(kyc.panNumber)}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">Identity Document Type *</label>
                    <select
                      value={kyc.identityDocType}
                      onChange={(e) => setKyc({ ...kyc, identityDocType: e.target.value })}
                      className="h-11 w-full rounded-lg border border-border bg-white px-3 text-sm text-primary"
                    >
                      <option value="Passport">Passport</option>
                      <option value="Driving License">Driving License</option>
                      <option value="Voter ID">Voter ID</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">Identity Document Number *</label>
                    <Input value={kyc.identityDocNumber} onChange={(e) => setKyc({ ...kyc, identityDocNumber: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">Address Proof Type *</label>
                    <select
                      value={kyc.addressProofType}
                      onChange={(e) => setKyc({ ...kyc, addressProofType: e.target.value })}
                      className="h-11 w-full rounded-lg border border-border bg-white px-3 text-sm text-primary"
                    >
                      <option value="Utility Bill">Utility Bill</option>
                      <option value="Bank Statement">Bank Statement</option>
                      <option value="Passport">Passport</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-primary cursor-pointer pt-2">
                  <input
                    type="checkbox"
                    checked={kyc.consentKyc}
                    onChange={(e) => setKyc({ ...kyc, consentKyc: e.target.checked })}
                    className="mt-0.5 h-4 w-4 accent-accent"
                  />
                  <span>I consent to OneBank processing these KYC details for account opening verification.</span>
                </label>

                <div className="flex justify-between pt-2">
                  <Button variant="outline" onClick={() => setStep(1)}><ArrowLeft className="h-4 w-4" /> Back</Button>
                  <Button isLoading={loading} onClick={handleSaveKyc}>Save &amp; Continue <ArrowRight className="h-4 w-4" /></Button>
                </div>
              </div>
            )}

            {/* STEP 3: DOCUMENT UPLOAD */}
            {step === 3 && (
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <UploadCloud className="h-6 w-6 text-accent" />
                  <h2 className="text-xl font-bold text-primary">Step 4: Upload Required KYC Documents</h2>
                </div>

                <div className="grid sm:grid-cols-3 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-medium text-primary mb-1">Document Type</label>
                    <select
                      value={docType}
                      onChange={(e) => setDocType(e.target.value)}
                      className="h-11 w-full rounded-lg border border-border bg-white px-3 text-sm text-primary"
                    >
                      <option value="PAN Card">PAN Card</option>
                      <option value="Aadhaar Card">Aadhaar Card</option>
                      <option value="SSC Certificate">SSC Certificate</option>
                      <option value="Identity Proof">Identity Proof</option>
                      <option value="Address Proof">Address Proof</option>
                      <option value="Photograph">Photograph</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="flex items-center justify-center gap-2 h-11 rounded-lg border-2 border-dashed border-accent/50 bg-accent-light/20 text-xs font-semibold text-primary cursor-pointer hover:bg-accent-light/40">
                      <UploadCloud className="h-4 w-4 text-accent" />
                      <span>Choose PDF, JPG, or PNG (Max 5 MB)</span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadFile(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  {uploadedDocs.length === 0 ? (
                    <p className="text-xs text-text-secondary text-center py-6 border border-dashed border-border rounded-xl">
                      Please upload both your PAN Card and Aadhaar Card (or Identity Proof) to proceed.
                    </p>
                  ) : (
                    uploadedDocs.map((d) => (
                      <div key={d.documentId} className="flex items-center justify-between rounded-xl border border-border p-3 text-xs">
                        <div>
                          <span className="font-semibold text-primary">{d.documentType}</span>
                          <span className="text-text-secondary ml-2">({d.fileName} • {(d.fileSize / 1024).toFixed(1)} KB)</span>
                        </div>
                        <button type="button" onClick={() => handleDeleteDoc(d.documentId)} className="text-danger hover:underline flex items-center gap-1">
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex justify-between pt-2">
                  <Button variant="outline" onClick={() => setStep(2)}><ArrowLeft className="h-4 w-4" /> Back</Button>
                  <Button
                    onClick={() => {
                      const hasPan = uploadedDocs.some((d) => d.documentType === 'PAN Card');
                      const hasId = uploadedDocs.some((d) => d.documentType === 'Aadhaar Card' || d.documentType === 'Identity Proof');
                      if (!hasPan || !hasId) {
                        addToast('warning', 'Required Documents', 'Please upload both PAN Card and Aadhaar Card (or Identity Proof) before scheduling Video KYC.');
                        return;
                      }
                      setStep(4);
                    }}
                  >
                    Continue to Video KYC Slot <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 4: VIDEO KYC APPOINTMENT SCHEDULER */}
            {step === 4 && (
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <Calendar className="h-6 w-6 text-accent" />
                  <div>
                    <h2 className="text-xl font-bold text-primary">Schedule your video verification</h2>
                    <p className="text-xs text-text-secondary">Choose a 30-minute slot in Asia/Kolkata (IST) timezone.</p>
                  </div>
                </div>

                {/* Date Picker */}
                <div>
                  <label className="block text-xs font-medium text-primary mb-2">1. Select Date</label>
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {availableDates.map((d) => {
                      const dt = new Date(d);
                      const isSel = selectedDate === d;
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => { setSelectedDate(d); setSelectedSlot(null); }}
                          className={`shrink-0 w-20 rounded-xl border-2 p-2.5 text-center transition-all ${
                            isSel ? 'border-accent bg-accent-light/30 text-primary' : 'border-border bg-white text-text-secondary hover:border-accent/40'
                          }`}
                        >
                          <div className="text-[10px] uppercase">{dt.toLocaleDateString('en-IN', { weekday: 'short' })}</div>
                          <div className="text-lg font-bold">{dt.getDate()}</div>
                          <div className="text-[10px]">{dt.toLocaleDateString('en-IN', { month: 'short' })}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Time Slots */}
                <div>
                  <label className="block text-xs font-medium text-primary mb-2">2. Select Time Slot (IST)</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {slots.map((slot) => {
                      const isSel = selectedSlot?.startTime === slot.startTime && selectedSlot?.date === slot.date;
                      return (
                        <button
                          key={slot.startTime}
                          type="button"
                          disabled={!slot.isAvailable}
                          onClick={() => setSelectedSlot(slot)}
                          className={`rounded-lg border px-3 py-2.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                            !slot.isAvailable
                              ? 'border-border bg-background text-text-secondary/40 line-through cursor-not-allowed'
                              : isSel
                              ? 'border-accent bg-accent text-white font-semibold'
                              : 'border-border bg-white text-primary hover:border-accent'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" /> {slot.startTime} - {slot.endTime}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Preparation Checklist */}
                <div className="rounded-xl bg-background p-4 space-y-2.5">
                  <p className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-accent" /> Before your video verification
                  </p>
                  <ul className="grid sm:grid-cols-2 gap-1.5 text-[11px] text-text-secondary">
                    <li>• Ensure stable internet &amp; a well-lit room</li>
                    <li>• Keep original PAN &amp; ID documents handy</li>
                    <li>• Ensure camera &amp; microphone are working</li>
                    <li>• Never share ATM PIN, CVV, or MPIN</li>
                  </ul>
                  <label className="flex items-center gap-2 pt-1 text-xs font-medium text-primary cursor-pointer">
                    <input type="checkbox" checked={prepAck} onChange={(e) => setPrepAck(e.target.checked)} className="h-4 w-4 accent-accent" />
                    I understand the video verification requirements.
                  </label>
                </div>

                <div className="flex justify-between">
                  <Button variant="outline" onClick={() => setStep(3)}><ArrowLeft className="h-4 w-4" /> Back</Button>
                  <Button disabled={!selectedSlot || !prepAck} isLoading={loading} onClick={handleBookSlot}>
                    Confirm Appointment <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 5: REVIEW & CONSENT */}
            {step === 5 && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold text-primary">Step 6: Review &amp; Consent</h2>

                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl border border-border p-4 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-primary">Personal Details</span>
                      <button type="button" onClick={() => setStep(1)} className="text-accent flex items-center gap-1"><Edit3 className="h-3 w-3" /> Edit</button>
                    </div>
                    <p>{personal.firstName} {personal.lastName}</p>
                    <p className="text-text-secondary">{personal.email}</p>
                    <p className="text-text-secondary">{personal.addressLine1}, {personal.city}, {personal.state} - {personal.postalCode}</p>
                  </div>

                  <div className="rounded-xl border border-border p-4 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-primary">KYC &amp; Appointment</span>
                      <button type="button" onClick={() => setStep(4)} className="text-accent flex items-center gap-1"><Edit3 className="h-3 w-3" /> Edit</button>
                    </div>
                    <p>PAN: <span className="font-mono">{maskPan(kyc.panNumber || 'DEMO0000X')}</span></p>
                    <p className="text-text-secondary">Documents uploaded: {uploadedDocs.length}</p>
                    {bookedAppt && (
                      <p className="text-accent font-semibold">Video KYC: {bookedAppt.date} ({bookedAppt.startTime} - {bookedAppt.endTime} IST)</p>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  {[
                    { key: 'confirmAccuracy', text: 'I confirm that the information provided in this application is accurate to the best of my knowledge.' },
                    { key: 'consentPrivacy', text: 'I consent to the processing of my personal information for identity verification and account-opening purposes.' },
                    { key: 'acceptTerms', text: 'I have read and agree to the OneBank Account Opening Terms and Conditions.' },
                    { key: 'acknowledgeReview', text: 'I understand that submitting this application does not guarantee account approval.' },
                  ].map((c) => (
                    <label key={c.key} className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={(consents as any)[c.key]}
                        onChange={(e) => setConsents({ ...consents, [c.key]: e.target.checked })}
                        className="mt-0.5 h-4 w-4 accent-accent"
                      />
                      <span className="text-primary">{c.text}</span>
                    </label>
                  ))}
                  <button type="button" onClick={() => setTermsModalOpen(true)} className="text-accent font-semibold underline ml-6">
                    Read Account Opening Terms &amp; Conditions
                  </button>
                </div>

                <div className="flex justify-between pt-2">
                  <Button variant="outline" onClick={() => setStep(4)}><ArrowLeft className="h-4 w-4" /> Back</Button>
                  <Button
                    disabled={!consents.confirmAccuracy || !consents.consentPrivacy || !consents.acceptTerms || !consents.acknowledgeReview}
                    isLoading={loading}
                    onClick={handleSubmitApplication}
                  >
                    Submit Application
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 6: SUBMITTED CONFIRMATION */}
            {step === 6 && submissionResult && (
              <div className="text-center space-y-6 py-4">
                <div className="w-16 h-16 rounded-full bg-success/15 text-success flex items-center justify-center mx-auto">
                  <CheckCircle2 className="h-9 w-9" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-primary">Your account opening application has been submitted!</h2>
                  <p className="text-sm text-text-secondary mt-1">Status: <strong>{submissionResult.status}</strong></p>
                </div>

                <div className="rounded-xl border border-border bg-background/50 p-5 text-left max-w-md mx-auto space-y-2 text-xs sm:text-sm">
                  <div className="flex justify-between"><span className="text-text-secondary">Application Reference</span><span className="font-mono font-bold text-primary">{submissionResult.applicationReference}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Account Type</span><span className="font-semibold">{submissionResult.accountType}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Mobile</span><span className="font-mono">+91 {submissionResult.maskedMobile}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Video KYC Date</span><span className="font-semibold">{submissionResult.appointmentDate}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Time Slot</span><span className="font-semibold">{submissionResult.appointmentTime}</span></div>
                </div>

                <div className="flex flex-col sm:flex-row justify-center gap-3">
                  <Button onClick={() => navigate(`/applications/${applicationId}`)}>
                    Track Application <ArrowRight className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" onClick={() => navigate('/welcome')}>
                    Back to Home
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Modal isOpen={termsModalOpen} onClose={() => setTermsModalOpen(false)} title="OneBank Account Opening Terms" size="lg">
        <div className="max-h-96 overflow-y-auto pr-2">
          <AccountOpeningTermsText />
        </div>
      </Modal>
    </AppShell>
  );
}

