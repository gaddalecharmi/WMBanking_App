import { useEffect, useState } from 'react';
import api from '@/services/api';
import { StaffLayout } from '@/components/layout/StaffLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { GenericStatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse } from '@/types';
import { Brain, Send, StickyNote, Sparkles, Copy, RefreshCw, CheckCircle2 } from 'lucide-react';

export default function StaffSupportPage() {
  const { addToast } = useToast();
  const [tickets, setTickets] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [replyText, setReplyText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [tone, setTone] = useState('Professional');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);
  const [editableAiResponse, setEditableAiResponse] = useState('');

  const loadTickets = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (priorityFilter !== 'All') params.set('priority', priorityFilter);
      if (statusFilter !== 'All') params.set('status', statusFilter);
      const qs = params.toString();
      const { data } = await api.get<ApiResponse<any[]>>(`/staff/tickets${qs ? `?${qs}` : ''}`);
      if (data.success && data.data) setTickets(data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [priorityFilter, statusFilter]);

  const openTicket = async (id: string) => {
    const { data } = await api.get<ApiResponse<any>>(`/staff/tickets/${id}`);
    if (data.success && data.data) {
      setSelected(data.data);
      setAiResult(null);
      setEditableAiResponse('');
    }
  };

  const handleAnalyze = async (selectedTone = tone) => {
    if (!selected) return;
    setAiLoading(true);
    try {
      const { data } = await api.post<ApiResponse<any>>(
        `/staff/ai/tickets/${selected.ticket.ticketId}/analyze`,
        { tone: selectedTone }
      );
      if (data.success && data.data) {
        setAiResult(data.data);
        setEditableAiResponse(data.data.suggestedResponse);
        addToast('success', 'AI Analysis Ready', 'Ticket priority updated from AI analysis.');
        await loadTickets();
      }
    } catch {
      addToast('error', 'AI Unavailable', 'AI Copilot could not run. You can still respond manually.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSendReply = async () => {
    if (!selected || !replyText.trim()) return;
    await api.post(`/staff/tickets/${selected.ticket.ticketId}/messages`, { message: replyText });
    setReplyText('');
    addToast('success', 'Reply Sent', 'Customer has been notified.');
    await openTicket(selected.ticket.ticketId);
    await loadTickets();
  };

  const handleAddNote = async () => {
    if (!selected || !noteText.trim()) return;
    await api.post(`/staff/tickets/${selected.ticket.ticketId}/internal-notes`, { message: noteText });
    setNoteText('');
    addToast('info', 'Internal Note Saved', 'Visible to staff only.');
    await openTicket(selected.ticket.ticketId);
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!selected) return;
    await api.patch(`/staff/tickets/${selected.ticket.ticketId}/status`, { status: newStatus });
    addToast('success', 'Status Updated', `Ticket marked as ${newStatus}.`);
    await openTicket(selected.ticket.ticketId);
    await loadTickets();
  };

  return (
    <StaffLayout>
      <div className="max-w-7xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <Brain className="h-6 w-6 text-accent" /> Support Inbox &amp; AI Copilot
          </h1>
          <p className="text-xs text-text-secondary">
            Three-panel support workspace with context-aware AI summarization, sentiment analysis, suggested replies, and next-best actions.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-5">
          {/* LEFT PANEL: Ticket Inbox */}
          <div className="lg:col-span-3">
            <Card>
              <CardHeader className="space-y-2.5">
                <CardTitle className="text-sm">Tickets ({tickets.length})</CardTitle>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-text-secondary">Priority (First to Look Into)</p>
                  <div className="flex flex-wrap gap-1">
                    {['All', 'Critical', 'High', 'Medium', 'Low'].map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriorityFilter(p)}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold ${
                          priorityFilter === p ? 'bg-primary text-white' : 'bg-background border border-border text-text-secondary hover:text-primary'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-8 w-full rounded-lg border border-border bg-white px-2 text-xs"
                >
                  <option value="All">All Statuses</option>
                  <option value="Escalated">Escalated</option>
                  <option value="Open">Open</option>
                  <option value="InProgress">In Progress</option>
                  <option value="WaitingForCustomer">Waiting For Customer</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </CardHeader>
              <CardContent className="space-y-2">
                {loading ? (
                  <LoadingSpinner text="Loading..." />
                ) : tickets.length === 0 ? (
                  <p className="text-xs text-text-secondary py-6 text-center">No tickets match this filter.</p>
                ) : tickets.map((t) => (
                  <div
                    key={t.ticketId}
                    onClick={() => openTicket(t.ticketId)}
                    className={`rounded-xl border p-3 cursor-pointer text-xs ${
                      selected?.ticket?.ticketId === t.ticketId ? 'border-accent bg-accent-light/30' : 'border-border bg-white hover:border-accent/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono font-bold text-primary">{t.ticketNumber}</span>
                      <GenericStatusBadge status={t.status} />
                    </div>
                    <p className="font-semibold text-primary mt-1 line-clamp-1">{t.subject}</p>
                    <div className="flex items-center justify-between mt-1 gap-1">
                      <span className="text-text-secondary truncate">{t.customerName}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        {t.aiSentiment && (
                          <span className="text-[10px] text-text-secondary">{t.aiSentiment}</span>
                        )}
                        <Badge variant={t.priority === 'Critical' ? 'danger' : t.priority === 'High' ? 'warning' : t.priority === 'Medium' ? 'info' : 'secondary'}>
                          {t.priority}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* CENTER PANEL: Conversation & Composer */}
          <div className="lg:col-span-5">
            {!selected ? (
              <Card><CardContent className="py-24 text-center text-xs text-text-secondary">Select a ticket to open the conversation &amp; AI Copilot.</CardContent></Card>
            ) : (
              <Card>
                <CardHeader className="border-b border-border space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-accent">{selected.ticket.ticketNumber}</span>
                    <select
                      value={selected.ticket.status}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      className="h-8 rounded-lg border border-border px-2 text-xs font-semibold text-primary"
                    >
                      <option value="Open">Open</option>
                      <option value="InProgress">InProgress</option>
                      <option value="WaitingForCustomer">WaitingForCustomer</option>
                      <option value="Resolved">Resolved</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </div>
                  <CardTitle className="text-base">{selected.ticket.subject}</CardTitle>
                  {selected.relatedApp && (
                    <div className="rounded-lg bg-background p-2 text-[11px] flex justify-between">
                      <span>Linked App: <strong>{selected.relatedApp.applicationReference}</strong> ({selected.relatedApp.productName})</span>
                      <GenericStatusBadge status={selected.relatedApp.status} />
                    </div>
                  )}
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {selected.messages.map((m: any) => (
                      <div
                        key={m.messageId}
                        className={`rounded-xl p-3 text-xs ${
                          m.isInternalNote
                            ? 'bg-warning/10 border border-warning/30'
                            : m.senderRole === 'Customer'
                            ? 'bg-background border border-border'
                            : 'bg-accent-light/40'
                        }`}
                      >
                        <div className="flex justify-between text-[10px] text-text-secondary mb-1">
                          <span className="font-bold text-primary">
                            {m.senderName} {m.isInternalNote ? '(Internal Note - Hidden from Customer)' : `(${m.senderRole})`}
                          </span>
                          <span>{new Date(m.sentAt).toLocaleString('en-IN')}</span>
                        </div>
                        <p className="text-primary whitespace-pre-line">{m.message}</p>
                      </div>
                    ))}
                  </div>

                  {/* Reply Composer */}
                  <div className="space-y-2 pt-2 border-t border-border">
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write or paste reviewed response to customer..."
                      className="w-full rounded-lg border border-border p-2.5 text-xs"
                    />
                    <Button size="sm" className="w-full" onClick={handleSendReply}>
                      <Send className="h-3.5 w-3.5" /> Send Customer Reply
                    </Button>
                  </div>

                  {/* Internal Note Composer */}
                  <div className="flex gap-2 pt-2 border-t border-border">
                    <input
                      type="text"
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Add internal staff-only note..."
                      className="flex-1 h-9 rounded-lg border border-border px-3 text-xs"
                    />
                    <Button size="sm" variant="outline" onClick={handleAddNote}>
                      <StickyNote className="h-3.5 w-3.5" /> Add Note
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* RIGHT PANEL: AI Copilot */}
          <div className="lg:col-span-4">
            <Card className="border-accent/40">
              <CardHeader className="bg-accent-light/30 border-b border-border pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-1.5 text-primary">
                    <Sparkles className="h-4 w-4 text-accent" /> AI Support Copilot
                  </CardTitle>
                  {selected && (
                    <Button size="sm" isLoading={aiLoading} onClick={() => handleAnalyze(tone)}>
                      <Brain className="h-3.5 w-3.5" /> Analyze
                    </Button>
                  )}
                </div>
                <p className="text-[11px] text-text-secondary">AI-generated suggestion. Review before sending.</p>
              </CardHeader>
              <CardContent className="p-4 space-y-4 text-xs">
                {!selected ? (
                  <p className="text-text-secondary text-center py-10">Open a ticket and click Analyze to run the AI Copilot.</p>
                ) : !aiResult ? (
                  <div className="text-center py-8 space-y-3">
                    <p className="text-text-secondary">Click <strong>Analyze</strong> to generate a context-aware summary, sentiment, suggested response, and next-best actions.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* 1. Sentiment & Urgency */}
                    <div className="rounded-xl border border-border p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-primary">Sentiment &amp; Urgency</span>
                        <div className="flex gap-1.5">
                          <Badge variant={aiResult.sentiment === 'Positive' ? 'success' : aiResult.sentiment === 'Neutral' ? 'info' : 'warning'}>
                            {aiResult.sentiment} ({aiResult.sentimentConfidence}%)
                          </Badge>
                          <Badge variant={aiResult.urgency === 'High' ? 'danger' : 'secondary'}>
                            {aiResult.urgency} Urgency
                          </Badge>
                        </div>
                      </div>
                      <p className="text-text-secondary">{aiResult.sentimentReason}</p>
                    </div>

                    {/* 2. Ticket Summary */}
                    <div className="rounded-xl border border-border p-3 space-y-1">
                      <p className="font-bold text-primary">Ticket Summary</p>
                      <p><strong>Main Issue:</strong> {aiResult.summary.mainIssue}</p>
                      <p><strong>Context:</strong> {aiResult.summary.relevantContext}</p>
                      <p><strong>Previous:</strong> {aiResult.summary.previousActions}</p>
                      <p><strong>Outstanding:</strong> {aiResult.summary.outstandingIssue}</p>
                    </div>

                    {/* 3. Suggested Response + Tone Control */}
                    <div className="rounded-xl border border-border p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-primary">Suggested Response</span>
                        <select
                          value={tone}
                          onChange={(e) => { setTone(e.target.value); handleAnalyze(e.target.value); }}
                          className="h-7 rounded border border-border px-2 text-[11px]"
                        >
                          <option value="Professional">Professional</option>
                          <option value="Empathetic">Empathetic</option>
                          <option value="Short and clear">Short and clear</option>
                          <option value="Formal">Formal</option>
                        </select>
                      </div>
                      <textarea
                        rows={5}
                        value={editableAiResponse}
                        onChange={(e) => setEditableAiResponse(e.target.value)}
                        className="w-full rounded-lg border border-border p-2 text-[11px]"
                      />
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(editableAiResponse); addToast('info', 'Copied', 'Response copied to clipboard.'); }}>
                          <Copy className="h-3 w-3" /> Copy
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleAnalyze(tone)}>
                          <RefreshCw className="h-3 w-3" /> Regenerate
                        </Button>
                        <Button size="sm" className="flex-1" onClick={() => setReplyText(editableAiResponse)}>
                          Use in Composer
                        </Button>
                      </div>
                    </div>

                    {/* 4. Next-Best Actions */}
                    <div className="rounded-xl border border-border p-3 space-y-2">
                      <p className="font-bold text-primary">Next-Best Actions (Advisory)</p>
                      {aiResult.nextBestActions.map((act: any, idx: number) => (
                        <div key={idx} className="rounded-lg bg-background p-2 space-y-0.5">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-primary flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3 text-accent" /> {act.actionTitle}
                            </span>
                            <Badge variant="secondary">{act.suggestedTeam}</Badge>
                          </div>
                          <p className="text-text-secondary text-[11px]">{act.reason}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </StaffLayout>
  );
}

