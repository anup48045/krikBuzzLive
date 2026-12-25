'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  clearMatchChat,
  deleteChatMessage,
  editChatMessage,
  sendChatMessage,
} from '@/services/chat.service';
import ChatMessage from './ChatMessage';

const MAX_CHAT_LENGTH = 280;

export default function ChatPanel({
  matchId,
  messages = [],
  onApprovedMessage,
  onUpdatedMessage,
  onDeletedMessage,
  onClearedChat,
}) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [voiceInputSupported, setVoiceInputSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const listRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const SpeechRec =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    setVoiceInputSupported(Boolean(SpeechRec));

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  async function submitChatText(rawText) {
    if (!isAuthenticated || sending) return;

    const trimmed = rawText.trim();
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

  async function handleSend(e) {
    e.preventDefault();
    await submitChatText(text);
  }

  function toggleVoiceInput() {
    if (!voiceInputSupported || sending) return;

    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    const SpeechRec =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    setFeedback(null);
    const recognition = new SpeechRec();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);

    recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1];
      const transcript = result?.[0]?.transcript || '';
      setText(transcript.slice(0, MAX_CHAT_LENGTH));
      if (result?.isFinal && transcript.trim()) {
        setListening(false);
        submitChatText(transcript.slice(0, MAX_CHAT_LENGTH));
      }
    };

    recognition.onerror = (event) => {
      setListening(false);
      if (event?.error === 'not-allowed') {
        setFeedback({
          type: 'error',
          message: 'Microphone permission was denied. Please allow mic access.',
        });
      } else if (event?.error !== 'aborted') {
        setFeedback({
          type: 'error',
          message: 'Could not capture voice input. Please try again.',
        });
      }
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setListening(false);
      setFeedback({
        type: 'error',
        message: 'Unable to start voice recognition.',
      });
    }
  }

  async function handleEdit(messageId, newText) {
    const res = await editChatMessage(matchId, messageId, newText);
    if (res?.message) {
      onUpdatedMessage?.(res.message);
    }
  }

  async function handleDelete(messageId) {
    try {
      await deleteChatMessage(matchId, messageId);
      onDeletedMessage?.(messageId);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Could not delete message.',
      });
    }
  }

  async function handleClearAll() {
    if (!isAdmin || clearing) return;
    setClearing(true);
    setFeedback(null);
    try {
      await clearMatchChat(matchId);
      onClearedChat?.();
      setConfirmClear(false);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Could not clear chat.',
      });
    } finally {
      setClearing(false);
    }
  }

  return (
    <section
      aria-labelledby="chat-heading"
      className="flex h-[clamp(280px,calc(100dvh-430px),440px)] flex-col rounded-2xl border border-slate-800 bg-[#1c1e22] lg:h-full"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-sky-400" aria-hidden="true" />
          <h2 id="chat-heading" className="text-base font-bold text-white">
            Live Fan Chat
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && messages.length > 0 && (
            confirmClear ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={clearing}
                  onClick={handleClearAll}
                  className="rounded-md bg-rose-500 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
                >
                  {clearing ? 'Clearing...' : 'Confirm Clear'}
                </button>
                <button
                  type="button"
                  disabled={clearing}
                  onClick={() => setConfirmClear(false)}
                  className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                aria-label="Clear all chat messages"
                className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>Clear All</span>
              </button>
            )
          )}
          <span className="text-xs text-slate-400">AI Moderated</span>
        </div>
      </div>

      <div
        ref={listRef}
        aria-live="polite"
        className="feed-scrollbar min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4"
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
          messages.map((msg) => {
            const isOwner = Boolean(user?.id && msg.userId === user.id);
            return (
              <ChatMessage
                key={msg.id}
                message={msg}
                canEdit={isOwner}
                canDelete={isOwner || isAdmin}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            );
          })
        )}
      </div>

      <div className="sticky bottom-[56px] z-20 rounded-b-2xl border-t border-slate-800 bg-[#1c1e22]/95 p-3.5 backdrop-blur lg:static lg:bg-transparent lg:backdrop-blur-none">
        {feedback && (
          <div
            role="alert"
            className={`mb-3 flex items-start gap-2 rounded-xl border p-3 text-xs ${feedback.type === 'moderation'
                ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              }`}
          >
            {feedback.type === 'moderation' ? (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" aria-hidden="true" />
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
              className="inline-flex min-h-[36px] items-center rounded-lg bg-sky-500 px-3 py-1.5 font-semibold text-white hover:bg-sky-400"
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
              placeholder={
                listening ? 'Listening... speak your message' : 'Share your reaction...'
              }
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
            {voiceInputSupported && (
              <button
                type="button"
                disabled={sending}
                onClick={toggleVoiceInput}
                aria-pressed={listening}
                aria-label={listening ? 'Stop voice input' : 'Dictate chat message'}
                title={listening ? 'Stop listening' : 'Speak chat message'}
                className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${listening
                    ? 'border-rose-500/60 bg-rose-500/20 text-rose-300 animate-pulse'
                    : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-sky-500/50 hover:text-white'
                  }`}
              >
                {listening ? (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="submit"
              disabled={sending}
              aria-label="Send chat message"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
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
