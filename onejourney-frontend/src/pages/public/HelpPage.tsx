import { Link } from 'react-router-dom';
import { AppShell } from '@/components/shared/AppShell';
import { Card } from '@/components/ui/Card';

export default function HelpPage() {
  return (
    <AppShell>
      <section className="mx-auto max-w-4xl px-4 py-16">
        <h1 className="text-4xl font-bold text-primary">How can we help?</h1>
        <p className="mt-3 text-text-secondary">Find answers about applications, documents, and account security.</p>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            ['Applications', 'Track an application from submission through decision.'],
            ['Documents', 'Upload clear documents and monitor verification status.'],
            ['Security', 'Your account is protected with Identity and JWT authentication.'],
          ].map(([title, description]) => (
            <Card key={title} className="p-6">
              <h2 className="font-semibold text-primary">{title}</h2>
              <p className="mt-2 text-sm text-text-secondary">{description}</p>
            </Card>
          ))}
        </div>
        <p className="mt-8 text-sm text-text-secondary">
          Ready to begin? <Link className="text-accent hover:underline" to="/customer/products">Explore products</Link>.
        </p>
      </section>
    </AppShell>
  );
}
