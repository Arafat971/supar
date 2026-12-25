// AI Assistant: conversation history, categories, markdown replies, copy,
// suggested questions, loading animation. Live replies come from the ai-chat
// edge function; otherwise replies are explicitly labelled as demo output.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/store';
import { useAuth } from '../lib/auth';
import { askAssistant, suggestedQuestions, type AiTurn } from '../lib/ai';
import { CHAT_CATEGORIES, type ChatCategory, type ChatMessage } from '../lib/types';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { Markdown } from '../lib/markdown';
import { Badge, Button, Card, ConfirmProvider, CopyButton, EmptyState, Icon, Input, cx, useConfirm, useToast } from '../components/ui';

function extractToken(): string | undefined {
  try {
    const raw = sessionStorage.getItem('sb-ref-token') || localStorage.getItem('sb-ref-token');
    return raw ?? undefined;
  } catch {
    return undefined;
  }
}

export default function Assistant() {
  return (
    <ConfirmProvider>
      <AssistantInner />
    </ConfirmProvider>
  );
}

function AssistantInner() {
  const { data, mode, createConversation, deleteConversation, clearConversation, addChatMessage, log } = useApp();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();

  const [activeId, setActiveId] = useState<string | null>(null);
  const [category, setCategory] = useState<ChatCategory>('education');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<'all' | ChatCategory>('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const conversations = useMemo(() => {
    let list = [...data.conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (filter !== 'all') list = list.filter((c) => c.category === filter);
    if (search.trim()) list = list.filter((c) => c.title.toLowerCase().includes(search.trim().toLowerCase()));
    return list;
  }, [data.conversations, filter, search]);

  const active = data.conversations.find((c) => c.id === activeId) ?? null;
  const messages = useMemo(
    () => data.messages.filter((m) => m.conversationId === activeId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [data.messages, activeId],
  );

  useEffect(() => {
    if (!activeId && conversations.length) setActiveId(conversations[0].id);
  }, [conversations, activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages.length, busy]);

  async function startNew() {
    const conv = await createConversation('New conversation', category);
    if (conv) setActiveId(conv.id);
    setError(null);
  }

  async function removeConv(id: string) {
    const ok = await confirm({
      title: 'Delete conversation?',
      message: 'This permanently removes the conversation and all of its messages.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    const res = await deleteConversation(id);
    if (!res.ok) toast(res.error ?? 'Delete failed.', 'error');
    else {
      toast('Conversation deleted.', 'success');
      if (activeId === id) setActiveId(null);
    }
  }

  async function clearActive() {
    if (!active) return;
    const ok = await confirm({
      title: 'Clear conversation?',
      message: 'All messages in this conversation will be removed. The conversation itself stays.',
      confirmLabel: 'Clear messages',
      danger: true,
    });
    if (!ok) return;
    const res = await clearConversation(active.id);
    if (!res.ok) toast(res.error ?? 'Clear failed.', 'error');
    else toast('Conversation cleared.', 'success');
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    setError(null);
    setInput('');

    let convId = activeId;
    if (!convId) {
      const conv = await createConversation(content.slice(0, 48), category);
      if (!conv) {
        setError('Could not create a conversation.');
        return;
      }
      convId = conv.id;
      setActiveId(conv.id);
    }

    const userMsg = await addChatMessage({ conversationId: convId, role: 'user', content });
    if (!userMsg.ok) {
      setError(userMsg.error ?? 'Could not save your message.');
      setInput(content);
      return;
    }

    setBusy(true);
    try {
      const history: AiTurn[] = data.messages
        .filter((m) => m.conversationId === convId)
        .map((m) => ({ role: m.role, content: m.content }));
      history.push({ role: 'user', content });

      const cat = data.conversations.find((c) => c.id === convId)?.category ?? category;
      let token: string | undefined;
      if (supabase && supabaseConfigured) {
        const { data: sess } = await supabase.auth.getSession();
        token = sess.session?.access_token ?? extractToken();
      }
      const result = await askAssistant({
        category: cat,
        question: content,
        history,
        supabaseLive: mode === 'supabase',
        token,
      });

      if (result.error) {
        setError(result.error);
        await addChatMessage({
          conversationId: convId,
          role: 'assistant',
          content: `> ⚠️ **No reply generated** — ${result.error}`,
          demo: false,
        });
        log('AI request failed', result.error, 'error');
        return;
      }

      const saved = await addChatMessage({
        conversationId: convId,
        role: 'assistant',
        content: result.content,
        demo: result.mode !== 'live',
      });
      if (!saved.ok) setError(saved.error ?? 'Could not save the reply.');
      else if (result.mode === 'demo') log('Demo reply generated', 'No AI API connected — local knowledge base', 'warn');
      else log('AI reply received', result.model ?? 'live model', 'success');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const suggestions = suggestedQuestions(active?.category ?? category);

  return (
    <div className="grid gap-4 lg:grid-cols-[290px_1fr]">
      {/* Conversation list */}
      <Card className="flex max-h-[calc(100vh-11rem)] flex-col overflow-hidden lg:sticky lg:top-24">
        <div className="space-y-2.5 border-b border-white/[0.07] p-3.5">
          <Button className="w-full" onClick={startNew} icon={<Icon name="plus" size={15} />}>
            New conversation
          </Button>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search history…" aria-label="Search conversations" />
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setFilter('all')}
              className={cx(
                'rounded-full border px-2.5 py-1 text-[10.5px] font-bold',
                filter === 'all' ? 'border-electric/50 bg-electric/15 text-electric' : 'border-white/10 text-white/45 hover:text-white',
              )}
            >
              All
            </button>
            {CHAT_CATEGORIES.map((c) => (
              <button
                key={c.key}
                onClick={() => setFilter(c.key)}
                title={c.blurb}
                className={cx(
                  'rounded-full border px-2.5 py-1 text-[10.5px] font-bold',
                  filter === c.key ? 'border-neon-purple/60 bg-neon-purple/20 text-white' : 'border-white/10 text-white/45 hover:text-white',
                )}
              >
                {c.icon} {c.label.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
          {conversations.length === 0 && (
            <p className="px-2 py-6 text-center text-[12.5px] text-white/40">No conversations yet.<br />Start one above.</p>
          )}
          {conversations.map((c) => (
            <div
              key={c.id}
              className={cx(
                'group flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 transition-colors',
                activeId === c.id ? 'bg-gradient-to-r from-neon-purple/25 to-electric/10 text-white' : 'text-white/55 hover:bg-white/[0.05] hover:text-white',
              )}
              onClick={() => setActiveId(c.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && setActiveId(c.id)}
            >
              <span className="text-sm">{CHAT_CATEGORIES.find((x) => x.key === c.category)?.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold">{c.title}</div>
                <div className="text-[10.5px] text-white/35">{new Date(c.updatedAt).toLocaleDateString()}</div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeConv(c.id);
                }}
                aria-label={`Delete ${c.title}`}
                className="hidden h-7 w-7 place-items-center rounded-lg text-white/40 hover:bg-red-500/20 hover:text-red-300 group-hover:grid"
              >
                <Icon name="trash" size={13} />
              </button>
            </div>
          ))}
        </div>
      </Card>

      {/* Chat area */}
      <Card className="flex min-h-[calc(100vh-11rem)] flex-col overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.07] px-4 py-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate font-display text-[15px] font-bold text-white">{active?.title ?? 'AI Assistant'}</h2>
              {active && <Badge tone="info">{CHAT_CATEGORIES.find((c) => c.key === active.category)?.label}</Badge>}
            </div>
            <p className="mt-0.5 text-[11.5px] text-white/40">
              {mode === 'supabase' ? 'Live edge function when configured' : 'Local demo mode'} · replies are labelled by
              their actual source
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={clearActive} disabled={!active || messages.length === 0}>
              Clear
            </Button>
            <Button variant="ghost" size="sm" onClick={startNew} icon={<Icon name="plus" size={13} />}>
              New
            </Button>
          </div>
        </div>

        {/* Category picker when no conversation */}
        {!active && (
          <div className="border-b border-white/[0.07] p-4">
            <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-white/40">Choose a category</div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {CHAT_CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  onClick={() => setCategory(c.key)}
                  className={cx(
                    'rounded-xl border p-3 text-left transition-all',
                    category === c.key
                      ? 'border-neon-purple/60 bg-neon-purple/15'
                      : 'border-white/[0.08] bg-white/[0.03] hover:border-white/20',
                  )}
                >
                  <div className="text-[13px] font-bold text-white">
                    {c.icon} {c.label}
                  </div>
                  <div className="mt-0.5 text-[11.5px] text-white/45">{c.blurb}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="chat-md flex-1 space-y-4 overflow-y-auto px-4 py-5">
          {messages.length === 0 && !busy && (
            <div className="mx-auto max-w-xl">
              <EmptyState
                icon="💬"
                title="Ask the assistant anything"
                desc="Pick a suggested question below, or write your own. Replies without a connected AI provider are clearly marked as demo output."
              />
            </div>
          )}
          {messages.map((m) => (
            <MessageBubble key={m.id} m={m} />
          ))}
          {busy && (
            <div className="flex items-start gap-3">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-neon-purple to-electric-deep text-sm">
                ✦
              </div>
              <div className="rounded-2xl rounded-tl-md border border-white/[0.08] bg-white/[0.04] px-4 py-3.5">
                <div className="flex items-center gap-2 text-[13px] text-white/55">
                  Thinking
                  <span className="typing-dot inline-block h-1.5 w-1.5 rounded-full bg-electric" />
                  <span className="typing-dot inline-block h-1.5 w-1.5 rounded-full bg-electric" />
                  <span className="typing-dot inline-block h-1.5 w-1.5 rounded-full bg-electric" />
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div className="mx-4 mb-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[12.5px] text-red-200">
            ⚠ {error}
          </div>
        )}

        {/* Suggestions */}
        <div className="border-t border-white/[0.07] px-4 pt-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/40">Suggested questions</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {suggestions.map((q) => (
              <button
                key={q}
                onClick={() => send(q)}
                disabled={busy}
                className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[12px] text-white/65 transition-colors hover:border-electric/40 hover:text-white disabled:opacity-40"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex items-end gap-2 px-4 py-3.5"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={1}
            placeholder="Ask about NFT education, market research, collection ideas, art prompts or blockchain…"
            aria-label="Message"
            className="max-h-32 min-h-[46px] flex-1 resize-none rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-electric/60 focus:outline-none"
          />
          <Button type="submit" loading={busy} disabled={!input.trim()} aria-label="Send message" className="h-[46px] px-5">
            <Icon name="send" size={16} /> Send
          </Button>
        </form>
      </Card>
    </div>
  );
}

function MessageBubble({ m }: { m: ChatMessage }) {
  const isUser = m.role === 'user';
  return (
    <div className={cx('flex items-start gap-3 animate-fadeUp', isUser && 'flex-row-reverse')}>
      <div
        className={cx(
          'grid h-8 w-8 shrink-0 place-items-center rounded-xl text-sm',
          isUser ? 'bg-white/10 text-white' : 'bg-gradient-to-br from-neon-purple to-electric-deep text-white',
        )}
      >
        {isUser ? '🙂' : '✦'}
      </div>
      <div className={cx('max-w-[min(88%,52rem)]', isUser && 'text-right')}>
        <div className="mb-1 flex items-center justify-end gap-2">
          <span className="text-[11px] font-semibold text-white/40">{isUser ? 'You' : 'Assistant'}</span>
          {!isUser && m.demo && <Badge tone="demo">Demo reply</Badge>}
          {!isUser && !m.demo && <Badge tone="live">AI</Badge>}
        </div>
        <div
          className={cx(
            'rounded-2xl px-4 py-3 text-left',
            isUser
              ? 'rounded-tr-md bg-gradient-to-br from-neon-blue/40 to-neon-purple/40 text-white'
              : 'rounded-tl-md border border-white/[0.08] bg-white/[0.045] text-white/85',
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{m.content}</p>
          ) : (
            <Markdown text={m.content} />
          )}
        </div>
        {!isUser && (
          <div className="mt-1.5 flex items-center justify-end gap-2">
            <span className="text-[10.5px] text-white/30">{new Date(m.createdAt).toLocaleString()}</span>
            <CopyButton text={m.content} label="Copy" />
          </div>
        )}
      </div>
    </div>
  );
}
