import { useNavigate } from 'react-router-dom';
import { AppShell } from '@/components/shared/AppShell';
import { Button } from '@/components/ui/Button';
import {
  Shield,
  Smartphone,
  CreditCard,
  Video,
  CheckCircle2,
  ArrowRight,
  Lock,
  UserCheck,
  Sparkles,
  HelpCircle,
} from 'lucide-react';

export default function WelcomePage() {
  const navigate = useNavigate();

  return (
    <AppShell>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white to-background pt-12 pb-16 sm:pt-16 sm:pb-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 rounded-full bg-accent-light px-4 py-1.5 text-xs font-semibold text-accent mb-6">
              <Sparkles className="h-3.5 w-3.5" />
              Your banking journey begins here
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-primary tracking-tight leading-tight">
              Banking made simple. <span className="text-accent">Banking made secure.</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-text-secondary leading-relaxed">
              Access your OneBank account or open your first account through a simple, guided digital banking experience.
            </p>
          </div>

          {/* Two Prominent Choice Cards */}
          <div className="mt-12 grid md:grid-cols-2 gap-6 sm:gap-8 max-w-5xl mx-auto">
            {/* Card 1: Existing Customers */}
            <div className="group rounded-2xl border border-border bg-white p-8 shadow-sm hover:shadow-xl hover:border-accent/40 transition-all flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-6 group-hover:bg-primary group-hover:text-white transition-colors">
                  <UserCheck className="h-6 w-6" />
                </div>
                <span className="text-xs font-semibold uppercase tracking-wider text-accent">Existing OneBank Customers</span>
                <h2 className="mt-2 text-2xl font-bold text-primary">
                  Already banking with OneBank?
                </h2>
                <p className="mt-3 text-sm text-text-secondary leading-relaxed">
                  Access your existing account and register for digital banking in minutes using your registered mobile number and 6-digit MPIN.
                </p>
                <ul className="mt-5 space-y-2 text-xs text-text-secondary">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0" /> Instant account discovery via mobile OTP
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0" /> Safe debit card last-4 ownership check
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0" /> Set up your secure 6-digit EaseBanking MPIN
                  </li>
                </ul>
              </div>
              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <Button className="flex-1" variant="primary" onClick={() => navigate('/existing-customer')}>
                  Register for Digital Banking
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button variant="outline" onClick={() => navigate('/login')}>
                  MPIN Login
                </Button>
              </div>
            </div>

            {/* Card 2: New Customers */}
            <div className="group rounded-2xl border-2 border-accent/30 bg-white p-8 shadow-sm hover:shadow-xl hover:border-accent transition-all flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-4 right-4 rounded-full bg-accent-light px-3 py-1 text-[11px] font-semibold text-accent">
                Video KYC Enabled
              </div>
              <div>
                <div className="w-12 h-12 rounded-xl bg-accent-light text-accent flex items-center justify-center mb-6 group-hover:bg-accent group-hover:text-white transition-colors">
                  <Video className="h-6 w-6" />
                </div>
                <span className="text-xs font-semibold uppercase tracking-wider text-accent">New to OneBank</span>
                <h2 className="mt-2 text-2xl font-bold text-primary">
                  New to OneBank?
                </h2>
                <p className="mt-3 text-sm text-text-secondary leading-relaxed">
                  Open your first account online with guided KYC, secure document upload, and a convenient Video KYC appointment.
                </p>
                <ul className="mt-5 space-y-2 text-xs text-text-secondary">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0" /> 100% paperless guided onboarding
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0" /> Book your preferred Video KYC slot (IST)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0" /> Real-time application status tracking
                  </li>
                </ul>
              </div>
              <div className="mt-8">
                <Button className="w-full" onClick={() => navigate('/open-account')}>
                  Open an Account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How Digital Onboarding Works */}
      <section className="py-16 bg-white border-y border-border">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-primary">How Digital Onboarding Works</h2>
            <p className="mt-2 text-sm text-text-secondary">Four transparent steps from verification to active banking.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: Smartphone, step: '01', title: 'Verify Mobile', desc: 'Verify your 10-digit Indian mobile number with a 6-digit OTP.' },
              { icon: CreditCard, step: '02', title: 'Discover or Apply', desc: 'Link your existing OneBank account or fill out a new account application.' },
              { icon: Video, step: '03', title: 'KYC & Video Check', desc: 'Upload KYC documents and complete a quick Video KYC appointment.' },
              { icon: Lock, step: '04', title: 'Set MPIN & Bank', desc: 'Set your 6-digit MPIN and access your EaseBanking dashboard.' },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-border bg-background/50 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-lg bg-accent-light text-accent flex items-center justify-center">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <span className="text-2xl font-extrabold text-border">{item.step}</span>
                </div>
                <h3 className="font-semibold text-primary text-base">{item.title}</h3>
                <p className="mt-1.5 text-xs text-text-secondary leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security Section */}
      <section id="security" className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-gradient-to-r from-primary to-primary-light p-8 sm:p-12 text-white flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium mb-4">
                <Shield className="h-4 w-4 text-accent" /> Security First
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold">Your security is never compromised</h2>
              <p className="mt-3 text-sm text-white/80 leading-relaxed">
                OneBank will never ask for your ATM PIN, CVV, or MPIN over phone or email. All OTPs and MPINs are salted &amp; hashed, accounts are masked, and failed attempts trigger automatic lockouts.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <Button variant="secondary" onClick={() => navigate('/help')}>
                <HelpCircle className="h-4 w-4" /> Security &amp; FAQs
              </Button>
              <Button variant="outline" className="border-white/30 text-white hover:bg-white/10 hover:text-white" onClick={() => navigate('/login')}>
                Staff / Agent Login
              </Button>
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}

