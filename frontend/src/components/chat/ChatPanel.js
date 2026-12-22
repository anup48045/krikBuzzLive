'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Loader2,
  MessageSquare,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { sendChatMessage } from '@/services/chat.service';
import ChatMessage from './ChatMessage';

const MAX_CHAT_LENGTH = 280;

export default function ChatPanel({
  matchId,
  messages = [],
  onApprovedMessage,
}) {
  const { isAuthenticated } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'moderation' | 'rate_limit' | 'error', message: string }
  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    if (!isAuthenticated || sending) return;

    const trimmed = text.trim();
    if (!trimmed) {
      setFeedback({
        type: 'error',
        message: 'Please enter a message before sending.',
      });
      return;
    }
    if (trimmed.length > MAX_CHAT_LENGTH) {
      setFeedback({
        type: 'error',
        message: `Message must be ${MAX_CHAT_LENGTH} characters or fewer.`,
      });
      return;
    }

    setSending(true);
    setFeedback(null);

    // Do NOT optimistically display message before server moderation approves it
    try {
      const res = await sendChatMessage(matchId, trimmed);
      if (res?.message) {
        onApprovedMessage?.(res.message);
      }
      setText('');
    } catch (err) {
      if (err?.status === 422 || err?.code === 'MESSAGE_REJECTED') {
        setFeedback({
          type: 'moderation',
          message:
            err.message ||
            'Your message was not posted because it violates community chat guidelines.',
        });
      } else if (err?.status === 429) {
        setFeedback({
          type: 'rate_limit',
          message:
            err.message ||
            'You are sending messages too quickly (limit: 5 messages per 10 seconds). Please wait a moment.',
        });
      } else {
        setFeedback({
          type: 'error',
          message: err?.message || 'Could not send message. Please try again.',
        });
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      aria-labelledby="chat-heading"
      className="flex flex-col rounded-2xl border border-slate-800 bg-[#111827]"
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-emerald-400" aria-hidden="true" />
          <h2 id="chat-heading" className="text-base font-bold text-white">
            Live Fan Chat
          </h2>
        </div>
        <span className="text-xs text-slate-400">AI Moderated</span>
      </div>

      <div
        ref={listRef}
        aria-live="polite"
        className="h-[300px] space-y-2.5 overflow-y-auto p-4"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm font-medium text-slate-300">
              No chat messages yet.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Be the first to react to the match!
            </p>
          </div>
        ) : (
          messages.map((msg) => <ChatMessage key={msg.id} message={msg} />)
        )}
      </div>

      <div className="border-t border-slate-800 p-3.5">
        {feedback && (
          <div
            role="alert"
            className={`mb-3 flex items-start gap-2 rounded-xl border p-3 text-xs ${
              feedback.type === 'moderation'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            {feedback.type === 'moderation' ? (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            )}
            <span>
              <strong className="font-semibold">
                {feedback.type === 'moderation'
                  ? 'Moderation notice: '
                  : feedback.type === 'rate_limit'
                  ? 'Rate limit: '
                  : 'Error: '}
              </strong>
              {feedback.message}
            </span>
          </div>
        )}

        {!isAuthenticated ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-xs">
            <span className="text-slate-300">Log in to join the fan chat.</span>
            <Link
              href="/login"
              className="inline-flex min-h-[36px] items-center rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Log in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSend} className="flex items-center gap-2">
            <label htmlFor="chat-input" className="sr-only">
              Chat message
            </label>
            <input
              id="chat-input"
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={MAX_CHAT_LENGTH}
              placeholder="Share your reaction..."
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending}
              aria-label="Send chat message"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
