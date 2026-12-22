'use client';

import { useState } from 'react';
import { Check, Loader2, Pencil, Trash2, X } from 'lucide-react';

export default function ChatMessage({
  message,
  canEdit = false,
  canDelete = false,
  onEdit,
  onDelete,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message?.text || '');
  const [busy, setBusy] = useState(false);
  const [editError, setEditError] = useState('');

  const timeLabel = message?.createdAt
    ? new Date(message.createdAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  async function handleSave(e) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || busy || !onEdit) return;
    if (trimmed === message.text) {
      setEditing(false);
      setEditError('');
      return;
    }

    setBusy(true);
    setEditError('');
    try {
      await onEdit(message.id, trimmed);
      setEditing(false);
    } catch (err) {
      setEditError(err?.message || 'Could not update message.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (busy || !onDelete) return;
    setBusy(true);
    try {
      await onDelete(message.id);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0f1626] px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="truncate font-semibold text-emerald-300">
            {message?.userName || 'Fan'}
          </span>
          {message?.editedAt && (
            <span className="text-[10px] text-slate-500">(edited)</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {timeLabel && (
            <span className="mr-1 tabular-nums text-[11px] text-slate-500">
              {timeLabel}
            </span>
          )}
          {canEdit && !editing && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setDraft(message?.text || '');
                setEditError('');
                setEditing(true);
              }}
              aria-label="Edit chat message"
              title="Edit message"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-700/70 bg-slate-800/60 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:opacity-50"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {canDelete && !editing && (
            <button
              type="button"
              disabled={busy}
              onClick={handleDelete}
              aria-label="Delete chat message"
              title="Delete message"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-rose-500/30 bg-rose-500/10 text-rose-300 transition-colors hover:bg-rose-500/25 hover:text-rose-200 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="mt-2 space-y-1.5">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={280}
              aria-label="Edit message text"
              className="min-h-[36px] min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              aria-label="Save edited message"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEditing(false);
                setEditError('');
              }}
              aria-label="Cancel editing"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {editError && (
            <p role="alert" className="text-[11px] text-rose-300">
              {editError}
            </p>
          )}
        </form>
      ) : (
        <p className="mt-1 break-words text-sm text-slate-200">{message?.text}</p>
      )}
    </div>
  );
}
