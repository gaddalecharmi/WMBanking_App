import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import {
  Shield,
  FileCheck,
  Brain,
  ArrowRight,
  CheckCircle2,
  Lock,
  Eye,
  Zap,
  ChevronRight,
  Landmark,
  Users,
  BarChart3,
  Clock,
  Star,
  Globe,
} from 'lucide-react';

const currentYear = new Date().getFullYear();

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-white">
      {/* ===== NAVIGATION ===== */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-lg border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 bg-gradient-to-br from-accent to-primary rounded-lg flex items-center justify-center">
                <Landmark className="h-5 w-5 text-white" />
              </div>
              <span className="text-xl font-bold text-primary">
                One<span className="text-accent">Journey</span>
              </span>
            </div>
            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-sm text-text-secondary hover:text-primary transition-colors">Features</a>
              <a href="#how-it-works" className="text-sm text-text-secondary hover:text-primary transition-colors">How It Works</a>
              <a href="#security" className="text-sm text-text-secondary hover:text-primary transition-colors">Security</a>
              <Link to="/help" className="text-sm text-text-secondary hover:text-primary transition-colors">Help</Link>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
                Sign In
              </Button>
              <Button size="sm" onClick={() => navigate('/register')}>
                Get Started
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* ===== HERO SECTION ===== */}
      <section className="relative pt-32 pb-20 lg:pt-40 lg:pb-32 overflow-hidden">
        {/* Background decorations */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.03] via-transparent to-accent/[0.05]" />
        <div className="absolute top-20 right-0 w-[500px] h-[500px] bg-accent/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/5 rounded-full blur-3xl" />
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 bg-accent-light text-accent text-sm font-medium px-4 py-1.5 rounded-full mb-6">
                <Star className="h-4 w-4" />
                Trusted by 10,000+ customers
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-primary leading-tight">
                Your Banking Journey,{' '}
                <span className="text-accent">Made Simple.</span>
              </h1>
              <p className="mt-6 text-lg text-text-secondary leading-relaxed">
                Apply for banking products, track your application in real-time, and never wonder about your application status again. OneJourney makes banking transparent.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row gap-4">
                <Button size="lg" onClick={() => navigate('/register')} className="group">
                  Get Started
                  <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Button>
                <Button variant="outline" size="lg" onClick={() => navigate('/customer/products')}>
                  Explore Products
                </Button>
              </div>
              <div className="mt-10 flex items-center gap-8">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-success" />
                  <span className="text-sm text-text-secondary">Real-time tracking</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-success" />
                  <span className="text-sm text-text-secondary">Secure & encrypted</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-success" />
                  <span className="text-sm text-text-secondary">AI-powered support</span>
                </div>
              </div>
            </div>

            {/* Hero Visual - Dashboard Preview */}
            <div className="hidden lg:block relative">
              <div className="relative bg-white rounded-2xl shadow-2xl border border-border p-6">
                {/* Mini dashboard preview */}
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-full bg-accent-light flex items-center justify-center">
                    <Users className="h-5 w-5 text-accent" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-text-primary">Welcome, Sarah</p>
                    <p className="text-xs text-text-secondary">Your application journey</p>
                  </div>
                </div>
                {/* Timeline preview */}
                <div className="space-y-4">
                  {[
                    { label: 'Application Submitted', status: 'complete', icon: FileCheck },
                    { label: 'Documents Verified', status: 'complete', icon: Shield },
                    { label: 'Under Review', status: 'active', icon: Eye },
                    { label: 'Decision', status: 'pending', icon: CheckCircle2 },
                  ].map((step, i) => (
                    <div key={i} className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        step.status === 'complete' ? 'bg-success/10' :
                        step.status === 'active' ? 'bg-accent/10' : 'bg-background'
                      }`}>
                        <step.icon className={`h-5 w-5 ${
                          step.status === 'complete' ? 'text-success' :
                          step.status === 'active' ? 'text-accent' : 'text-text-secondary/40'
                        }`} />
                      </div>
                      <div className="flex-1">
                        <p className={`text-sm font-medium ${
                          step.status === 'pending' ? 'text-text-secondary/50' : 'text-text-primary'
                        }`}>{step.label}</p>
                      </div>
                      {step.status === 'complete' && (
                        <span className="text-xs bg-success/10 text-success px-2 py-0.5 rounded-full">Done</span>
                      )}
                      {step.status === 'active' && (
                        <span className="text-xs bg-accent/10 text-accent px-2 py-0.5 rounded-full flex items-center gap-1">
                          <span className="w-1.5 h-1.5 bg-accent rounded-full animate-pulse" />
                          In Progress
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                {/* Stats row */}
                <div className="mt-6 pt-4 border-t border-border grid grid-cols-3 gap-4">
                  {[
                    { label: 'Applications', value: '3' },
                    { label: 'Approved', value: '2' },
                    { label: 'Documents', value: '8' },
                  ].map((stat, i) => (
                    <div key={i} className="text-center">
                      <p className="text-2xl font-bold text-primary">{stat.value}</p>
                      <p className="text-xs text-text-secondary">{stat.label}</p>
                    </div>
                  ))}
                </div>
              </div>
              {/* Floating accent card */}
              <div className="absolute -bottom-4 -left-4 bg-accent text-white rounded-xl p-4 shadow-lg">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-6 w-6" />
                  <div>
                    <p className="text-sm font-semibold">Application Approved!</p>
                    <p className="text-xs text-white/80">Savings Account • Just now</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== TRUSTED BY ===== */}
      <section className="py-12 bg-background/50 border-y border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-center text-sm text-text-secondary mb-8">Trusted by leading organizations worldwide</p>
          <div className="flex items-center justify-center gap-12 flex-wrap opacity-40">
            {['TechCorp', 'FinanceHub', 'SecureBank', 'GlobalFin', 'DataTrust'].map((name) => (
              <div key={name} className="flex items-center gap-2">
                <Globe className="h-6 w-6 text-primary" />
                <span className="text-lg font-semibold text-primary">{name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== HOW IT WORKS ===== */}
      <section id="how-it-works" className="py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-sm font-medium text-accent">Simple Process</span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold text-primary">
              How It Works
            </h2>
            <p className="mt-4 text-text-secondary">
              Get started in minutes. Our streamlined process makes banking applications effortless.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                icon: FileCheck,
                title: 'Apply Online',
                description: 'Choose a banking product and complete our simple, guided application form. Save your progress anytime.',
              },
              {
                step: '02',
                icon: Shield,
                title: 'Upload Documents',
                description: 'Securely upload your KYC documents. Track verification status for each document in real-time.',
              },
              {
                step: '03',
                icon: CheckCircle2,
                title: 'Get Approved',
                description: 'Track your application journey step by step. Receive instant notifications on status changes.',
              },
            ].map((item) => (
              <div key={item.step} className="relative group">
                <div className="bg-white rounded-2xl border border-border p-8 h-full transition-all duration-300 hover:shadow-lg hover:border-accent/30">
                  <div className="flex items-start justify-between mb-6">
                    <div className="w-14 h-14 bg-accent-light rounded-xl flex items-center justify-center group-hover:bg-accent group-hover:text-white transition-colors">
                      <item.icon className="h-7 w-7 text-accent group-hover:text-white transition-colors" />
                    </div>
                    <span className="text-5xl font-bold text-border/60">{item.step}</span>
                  </div>
                  <h3 className="text-xl font-semibold text-primary mb-3">{item.title}</h3>
                  <p className="text-text-secondary leading-relaxed">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FEATURES ===== */}
      <section id="features" className="py-20 lg:py-28 bg-background/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-sm font-medium text-accent">Powerful Features</span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold text-primary">
              Everything You Need
            </h2>
            <p className="mt-4 text-text-secondary">
              OneJourney combines cutting-edge technology with elegant design to deliver a seamless banking experience.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              {
                icon: Eye,
                title: 'Smart Application Tracking',
                description: 'Visual timeline showing every step of your application journey. Know exactly where you stand.',
                color: 'bg-accent/10 text-accent',
              },
              {
                icon: Shield,
                title: 'Secure Document Management',
                description: 'Upload and manage KYC documents with bank-grade encryption. Track verification in real-time.',
                color: 'bg-success/10 text-success',
              },
              {
                icon: Brain,
                title: 'AI-Powered Support',
                description: 'Context-aware AI assistance helps our agents resolve your queries faster and more accurately.',
                color: 'bg-primary/10 text-primary',
              },
              {
                icon: Zap,
                title: 'Action Center',
                description: 'Never miss a required action. See all pending tasks, missing documents, and notifications in one place.',
                color: 'bg-warning/10 text-warning',
              },
              {
                icon: Clock,
                title: 'Status History',
                description: 'Complete audit trail of every status change with timestamps and explanations. Full transparency.',
                color: 'bg-danger/10 text-danger',
              },
              {
                icon: BarChart3,
                title: 'Real-Time Notifications',
                description: 'Instant notifications for application updates, document verifications, and support responses.',
                color: 'bg-accent/10 text-accent',
              },
            ].map((feature) => (
              <div key={feature.title} className="bg-white rounded-2xl border border-border p-8 hover:shadow-lg transition-all duration-300 group hover:border-accent/30">
                <div className={`w-12 h-12 rounded-xl ${feature.color} flex items-center justify-center mb-5`}>
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-semibold text-primary mb-2">{feature.title}</h3>
                <p className="text-text-secondary text-sm leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== SECURITY ===== */}
      <section id="security" className="py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-br from-primary to-primary-light rounded-3xl p-8 sm:p-12 lg:p-16 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-accent/10 rounded-full translate-y-1/2 -translate-x-1/2" />
            <div className="relative grid lg:grid-cols-2 gap-12 items-center">
              <div>
                <div className="inline-flex items-center gap-2 bg-white/10 text-white/90 text-sm font-medium px-4 py-1.5 rounded-full mb-6">
                  <Lock className="h-4 w-4" />
                  Bank-Grade Security
                </div>
                <h2 className="text-3xl sm:text-4xl font-bold mb-4">
                  Your Data is Protected
                </h2>
                <p className="text-white/70 text-lg leading-relaxed mb-8">
                  We use industry-standard encryption, secure authentication, and strict access controls to protect your personal and financial information.
                </p>
                <Button variant="outline" size="lg" className="border-white/30 text-white hover:bg-white/10 hover:text-white" onClick={() => navigate('/help')}>
                  Learn About Our Security
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { icon: Lock, label: 'End-to-End Encryption' },
                  { icon: Shield, label: 'Role-Based Access' },
                  { icon: Eye, label: 'Audit Logging' },
                  { icon: FileCheck, label: 'Secure Document Storage' },
                ].map((item) => (
                  <div key={item.label} className="bg-white/10 backdrop-blur-sm rounded-xl p-5 border border-white/10">
                    <item.icon className="h-8 w-8 text-accent mb-3" />
                    <p className="text-sm font-medium text-white">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== CTA ===== */}
      <section className="py-20 lg:py-28 bg-accent-light">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-primary mb-4">
            Ready to Start Your Journey?
          </h2>
          <p className="text-lg text-text-secondary mb-8 max-w-2xl mx-auto">
            Join thousands of customers who trust OneJourney Banking for a transparent, secure, and effortless banking experience.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" onClick={() => navigate('/register')} className="group">
              Create Your Account
              <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </Button>
            <Button variant="outline" size="lg" onClick={() => navigate('/customer/products')}>
              Browse Products
            </Button>
          </div>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="bg-primary text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid md:grid-cols-4 gap-12">
            <div className="md:col-span-1">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-9 h-9 bg-accent rounded-lg flex items-center justify-center">
                  <Landmark className="h-5 w-5 text-white" />
                </div>
                <span className="text-xl font-bold">
                  One<span className="text-accent">Journey</span>
                </span>
              </div>
              <p className="text-white/60 text-sm leading-relaxed">
                Your Banking Journey. Clear at Every Step. A transparent, unified banking application platform.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4 text-white/90">Products</h4>
              <ul className="space-y-2">
                {['Savings Account', 'Personal Loan', 'Credit Card'].map((item) => (
                  <li key={item}>
                    <Link to="/customer/products" className="text-sm text-white/60 hover:text-accent transition-colors">{item}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4 text-white/90">Company</h4>
              <ul className="space-y-2">
                {['About Us', 'Security', 'Privacy Policy', 'Terms of Service'].map((item) => (
                  <li key={item}>
                    <Link to="/help" className="text-sm text-white/60 hover:text-accent transition-colors">{item}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4 text-white/90">Support</h4>
              <ul className="space-y-2">
                {['Help Center', 'FAQ', 'Contact Us', 'Status'].map((item) => (
                  <li key={item}>
                    <Link to="/help" className="text-sm text-white/60 hover:text-accent transition-colors">{item}</Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-white/40">
              &copy; {currentYear} OneJourney Banking. All rights reserved.
            </p>
            <p className="text-xs text-white/30">
              This is a demonstration platform for assessment purposes. All data is fictional.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

