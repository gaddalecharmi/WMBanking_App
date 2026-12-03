import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { AppShell } from '@/components/shared/AppShell';
import { StepProgress } from '@/components/shared/StepProgress';
import { OtpInput } from '@/components/shared/OtpInput';
import { DigitalBankingTermsText } from '@/components/shared/TermsContent';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse, AccountDiscoveryResponse, DiscoveredAccount } from '@/types';
import {
  Smartphone,
  ShieldCheck,
  Building2,
  CreditCard,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';

const STEPS = [
  'Mobile Verification',
  'Account Discovery',
  'Account Verification',
  'Set MPIN',
  'Terms & Activation',
];

export default function ExistingCustomerFlow() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  // Sub-phase: mobile | otp | accounts | verify | mpin | terms | success
  const [phase, setPhase] = useState<'mobile' | 'otp' | 'accounts' | 'verify' | 'mpin' | 'terms' | 'success'>('mobile');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Step 1
  const [mobile, setMobile] = useState('');
  const [maskedMobile, setMaskedMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);

  // Step 2
  const [discovery, setDiscovery] = useState<AccountDiscoveryResponse | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<DiscoveredAccount | null>(null);

  // Step 3
  const [debitLast4, setDebitLast4] = useState('');

  // Step 4
  const [mpin, setMpin] = useState('');
  const [confirmMpin, setConfirmMpin] = useState('');
  const [showMpin, setShowMpin] = useState(false);

  // Step 5
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [activationResult, setActivationResult] = useState<{
    customerName: string;
    maskedAccountNumber: string;
    accountType: string;
    branch: string;
    registeredAt: string;
  } | null>(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const currentStepIdx =
    phase === 'mobile' || phase === 'otp' ? 0 :
    phase === 'accounts' ? 1 :
    phase === 'verify' ? 2 :
    phase === 'mpin' ? 3 : 4;

  const isValidMobile = /^[6-9]\d{9}$/.test(mobile);

  const handleStartOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<ApiResponse<{ maskedMobile: string; demoOtpHint?: string }>>(
        '/auth/mobile/start-verification',
        { mobileNumber: mobile }
      );
      if (data.success && data.data) {
        setMaskedMobile(data.data.maskedMobile);
        setDemoOtpHint(data.data.demoOtpHint ?? null);
        setCountdown(60);
        setOtp('');
        setPhase('otp');
        addToast('success', 'OTP Sent', `Verification code sent to +91 ${data.data.maskedMobile}`);
      } else {
        setError(data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<ApiResponse<{ demoOtpHint?: string }>>('/auth/mobile/resend-otp', {
        mobileNumber: mobile,
      });
      if (data.success) {
        setDemoOtpHint(data.data?.demoOtpHint ?? null);
        setCountdown(60);
        addToast('info', 'OTP Resent', 'A new verification code has been sent.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to resend OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/auth/mobile/verify-otp', {
        mobileNumber: mobile,
        otp,
        purpose: 'Registration',
      });
      if (!data.success) {
        setError(data.message);
        return;
      }

      // Immediately discover accounts linked to verified mobile
      const discRes = await api.post<ApiResponse<AccountDiscoveryResponse>>('/existing-customer/discover', {
        mobileNumber: mobile,
      });
      setDiscovery(discRes.data.data);
      setPhase('accounts');
    } catch (err: any) {
      setError(err.response?.data?.message || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAccount = (acct: DiscoveredAccount) => {
    setError('');
    setSelectedAccount(acct);
    if (!acct.isAlreadyRegistered) {
      setDebitLast4('');
      setPhase('verify');
    }
  };

  const handleVerifyAccount = async () => {
    if (!selectedAccount) return;
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/existing-customer/verify-account', {
        accountId: selectedAccount.accountId,
        debitCardLast4: debitLast4,
      });
      if (data.success) {
        addToast('success', 'Verified', 'Account ownership verified.');
        setPhase('mpin');
      } else {
        setError(data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleContinueFromMpin = () => {
    setError('');
    if (!/^\d{6}$/.test(mpin)) {
      setError('MPIN must be exactly 6 numeric digits.');
      return;
    }
    if (/^(\d)\1{5}$/.test(mpin) || mpin === '123456' || mpin === '654321') {
      setError('Please choose a stronger MPIN. Avoid repeating or sequential digits.');
      return;
    }
    if (mpin !== confirmMpin) {
      setError('MPINs do not match. Please try again.');
      return;
    }
    setPhase('terms');
  };

  const handleActivate = async () => {
    if (!selectedAccount) return;
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<ApiResponse<any>>('/existing-customer/register-digital-banking', {
        accountId: selectedAccount.accountId,
        mpin,
        confirmMpin,
        acceptTerms,
        termsVersion: '1.0',
      });
      if (data.success && data.data) {
        setActivationResult(data.data);
        setPhase('success');
        addToast('success', 'Activated!', 'Your EaseBanking digital access is ready.');
      } else {
        setError(data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Activation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-10">
        {phase !== 'success' && <StepProgress steps={STEPS} currentStep={currentStepIdx} />}

        <Card className="overflow-hidden">
          <CardContent className="p-6 sm:p-10">
            {error && (
              <div className="mb-6 flex items-start gap-2.5 rounded-xl bg-danger/10 border border-danger/30 p-3.5 text-sm text-danger">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* STEP 1A: MOBILE ENTRY */}
            {phase === 'mobile' && (
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-accent-light text-accent flex items-center justify-center">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-primary">Let&apos;s verify your mobile number</h1>
                    <p className="text-sm text-text-secondary">
                      Enter the mobile number registered with OneBank to locate your eligible accounts.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-primary mb-2">Registered Mobile Number</label>
                  <div className="flex gap-2">
                    <div className="h-11 px-4 rounded-lg border border-border bg-background flex items-center text-sm font-semibold text-primary shrink-0">
                      +91
                    </div>
                    <Input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="Enter 10-digit mobile number (e.g. 9876543210)"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      error={mobile.length > 0 && !isValidMobile ? 'Enter a valid 10-digit Indian mobile number starting with 6-9.' : undefined}
                    />
                  </div>
                </div>

                <Button className="w-full" disabled={!isValidMobile} isLoading={loading} onClick={handleStartOtp}>
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>

                <p className="text-xs text-text-secondary text-center leading-relaxed">
                  Your mobile number is used for secure verification. We will never ask you to share your ATM PIN or banking password.
                </p>
              </div>
            )}

            {/* STEP 1B: OTP VERIFICATION */}
            {phase === 'otp' && (
              <div className="space-y-6 text-center">
                <div className="w-12 h-12 rounded-xl bg-accent-light text-accent flex items-center justify-center mx-auto">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-primary">Verify your mobile number</h1>
                  <p className="mt-1 text-sm text-text-secondary">
                    We have sent a verification code to <strong>+91 {maskedMobile}</strong>.
                  </p>
                </div>

                {demoOtpHint && (
                  <div className="rounded-lg bg-accent-light border border-accent/30 py-2 px-4 text-xs text-primary inline-block">
                    <strong>Verification OTP:</strong> Use code <span className="font-mono font-bold text-accent">{demoOtpHint}</span>
                  </div>
                )}

                <OtpInput value={otp} onChange={setOtp} disabled={loading} />

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Button variant="ghost" size="sm" onClick={() => setPhase('mobile')}>
                    <ArrowLeft className="h-4 w-4" /> Change Mobile Number
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={countdown > 0 || loading}
                    onClick={handleResendOtp}
                  >
                    {countdown > 0 ? `Resend OTP in ${countdown}s` : 'Resend OTP'}
                  </Button>
                </div>

                <Button className="w-full" disabled={otp.length !== 6} isLoading={loading} onClick={handleVerifyOtp}>
                  Verify &amp; Discover Accounts
                </Button>
              </div>
            )}

            {/* STEP 2: ACCOUNT DISCOVERY */}
            {phase === 'accounts' && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold text-primary">Accounts linked to your mobile number</h1>
                  <p className="mt-1 text-sm text-text-secondary">
                    {discovery && discovery.accounts.length > 0
                      ? `Welcome, ${discovery.customerName}. Select the account you want to register for EaseBanking.`
                      : 'We checked OneBank records for your verified mobile number.'}
                  </p>
                </div>

                {!discovery || discovery.accounts.length === 0 ? (
                  <div className="rounded-xl border border-border bg-background/60 p-8 text-center space-y-4">
                    <Building2 className="h-10 w-10 text-text-secondary mx-auto" />
                    <h3 className="font-semibold text-primary">
                      We couldn&apos;t find an existing OneBank account linked to this mobile number.
                    </h3>
                    <p className="text-xs text-text-secondary">
                      You can try another registered mobile number or open your first OneBank account online.
                    </p>
                    <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                      <Button variant="outline" onClick={() => { setMobile(''); setPhase('mobile'); }}>
                        Try another mobile number
                      </Button>
                      <Button onClick={() => navigate('/open-account')}>
                        Open a new account <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {discovery.accounts.map((acct) => (
                      <div
                        key={acct.accountId}
                        onClick={() => handleSelectAccount(acct)}
                        className={`rounded-xl border-2 p-5 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                          selectedAccount?.accountId === acct.accountId
                            ? 'border-accent bg-accent-light/20'
                            : 'border-border hover:border-accent/50 bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <Building2 className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-primary">{acct.accountType} Account</span>
                              <Badge variant={acct.isAlreadyRegistered ? 'success' : 'info'}>
                                {acct.isAlreadyRegistered ? 'Already Registered' : 'Not Registered'}
                              </Badge>
                            </div>
                            <p className="text-sm font-mono text-text-primary mt-1">{acct.maskedAccountNumber}</p>
                            <p className="text-xs text-text-secondary mt-0.5">{acct.branch}</p>
                          </div>
                        </div>

                        {acct.isAlreadyRegistered ? (
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); navigate('/login'); }}>
                              Login
                            </Button>
                          </div>
                        ) : (
                          <Button size="sm">Select Account</Button>
                        )}
                      </div>
                    ))}

                    {selectedAccount?.isAlreadyRegistered && (
                      <div className="rounded-xl bg-warning/10 border border-warning/30 p-4 text-sm flex flex-col sm:flex-row items-center justify-between gap-3">
                        <span className="text-primary font-medium">
                          This account is already registered for digital banking.
                        </span>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => navigate('/login')}>Login</Button>
                          <Button size="sm" variant="ghost" onClick={() => navigate('/login?forgot=1')}>Forgot MPIN?</Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: ACCOUNT OWNERSHIP VERIFICATION */}
            {phase === 'verify' && selectedAccount && (
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-primary">Verify account ownership</h1>
                    <p className="text-sm text-text-secondary">
                      Selected: <strong>{selectedAccount.accountType}</strong> ({selectedAccount.maskedAccountNumber})
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-background p-4 text-xs text-text-secondary leading-relaxed">
                  For your security, enter the <strong>last 4 digits of the debit card</strong> linked to this OneBank account. We never ask for your full card number, CVV, or ATM PIN.
                </div>

                <div>
                  <label className="block text-sm font-medium text-primary mb-2">Last 4 Digits of Debit Card</label>
                  <Input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="••••"
                    value={debitLast4}
                    onChange={(e) => setDebitLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  />
                </div>

                <div className="flex gap-3">
                  <Button variant="outline" onClick={() => setPhase('accounts')}>
                    <ArrowLeft className="h-4 w-4" /> Back
                  </Button>
                  <Button className="flex-1" disabled={debitLast4.length !== 4} isLoading={loading} onClick={handleVerifyAccount}>
                    Verify Ownership <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 4: SET NEW MPIN */}
            {phase === 'mpin' && (
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-accent-light text-accent flex items-center justify-center">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-primary">Create your secure MPIN</h1>
                    <p className="text-sm text-text-secondary">Your 6-digit MPIN will help you securely access EaseBanking.</p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-primary mb-1.5">New 6-Digit MPIN</label>
                    <div className="relative">
                      <Input
                        type={showMpin ? 'text' : 'password'}
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="••••••"
                        value={mpin}
                        onChange={(e) => setMpin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      />
                      <button
                        type="button"
                        onClick={() => setShowMpin((s) => !s)}
                        className="absolute right-3 top-3 text-text-secondary hover:text-primary"
                      >
                        {showMpin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-primary mb-1.5">Confirm MPIN</label>
                    <Input
                      type={showMpin ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="••••••"
                      value={confirmMpin}
                      onChange={(e) => setConfirmMpin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                  </div>
                </div>

                <ul className="rounded-xl bg-background p-4 text-xs text-text-secondary space-y-1">
                  <li>• Must be exactly 6 numeric digits (no letters or symbols).</li>
                  <li>• Avoid repeating digits (000000) or obvious sequences (123456).</li>
                  <li>• This is a new digital banking MPIN, not your ATM PIN.</li>
                </ul>

                <div className="flex gap-3">
                  <Button variant="outline" onClick={() => setPhase('verify')}>
                    <ArrowLeft className="h-4 w-4" /> Back
                  </Button>
                  <Button className="flex-1" disabled={mpin.length !== 6 || confirmMpin.length !== 6} onClick={handleContinueFromMpin}>
                    Continue <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 5: TERMS & ACTIVATION */}
            {phase === 'terms' && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold text-primary">OneBank Digital Banking Terms &amp; Conditions</h1>
                  <p className="text-sm text-text-secondary">Please review and accept the terms to activate EaseBanking.</p>
                </div>

                <div className="max-h-72 overflow-y-auto rounded-xl border border-border bg-background/40 p-5">
                  <DigitalBankingTermsText />
                </div>

                <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-border p-4 hover:bg-background/40">
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-accent"
                  />
                  <span className="text-sm text-primary font-medium">
                    I have read and agree to the OneBank Digital Banking Terms and Conditions.
                  </span>
                </label>

                <div className="flex gap-3">
                  <Button variant="outline" onClick={() => setPhase('mpin')}>
                    <ArrowLeft className="h-4 w-4" /> Back
                  </Button>
                  <Button className="flex-1" disabled={!acceptTerms} isLoading={loading} onClick={handleActivate}>
                    Activate Digital Banking
                  </Button>
                </div>
              </div>
            )}

            {/* SUCCESS */}
            {phase === 'success' && activationResult && (
              <div className="text-center space-y-6 py-4">
                <div className="w-16 h-16 rounded-full bg-success/15 text-success flex items-center justify-center mx-auto">
                  <CheckCircle2 className="h-9 w-9" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-primary">Digital banking registration successful!</h1>
                  <p className="mt-1 text-sm text-text-secondary">Your OneBank account is now linked to EaseBanking.</p>
                </div>

                <div className="rounded-xl border border-border bg-background/50 p-6 text-left max-w-md mx-auto space-y-2.5 text-sm">
                  <div className="flex justify-between"><span className="text-text-secondary">Customer Name</span><span className="font-semibold text-primary">{activationResult.customerName}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Account Number</span><span className="font-mono font-semibold text-primary">{activationResult.maskedAccountNumber}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Account Type</span><span className="font-semibold text-primary">{activationResult.accountType}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Branch</span><span className="font-semibold text-primary">{activationResult.branch}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Digital Access</span><Badge variant="success">Active</Badge></div>
                </div>

                <Button size="lg" onClick={() => navigate('/login')}>
                  Login using MPIN <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

