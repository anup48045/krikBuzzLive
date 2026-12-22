'use client';

import { formatOverNumber, getLatestInningsBalls } from '@/utils/formatOvers';
import { getBallBadge } from '@/utils/formatScore';

const BADGE_CLASSES = {
  wicket: 'border-rose-500/60 bg-rose-500/20 text-rose-200',
  six: 'border-amber-400/60 bg-amber-500/20 text-amber-200',
  four: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200',
  extra: 'border-sky-400/50 bg-sky-500/15 text-sky-200',
  dot: 'border-slate-700 bg-slate-800/80 text-slate-300',
  run: 'border-slate-600 bg-slate-800 text-white',
  neutral: 'border-slate-700 bg-slate-800 text-slate-400',
};

export default function OverSummary({ balls = [], currentInnings = 1 }) {
  const inningsBalls = getLatestInningsBalls(balls, currentInnings);
  if (inningsBalls.length === 0) return null;

  const latestOver = inningsBalls[inningsBalls.length - 1]?.over ?? 0;
  const currentOverBalls = inningsBalls.filter((b) => b.over === latestOver);
  const overRuns = currentOverBalls.reduce((sum, b) => sum + (b?.runs?.total ?? 0), 0);

  return (
    <div className="flex min-h-[58px] items-center rounded-xl border border-slate-800 bg-[#111827] px-4 py-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider tabular-nums text-slate-400">
          Over {formatOverNumber(latestOver)} ({overRuns} runs)
        </span>
        <div
          className="flex min-h-[32px] flex-wrap items-center gap-1.5"
          aria-label="Current over deliveries"
        >
          {currentOverBalls.map((ball) => {
            const badge = getBallBadge(ball);
            return (
              <span
                key={ball.seq}
                title={badge.srText}
                className={`inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg border px-1.5 text-xs font-bold tabular-nums ${
                  BADGE_CLASSES[badge.variant]
                }`}
              >
                <span aria-hidden="true">{badge.label}</span>
                <span className="sr-only">{badge.srText}</span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
