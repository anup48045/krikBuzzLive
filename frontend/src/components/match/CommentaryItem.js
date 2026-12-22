'use client';

import { formatBallLabel } from '@/utils/formatOvers';
import { getBallBadge } from '@/utils/formatScore';

const BADGE_STYLES = {
  wicket: 'border-rose-500/60 bg-rose-500/20 text-rose-200',
  six: 'border-amber-400/60 bg-amber-500/20 text-amber-200',
  four: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200',
  extra: 'border-sky-400/50 bg-sky-500/15 text-sky-200',
  dot: 'border-slate-700 bg-slate-800/80 text-slate-300',
  run: 'border-slate-600 bg-slate-800 text-white',
  neutral: 'border-slate-700 bg-slate-800 text-slate-400',
};

export default function CommentaryItem({ ball }) {
  const badge = getBallBadge(ball);
  const ballLabel = formatBallLabel(ball);
  const totalRuns = ball?.runs?.total ?? 0;
  const extrasType = ball?.extras?.type;
  const hasExtras = extrasType && extrasType !== 'none';

  return (
    <article className="flex gap-3 rounded-xl border border-slate-800/80 bg-[#0f1626] p-3.5 transition-colors hover:border-slate-700">
      <div className="flex shrink-0 flex-col items-center gap-1">
        <span className="text-xs font-semibold tabular-nums text-slate-400">
          {ballLabel}
        </span>
        <span
          className={`inline-flex h-9 min-w-[36px] items-center justify-center rounded-lg border px-1.5 text-xs font-extrabold tabular-nums ${
            BADGE_STYLES[badge.variant]
          }`}
        >
          <span aria-hidden="true">{badge.label}</span>
          <span className="sr-only">{badge.srText}</span>
        </span>
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {ball.bowlerName || ball.batterName ? (
            <span className="font-semibold text-slate-200">
              {ball.bowlerName || 'Bowler'} to {ball.batterName || 'Batter'}
            </span>
          ) : (
            <span className="font-semibold text-slate-200">
              Delivery #{ball.seq}
            </span>
          )}

          {ball.isWicket && (
            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-300">
              WICKET{ball.wicketType ? ` (${ball.wicketType})` : ''}
            </span>
          )}

          {hasExtras && (
            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-sky-300">
              {extrasType.replace('_', ' ')} +{ball?.extras?.runs ?? totalRuns}
            </span>
          )}

          {!ball.isWicket && !hasExtras && (
            <span className="text-slate-400">
              {totalRuns === 0
                ? 'no run'
                : `${totalRuns} ${totalRuns === 1 ? 'run' : 'runs'}`}
            </span>
          )}
        </div>

        <p className="min-h-[20px] text-sm leading-relaxed text-slate-300">
          {ball.commentary ? (
            ball.commentary
          ) : (
            <span className="text-xs italic text-slate-500">
              AI commentary pending...
            </span>
          )}
        </p>
      </div>
    </article>
  );
}
