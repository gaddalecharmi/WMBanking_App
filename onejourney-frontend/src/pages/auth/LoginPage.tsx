import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { AppShell } from '@/components/shared/AppShell';
import { OtpInput } from '@/components/shared/OtpInput';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardContent } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastNotification';
import { Landmark, Lock, Eye, EyeOff, AlertCircle, UserCheck, Shield } from 'lucide-react';
import type { ApiResponse } from '@/types';

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { loginWithMpin, loginStaff } = useAuth();
  const { addToast } = useToast();

  const [tab, setTab] = useState<'customer' | 'staff'>('customer');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Customer MPIN Login
  const [mobile, setMobile] = useState('');
  const [mpin, setMpin] = useState('');
  const [showMpin, setShowMpin] = useState(false);

  // Staff Login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Forgot MPIN Modal
  const [forgotOpen, setForgotOpen] = useState(searchParams.get('forgot') === '1');
  const [resetStep, setResetStep] = useState<'mobile' | 'otp' | 'newmpin'>('mobile');
  const [resetMobile, setResetMobile] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetDebitLast4, setResetDebitLast4] = useState('');
  const [resetNewMpin, setResetNewMpin] = useState('');
  const [resetConfirmMpin, setResetConfirmMpin] = useState('');
  const [resetDemoOtp, setResetDemoOtp] = useState<string | null>(null);

  const handleCustomerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await loginWithMpin(mobile, mpin);
      if (res.success) {
        addToast('success', 'Welcome back!', 'Signed in to EaseBanking.');
        navigate('/dashboard');
      } else {
        setError(res.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await loginStaff(email, password);
      if (res.success && res.data) {
        addToast('success', 'Staff Signed In', `Welcome, ${res.data.user.fullName}`);
        if (res.data.user.role === 'SupportAgent') {
          navigate('/staff/support');
        } else {
          navigate('/staff/applications');
        }
      } else {
        setError(res.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid staff credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetStart = async () => {
    try {
      const { data } = await api.post<ApiResponse<{ demoOtpHint?: string }>>('/auth/mpin/reset/start', {
        mobileNumber: resetMobile,
      });
      if (data.success) {
        setResetDemoOtp(data.data?.demoOtpHint ?? null);
        setResetStep('otp');
        addToast('info', 'OTP Sent', 'Verify your mobile number to continue.');
      }
    } catch (err: any) {
      addToast('error', 'Error', err.response?.data?.message || 'Failed to send OTP.');
    }
  };

  const handleResetVerifyOtp = async () => {
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/auth/mobile/verify-otp', {
        mobileNumber: resetMobile,
        otp: resetOtp,
        purpose: 'Reset',
      });
      if (data.success) setResetStep('newmpin');
    } catch (err: any) {
      addToast('error', 'OTP Failed', err.response?.data?.message || 'Invalid OTP.');
    }
  };

  const handleResetComplete = async () => {
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/auth/mpin/reset/complete', {
        mobileNumber: resetMobile,
        debitCardLast4: resetDebitLast4,
        newMpin: resetNewMpin,
        confirmMpin: resetConfirmMpin,
      });
      if (data.success) {
        addToast('success', 'MPIN Reset', 'You can now login with your new MPIN.');
        setForgotOpen(false);
        setResetStep('mobile');
      }
    } catch (err: any) {
      addToast('error', 'Reset Failed', err.response?.data?.message || 'Could not reset MPIN.');
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 py-12">
        <Card>
          <CardContent className="p-6 sm:p-8 space-y-6">
            <div className="text-center">
              <div className="w-12 h-12 rounded-xl bg-primary text-white flex items-center justify-center mx-auto mb-3">
                <Landmark className="h-6 w-6 text-accent" />
              </div>
              <h1 className="text-2xl font-bold text-primary">Sign in to EaseBanking</h1>
              <p className="text-xs text-text-secondary mt-1">OneBank Secure Access</p>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 rounded-xl bg-background p-1">
              <button
                type="button"
                onClick={() => { setTab('customer'); setError(''); }}
                className={`py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                  tab === 'customer' ? 'bg-white text-primary shadow-sm' : 'text-text-secondary'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" /> Customer MPIN
              </button>
              <button
                type="button"
                onClick={() => { setTab('staff'); setError(''); }}
                className={`py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                  tab === 'staff' ? 'bg-white text-primary shadow-sm' : 'text-text-secondary'
                }`}
              >
                <Shield className="h-3.5 w-3.5" /> Staff / KYC Agent
              </button>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg bg-danger/10 border border-danger/30 p-3 text-xs text-danger">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {tab === 'customer' ? (
              <form onSubmit={handleCustomerLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-primary mb-1.5">Registered Mobile Number</label>
                  <div className="flex gap-2">
                    <div className="h-11 px-3 rounded-lg border border-border bg-background flex items-center text-xs font-semibold text-primary">
                      +91
                    </div>
                    <Input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="10-digit mobile"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-primary">6-Digit MPIN</label>
                    <button
                      type="button"
                      onClick={() => setForgotOpen(true)}
                      className="text-xs text-accent font-medium hover:underline"
                    >
                      Forgot MPIN?
                    </button>
                  </div>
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

                <Button type="submit" className="w-full" isLoading={loading} disabled={mobile.length !== 10 || mpin.length !== 6}>
                  <Lock className="h-4 w-4" /> Login with MPIN
                </Button>

                <div className="text-center text-xs text-text-secondary pt-2">
                  Not registered yet?{' '}
                  <button type="button" onClick={() => navigate('/existing-customer')} className="text-accent font-semibold hover:underline">
                    Register existing account
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleStaffLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-primary mb-1.5">Staff Email</label>
                  <Input
                    type="email"
                    placeholder="agent@onebank.demo"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-primary mb-1.5">Password</label>
                  <Input
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full" isLoading={loading}>
                  Sign in to Staff Portal
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Forgot MPIN Modal */}
      <Modal isOpen={forgotOpen} onClose={() => setForgotOpen(false)} title="Reset Your MPIN" size="sm">
        <div className="space-y-4">
          {resetStep === 'mobile' && (
            <>
              <p className="text-xs text-text-secondary">Enter your registered 10-digit mobile number to receive an OTP.</p>
              <Input
                type="tel"
                maxLength={10}
                placeholder="10-digit mobile number"
                value={resetMobile}
                onChange={(e) => setResetMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
              />
              <Button className="w-full" disabled={resetMobile.length !== 10} onClick={handleResetStart}>
                Send Verification OTP
              </Button>
            </>
          )}
          {resetStep === 'otp' && (
            <>
              {resetDemoOtp && (
                <div className="text-xs bg-accent-light p-2 rounded text-center">
                  Verification OTP: <strong>{resetDemoOtp}</strong>
                </div>
              )}
              <OtpInput value={resetOtp} onChange={setResetOtp} />
              <Button className="w-full" disabled={resetOtp.length !== 6} onClick={handleResetVerifyOtp}>
                Verify OTP
              </Button>
            </>
          )}
          {resetStep === 'newmpin' && (
            <>
              <Input
                type="password"
                maxLength={4}
                placeholder="Last 4 digits of debit card"
                value={resetDebitLast4}
                onChange={(e) => setResetDebitLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
              <Input
                type="password"
                maxLength={6}
                placeholder="New 6-digit MPIN"
                value={resetNewMpin}
                onChange={(e) => setResetNewMpin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <Input
                type="password"
                maxLength={6}
                placeholder="Confirm new MPIN"
                value={resetConfirmMpin}
                onChange={(e) => setResetConfirmMpin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <Button className="w-full" onClick={handleResetComplete}>
                Reset MPIN
              </Button>
            </>
          )}
        </div>
      </Modal>
    </AppShell>
  );
}

