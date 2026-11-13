import { useEffect, useState } from 'react';
import api from '@/services/api';
import type { ApiResponse } from '@/types';
import { AppShell } from '@/components/shared/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

interface Ticket { id: string; ticketNumber: string; category: string; subject: string; description: string; status: string; priority: string; }
interface AiResult { summary: string; sentiment: string; urgency: string; reason: string; suggestedResponse: string; nextBestActions: string[]; }

export default function AgentPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ai, setAi] = useState<AiResult | null>(null);
  const [error, setError] = useState('');

  function loadTickets() {
    api.get<ApiResponse<Ticket[]>>('/support/tickets/agent')
      .then(({ data }) => setTickets(data.data ?? []))
      .catch(() => setError('Agent queue could not be loaded.'));
  }
  useEffect(loadTickets, []);

  async function generateAi(ticketId: string) {
    setError('');
    try {
      const { data } = await api.post<ApiResponse<AiResult>>(`/support/tickets/${ticketId}/ai-assistance`);
      if (!data.success || !data.data) { setError(data.errors.join(', ') || data.message); return; }
      setAi(data.data);
    } catch { setError('AI assistance could not be generated.'); }
  }

  async function updateStatus(ticket: Ticket, status: string) {
    try {
      await api.post(`/support/tickets/${ticket.id}/status`, { status });
      loadTickets();
    } catch { setError('Ticket status could not be updated.'); }
  }

  return (
    <AppShell>
      <section className="mx-auto max-w-6xl px-4 py-12">
        <h1 className="text-3xl font-bold text-primary">Support agent workspace</h1>
        <p className="mt-2 text-text-secondary">Review customer issues and generate safe, explainable assistance.</p>
        {error && <p className="mt-4 text-danger">{error}</p>}
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            {tickets.map((ticket) => <Card key={ticket.id} className="p-5"><div className="flex flex-wrap justify-between gap-2"><strong>{ticket.ticketNumber}</strong><span>{ticket.priority} · {ticket.status}</span></div><p className="mt-2 text-xs uppercase tracking-wide text-accent">{ticket.category}</p><h2 className="mt-1 font-semibold">{ticket.subject}</h2><p className="mt-2 text-sm text-text-secondary">{ticket.description}</p><div className="mt-4 flex flex-wrap gap-2"><Button size="sm" onClick={() => generateAi(ticket.id)}>AI assistance</Button><Button size="sm" variant="outline" onClick={() => updateStatus(ticket, 'InProgress')}>Start</Button><Button size="sm" variant="success" onClick={() => updateStatus(ticket, 'Resolved')}>Resolve</Button></div></Card>)}
            {tickets.length === 0 && <p className="text-text-secondary">No tickets in the queue.</p>}
          </div>
          <Card className="h-fit p-5"><h2 className="text-lg font-semibold text-primary">AI assistance</h2>{ai ? <div className="mt-4 space-y-3 text-sm"><p><strong>Summary:</strong> {ai.summary}</p><p><strong>Sentiment:</strong> {ai.sentiment} · <strong>Urgency:</strong> {ai.urgency}</p><p><strong>Reason:</strong> {ai.reason}</p><p><strong>Suggested response:</strong> {ai.suggestedResponse}</p><div><strong>Next-best actions:</strong><ul className="mt-1 list-disc pl-5">{ai.nextBestActions.map((action) => <li key={action}>{action}</li>)}</ul></div></div> : <p className="mt-3 text-sm text-text-secondary">Select AI assistance on a ticket to generate a summary, sentiment, response, and next actions.</p>}</Card>
        </div>
      </section>
    </AppShell>
  );
}
