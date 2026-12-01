import { AppShell } from '@/components/shared/AppShell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { ShieldAlert, HelpCircle, Lock } from 'lucide-react';

const faqs = [
  { q: 'How do I register for digital banking as an existing OneBank customer?', a: 'Click "Register for Digital Banking" on the Welcome page, verify your mobile number via OTP, select your OneBank account, confirm the last 4 digits of your debit card, set a 6-digit MPIN, and accept the terms.' },
  { q: 'What if my mobile number is not linked to any account?', a: 'If no existing accounts are linked to your mobile number, you can try another mobile number or click "Open a new account" to start a fresh Video KYC onboarding journey.' },
  { q: 'How do I reset my MPIN if I forget it?', a: 'Go to Login -> Forgot MPIN, verify your registered mobile number via OTP, confirm your linked debit card last 4 digits, and set a new 6-digit MPIN.' },
  { q: 'What documents are required for opening a new account?', a: 'You will need your PAN Card, an Identity Proof (e.g., Passport, Driving License, or Voter ID), and an Address Proof (e.g., Utility Bill or Bank Statement) in PDF, JPG, or PNG format (max 5 MB).' },
  { q: 'How does Video KYC work in this demo?', a: 'You pick an available 30-minute slot in Asia/Kolkata timezone. A OneBank KYC Agent can then conduct a clearly labeled Simulated Video KYC session from the Staff Portal and approve your account.' },
];

export default function HelpPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-12 space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-primary flex items-center gap-2.5">
            <HelpCircle className="h-7 w-7 text-accent" /> Help &amp; Security Center
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            Answers to common questions about EaseBanking registration, MPIN security, and Video KYC onboarding.
          </p>
        </div>

        <Card className="border-warning/40 bg-warning/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-5 w-5 text-warning" /> Essential Security Tips
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid sm:grid-cols-2 gap-2.5 text-xs text-text-primary">
              <li className="flex items-center gap-2"><Lock className="h-3.5 w-3.5 text-accent shrink-0" /> Never share your MPIN, ATM PIN, CVV, or OTP with anyone.</li>
              <li className="flex items-center gap-2"><Lock className="h-3.5 w-3.5 text-accent shrink-0" /> OneBank employees will never ask for your credentials.</li>
              <li className="flex items-center gap-2"><Lock className="h-3.5 w-3.5 text-accent shrink-0" /> Avoid predictable MPINs like 123456, 000000, or birthdates.</li>
              <li className="flex items-center gap-2"><Lock className="h-3.5 w-3.5 text-accent shrink-0" /> Always log out when using shared or public devices.</li>
            </ul>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <h2 className="text-xl font-bold text-primary">Frequently Asked Questions</h2>
          {faqs.map((item) => (
            <Card key={item.q}>
              <CardContent className="p-5">
                <h3 className="font-semibold text-primary text-sm">{item.q}</h3>
                <p className="mt-2 text-xs sm:text-sm text-text-secondary leading-relaxed">{item.a}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

