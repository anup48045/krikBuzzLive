'use client';

export default function ChatMessage({ message }) {
  const timeLabel = message?.createdAt
    ? new Date(message.createdAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0f1626] px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-emerald-300">
          {message?.userName || 'Fan'}
        </span>
        {timeLabel && (
          <span className="tabular-nums text-[11px] text-slate-500">
            {timeLabel}
          </span>
        )}
      </div>
      <p className="mt-1 break-words text-sm text-slate-200">{message?.text}</p>
    </div>
  );
}
