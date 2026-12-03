import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '@/services/api';
import type { ApiResponse } from '@/types';
import { Bot, MessageCircle, Send, X, Sparkles } from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

const QUICK_PROMPTS = [
  'How do I open a Savings Account?',
  'Check my KYC document rules',
  'How do I apply for a loan or card?',
];

export function FloatingChatbot() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: 'Hi! I am your OneBank AI Assistant. Ask me about opening an account, KYC documents, loans, or your application status.',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, open, sending]);

  // Hide on internal staff portal routes
  if (location.pathname.startsWith('/staff')) {
    return null;
  }

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;

    const userMsg: ChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      content,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!textToSend) setInput('');
    setSending(true);

    try {
      const history = nextMessages
        .filter((m) => m.id !== 'welcome')
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      const { data } = await api.post<ApiResponse<{ reply: string }>>('/chat', {
        message: content,
        history: history.slice(0, -1),
      });

      const replyText =
        data.success && data.data?.reply
          ? data.data.reply
          : 'Sorry, I could not generate a response right now. Please try again.';

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          role: 'assistant',
          content: replyText,
          timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err: any) {
      const errMsg =
        err.response?.data?.message ||
        err.response?.data?.errors?.[0] ||
        'Unable to reach OneBank AI Assistant right now. Please try again.';
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-e`,
          role: 'assistant',
          content: errMsg,
          timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {open && (
        <div className="mb-3 w-[340px] sm:w-[380px] rounded-2xl border border-border bg-white shadow-2xl overflow-hidden flex flex-col">
          <div className="bg-primary text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-full bg-accent/20 flex items-center justify-center">
                <Bot className="h-4 w-4 text-accent-light" />
              </div>
              <div>
                <p className="text-sm font-bold leading-tight">OneBank AI Assistant</p>
                <p className="text-[11px] text-white/75 flex items-center gap-1">
                  <Sparkles className="h-3 w-3" /> Instant Banking &amp; KYC Help
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 hover:bg-white/15 transition-colors"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={scrollRef} className="h-80 overflow-y-auto p-3.5 space-y-3 bg-background/60">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-primary text-white rounded-br-sm'
                      : 'bg-white border border-border text-primary rounded-bl-sm shadow-xs'
                  }`}
                >
                  {m.content}
                </div>
                <span className="text-[10px] text-text-secondary mt-1 px-1">{m.timestamp}</span>
              </div>
            ))}
            {sending && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm bg-white border border-border px-3.5 py-2 text-xs text-text-secondary">
                  Thinking...
                </div>
              </div>
            )}
          </div>

          {messages.length <= 2 && (
            <div className="px-3 py-2 border-t border-border bg-white flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-accent-light/50 text-primary hover:bg-accent-light transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-2.5 border-t border-border bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question..."
              disabled={sending}
              className="flex-1 h-9 rounded-xl border border-border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="h-9 w-9 rounded-xl bg-accent text-white flex items-center justify-center hover:bg-accent/90 disabled:opacity-50 transition-colors"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="h-13 w-13 rounded-full bg-accent text-white shadow-lg hover:bg-accent/90 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
        aria-label="Open OneBank AI Assistant"
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </div>
  );
}
