import { useEffect, useState } from 'react';
import api from '@/services/api';
import { CustomerLayout } from '@/components/layout/CustomerLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GenericStatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse } from '@/types';
import { LifeBuoy, PlusCircle, Send, MessageSquare } from 'lucide-react';

const formatCustomerMessage = (raw: string): string => {
  const trimmed = (raw ?? '').trim();
  if (!trimmed.startsWith('{') && !trimmed.includes('"suggestedResponse"')) {
    return raw;
  }

  try {
    const parsed = JSON.parse(trimmed);
    if (typeof parsed?.suggestedResponse === 'string' && parsed.suggestedResponse.trim()) {
      return parsed.suggestedResponse.trim();
    }
  } catch {
    // Handle truncated JSON saved before backend update
  }

  const match = trimmed.match(/"suggestedResponse"\s*:\s*"((?:[^"\\]|\\.)*)/i);
  if (match?.[1]) {
    return match[1]
      .replace(/\\$/, '')
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\"/g, '"')
      .replace(/\\\//g, '/')
      .replace(/\\\\/g, '\\')
      .trim();
  }

  return raw;
};

export default function SupportPage() {
  const { addToast } = useToast();
  const [tickets, setTickets] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [apps, setApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creatingTicket, setCreatingTicket] = useState(false);

  // Create ticket form
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Application Status');
  const [priority, setPriority] = useState('Medium');
  const [relatedApplicationId, setRelatedApplicationId] = useState('');
  const [description, setDescription] = useState('');
  const [reply, setReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const [tRes, aRes] = await Promise.all([
        api.get<ApiResponse<any[]>>('/support/tickets/my'),
        api.get<ApiResponse<any[]>>('/applications/my?status=All'),
      ]);
      if (tRes.data.success && tRes.data.data) setTickets(tRes.data.data);
      if (aRes.data.success && aRes.data.data) setApps(aRes.data.data);
    } finally {
      setLoading(false);
    }
  };

  const refreshTicketsOnly = async () => {
    const { data } = await api.get<ApiResponse<any[]>>('/support/tickets/my');
    if (data.success && data.data) setTickets(data.data);
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const openTicket = async (id: string) => {
    const { data } = await api.get<ApiResponse<any>>(`/support/tickets/${id}`);
    if (data.success) setSelected(data.data);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      addToast('warning', 'Required Fields', 'Please enter a subject and description.');
      return;
    }
    setCreatingTicket(true);
    try {
      const { data } = await api.post<ApiResponse<any>>('/support/tickets', {
        subject,
        category,
        priority,
        description,
        relatedApplicationId: relatedApplicationId || null,
      });
      if (data.success) {
        addToast('success', 'Ticket Raised', `Created ${data.data.ticketNumber}`);
        setShowCreate(false);
        setSubject('');
        setDescription('');
        await refreshTicketsOnly();
        await openTicket(data.data.ticketId);
      }
    } finally {
      setCreatingTicket(false);
    }
  };

  const handleReply = async () => {
    if (!selected || !reply.trim()) return;
    setSendingReply(true);
    try {
      await api.post(`/support/tickets/${selected.ticketId}/messages`, { message: reply });
      setReply('');
      await Promise.all([openTicket(selected.ticketId), refreshTicketsOnly()]);
    } catch (err: any) {
      addToast('error', 'Reply Failed', err.response?.data?.errors?.[0] || err.response?.data?.message || 'Could not send reply.');
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <CustomerLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
              <LifeBuoy className="h-6 w-6 text-accent" /> Customer Support
            </h1>
            <p className="text-xs text-text-secondary mt-1">Raise support tickets, track resolutions, and chat with OneBank agents.</p>
          </div>
          <Button size="sm" onClick={() => setShowCreate((s) => !s)}>
            <PlusCircle className="h-4 w-4" /> {showCreate ? 'Close Form' : 'Raise Support Ticket'}
          </Button>
        </div>

        {showCreate && (
          <Card>
            <CardHeader><CardTitle className="text-base">New Support Ticket</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-4 text-xs">
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-medium text-primary mb-1">Subject *</label>
                    <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Brief summary of your issue" />
                  </div>
                  <div>
                    <label className="block font-medium text-primary mb-1">Category</label>
                    <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 w-full rounded-lg border border-border px-3">
                      <option>Application Status</option>
                      <option>KYC/Documents</option>
                      <option>Personal Loan</option>
                      <option>Credit Card</option>
                      <option>Account</option>
                      <option>Technical Issue</option>
                      <option>Login Issue</option>
                    </select>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-primary mb-1">Priority</label>
                    <select value={priority} onChange={(e) => setPriority(e.target.value)} className="h-11 w-full rounded-lg border border-border px-3">
                      <option>Low</option><option>Medium</option><option>High</option><option>Critical</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-primary mb-1">Related Application (Optional)</label>
                    <select value={relatedApplicationId} onChange={(e) => setRelatedApplicationId(e.target.value)} className="h-11 w-full rounded-lg border border-border px-3">
                      <option value="">None</option>
                      {apps.map((a) => (
                        <option key={a.applicationId} value={a.applicationId}>
                          {a.applicationReference} — {a.productName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-medium text-primary mb-1">Description *</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe your question or issue..."
                    className="w-full rounded-lg border border-border p-3 text-xs"
                  />
                </div>
                <Button type="submit" isLoading={creatingTicket}>Submit Ticket</Button>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <Card>
              <CardHeader><CardTitle className="text-sm">My Tickets ({tickets.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2.5">
                {loading ? (
                  <LoadingSpinner text="Loading tickets..." />
                ) : tickets.length === 0 ? (
                  <p className="text-xs text-text-secondary py-6 text-center">No support tickets yet.</p>
                ) : (
                  tickets.map((t) => (
                    <div
                      key={t.ticketId}
                      onClick={() => openTicket(t.ticketId)}
                      className={`rounded-xl border p-3.5 cursor-pointer text-xs ${
                        selected?.ticketId === t.ticketId ? 'border-accent bg-accent-light/30' : 'border-border bg-white hover:border-accent/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-primary">{t.ticketNumber}</span>
                        <GenericStatusBadge status={t.status} />
                      </div>
                      <p className="font-semibold text-primary mt-1">{t.subject}</p>
                      <p className="text-text-secondary mt-0.5">{t.category} • {t.priority} Priority</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-7">
            {!selected ? (
              <Card>
                <CardContent className="py-20 text-center text-xs text-text-secondary">
                  Select a ticket to view the conversation history and reply.
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader className="border-b border-border">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-xs text-accent font-bold">{selected.ticketNumber}</span>
                      <CardTitle className="text-base mt-0.5">{selected.subject}</CardTitle>
                    </div>
                    <GenericStatusBadge status={selected.status} />
                  </div>
                </CardHeader>
                <CardContent className="p-5 space-y-4">
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {selected.messages.map((m: any) => (
                      <div
                        key={m.messageId}
                        className={`rounded-xl p-3.5 text-xs ${
                          m.senderRole === 'Customer' ? 'bg-accent-light/40 ml-6' : 'bg-background mr-6 border border-border'
                        }`}
                      >
                        <div className="flex justify-between text-[11px] text-text-secondary mb-1">
                          <span className="font-semibold text-primary">
                            {m.senderRole === 'AI Assistant' ? 'OneBank AI Assistant' : `${m.senderName} (${m.senderRole})`}
                          </span>
                          <span>{new Date(m.sentAt).toLocaleString('en-IN')}</span>
                        </div>
                        <p className="text-primary whitespace-pre-line">{formatCustomerMessage(m.message)}</p>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-border">
                    <Input
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      placeholder="Ask OneBank AI Assistant or reply..."
                      className="text-xs"
                      disabled={sendingReply}
                    />
                    <Button size="sm" isLoading={sendingReply} onClick={handleReply}>
                      <Send className="h-3.5 w-3.5" /> Send
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </CustomerLayout>
  );
}

