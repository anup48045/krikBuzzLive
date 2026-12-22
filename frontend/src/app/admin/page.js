'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Pause,
  Play,
  RefreshCw,
  Shield,
  StepForward,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { simulateMatch } from '@/services/match.service';
import {
  clearMatchChat,
  deleteChatMessage,
  getChatMessages,
} from '@/services/chat.service';

const ACTIONS = [
  {
    id: 'start',
    label: 'Start Simulator',
    Icon: Play,
    style: 'bg-emerald-500 text-slate-950 hover:bg-emerald-400',
  },
  {
    id: 'resume',
    label: 'Resume',
    Icon: Play,
    style: 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25',
  },
  {
    id: 'pause',
    label: 'Pause',
    Icon: Pause,
    style: 'border border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25',
  },
  {
    id: 'step',
    label: 'Trigger 1 Delivery',
    Icon: StepForward,
    style: 'border border-slate-700 bg-slate-800 text-white hover:bg-slate-700',
  },
];

export default function AdminPage() {
  const { hydrated, isAuthenticated, isAdmin } = useAuth();
  const [matchId, setMatchId] = useState('demo');
  const [busyAction, setBusyAction] = useState('');
  const [statusMessage, setStatusMessage] = useState(null); // { type: 'success' | 'error', text: string }
  const [chatMessages, setChatMessages] = useState([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [chatActionMsg, setChatActionMsg] = useState('');

  const loadAdminChat = useCallback(async (targetId) => {
    const id = (targetId || '').trim();
    if (!id) return;
    setLoadingChat(true);
    try {
      const list = await getChatMessages(id);
      setChatMessages(list);
    } catch {
      setChatMessages([]);
    } finally {
      setLoadingChat(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated && isAdmin) {
      loadAdminChat(matchId);
    }
  }, [isAuthenticated, isAdmin, matchId, loadAdminChat]);

  async function handleDeleteSingleChat(messageId) {
    setChatActionMsg('');
    try {
      await deleteChatMessage(matchId.trim(), messageId);
      setChatMessages((prev) => prev.filter((m) => m.id !== messageId));
      setChatActionMsg('Deleted selected chat message.');
    } catch (err) {
      setChatActionMsg(err?.message || 'Failed to delete chat message.');
    }
  }

  async function handleClearAllChat() {
    setChatActionMsg('');
    try {
      await clearMatchChat(matchId.trim());
      setChatMessages([]);
      setChatActionMsg(`Cleared all chat messages for "${matchId.trim()}".`);
    } catch (err) {
      setChatActionMsg(err?.message || 'Failed to clear chat messages.');
    }
  }

  async function handleAction(action) {
    if (!matchId.trim() || busyAction) return;
    setBusyAction(action);
    setStatusMessage(null);

    try {
      const res = await simulateMatch(matchId.trim(), { action });
      setStatusMessage({
        type: 'success',
        text:
          res?.message ||
          `Simulator action "${action}" executed for match "${matchId.trim()}".`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err?.message ||
          `Failed to execute "${action}". Ensure you have admin permissions.`,
      });
    } finally {
      setBusyAction('');
    }
  }

  if (!hydrated) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-8">
        <div
          role="alert"
          className="rounded-2xl border border-amber-500/40 bg-[#111827] p-6 text-center"
        >
          <Shield className="mx-auto h-10 w-10 text-amber-400" aria-hidden="true" />
          <h1 className="mt-3 text-xl font-bold text-white">
            Admin Access Required
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Simulator controls are restricted to admin accounts and enforced by
            backend authorization.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            {!isAuthenticated && (
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Log in
              </Link>
            )}
            <Link
              href="/match/demo"
              className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
            >
              Go to Demo Match
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
        <div className="flex items-center gap-2.5">
          <Shield className="h-6 w-6 text-emerald-400" aria-hidden="true" />
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Admin Simulator Controls
          </h1>
        </div>
        <p className="mt-1.5 text-sm text-slate-400">
          Start, pause, resume, or manually trigger deliveries via{' '}
          <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-emerald-300">
            POST /api/matches/:id/simulate
          </code>
          .
        </p>

        <div className="mt-5">
          <label
            htmlFor="admin-match-id"
            className="mb-1.5 block text-sm font-medium text-slate-200"
          >
            Target Match ID
          </label>
          <input
            id="admin-match-id"
            type="text"
            value={matchId}
            onChange={(e) => setMatchId(e.target.value)}
            placeholder="demo"
            className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {ACTIONS.map((item) => {
            const { Icon } = item;
            const isBusy = busyAction === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={Boolean(busyAction) || !matchId.trim()}
                onClick={() => handleAction(item.id)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${item.style}`}
              >
                {isBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Icon className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {statusMessage && (
          <div
            role="status"
            className={`mt-5 flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${statusMessage.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}
      </div>
    </div>
  );
}
