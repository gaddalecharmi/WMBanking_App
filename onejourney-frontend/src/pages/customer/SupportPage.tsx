import { FormEvent, useEffect, useState } from 'react';
import api from '@/services/api';
import type { ApiResponse } from '@/types';
import { AppShell } from '@/components/shared/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

interface Ticket { id: string; ticketNumber: string; category: string; subject: string; description: string; status: string; }
interface CallbackRequest { id: string; phoneNumber: string; topic: string; preferredAt: string; status: string; }

const TICKET_CATEGORIES = [
  'Application status',
  'Document upload or verification',
  'Payment or repayment',
  'Card delivery or activation',
  'Account access or login',
  'Personal details update',
  'Fraud or suspicious activity',
  'Interest rate or fees',
  'Other',
];

export default function SupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [category, setCategory] = useState('');
  const [otherCategory, setOtherCategory] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [callbackRequests, setCallbackRequests] = useState<CallbackRequest[]>([]);
  const [callbackPhone, setCallbackPhone] = useState('');
  const [callbackTopic, setCallbackTopic] = useState('');
  const [preferredAt, setPreferredAt] = useState('');
  const [callbackConsent, setCallbackConsent] = useState(false);

  function loadTickets() {
    api.get<ApiResponse<Ticket[]>>('/support/tickets')
      .then(({ data }) => setTickets(data.data ?? []))
      .catch(() => setError('Support tickets could not be loaded.'));
  }
  useEffect(loadTickets, []);
  useEffect(() => {
    api.get<ApiResponse<CallbackRequest[]>>('/callbacks')
      .then(({ data }) => setCallbackRequests(data.data ?? []))
      .catch(() => setError('Callback requests could not be loaded.'));
  }, []);

  async function requestCallback(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      const { data } = await api.post<ApiResponse<CallbackRequest>>('/callbacks', {
        phoneNumber: callbackPhone,
        topic: callbackTopic,
        preferredAt: new Date(preferredAt).toISOString(),
        consentToCall: callbackConsent,
      });
      if (!data.success) { setError(data.errors.join(', ') || data.message); return; }
      setMessage('Callback request submitted.');
      setCallbackPhone('');
      setCallbackTopic('');
      setPreferredAt('');
      setCallbackConsent(false);
      const refreshed = await api.get<ApiResponse<CallbackRequest[]>>('/callbacks');
      setCallbackRequests(refreshed.data.data ?? []);
    } catch { setError('Callback request could not be submitted.'); }
  }

  async function createTicket(event: FormEvent) {
    event.preventDefault();
    setError('');
    setMessage('');
    const selectedCategory = category === 'Other' ? otherCategory.trim() : category;
    if (!selectedCategory) {
      setError('Choose a support topic or enter your own topic.');
      return;
    }
    try {
      const { data } = await api.post<ApiResponse<Ticket>>('/support/tickets', { category: selectedCategory, subject: subject.trim() || selectedCategory, description, priority: 'Medium' });
      if (!data.success) { setError(data.errors.join(', ') || data.message); return; }
      setSubject('');
      setDescription('');
      setCategory('');
      setOtherCategory('');
      setMessage('Ticket created.');
      loadTickets();
    } catch { setError('Ticket could not be created.'); }
  }

  return (
    <AppShell>
      <section className="mx-auto max-w-5xl px-4 py-12">
        <h1 className="text-3xl font-bold text-primary">Support</h1>
        <Card className="mt-8 p-6">
          <form onSubmit={createTicket} className="space-y-4">
            <label className="block text-sm text-text-secondary">What do you need help with?
              <select value={category} onChange={(event) => setCategory(event.target.value)} required className="mt-1 flex h-11 w-full rounded-lg border border-border bg-white px-4 text-sm text-text-primary">
                <option value="">Select a topic</option>
                {TICKET_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            {category === 'Other' && <Input placeholder="Enter your support topic" value={otherCategory} onChange={(event) => setOtherCategory(event.target.value)} required />}
            <Input placeholder="Short subject (optional)" value={subject} onChange={(event) => setSubject(event.target.value)} />
            <textarea className="min-h-28 w-full rounded-lg border border-border p-3 text-sm" placeholder="Describe your issue" value={description} onChange={(event) => setDescription(event.target.value)} required />
            <Button type="submit">Create ticket</Button>
          </form>
        </Card>
        <Card className="mt-8 p-6">
          <h2 className="text-xl font-semibold text-primary">Get a call from our bank</h2>
          <p className="mt-1 text-sm text-text-secondary">Request a representative to explain your issue. We currently support Indian mobile numbers.</p>
          <form onSubmit={requestCallback} className="mt-4 space-y-4">
            <Input placeholder="10-digit Indian mobile number" value={callbackPhone} onChange={(event) => setCallbackPhone(event.target.value)} required pattern="[6-9][0-9]{9}" />
            <Input placeholder="What should we explain?" value={callbackTopic} onChange={(event) => setCallbackTopic(event.target.value)} required maxLength={200} />
            <Input type="datetime-local" value={preferredAt} onChange={(event) => setPreferredAt(event.target.value)} required />
            <label className="flex items-start gap-2 text-sm text-text-secondary"><input type="checkbox" checked={callbackConsent} onChange={(event) => setCallbackConsent(event.target.checked)} required />I consent to WM Banking calling me about this request.</label>
            <Button type="submit">Request a callback</Button>
          </form>
          {callbackRequests.length > 0 && <div className="mt-5 space-y-2 text-sm">{callbackRequests.map((callback) => <p key={callback.id} className="flex justify-between border-b border-border py-2"><span>{callback.topic} · {new Date(callback.preferredAt).toLocaleString()}</span><strong>{callback.status}</strong></p>)}</div>}
        </Card>
        {message && <p className="mt-4 text-green-700">{message}</p>}
        {error && <p className="mt-4 text-danger">{error}</p>}
        <div className="mt-8 space-y-4">
          {tickets.map((ticket) => <Card key={ticket.id} className="p-5"><div className="flex justify-between"><strong>{ticket.ticketNumber}</strong><span>{ticket.status}</span></div><p className="mt-2 text-xs uppercase tracking-wide text-accent">{ticket.category}</p><h2 className="mt-1 font-semibold">{ticket.subject}</h2><p className="mt-1 text-sm text-text-secondary">{ticket.description}</p></Card>)}
        </div>
      </section>
    </AppShell>
  );
}
