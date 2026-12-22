'use client';

import { useMemo, useRef, useState } from 'react';
import { ArrowUp, Loader2 } from 'lucide-react';
import { formatOverNumber, getLatestInningsBalls } from '@/utils/formatOvers';
import { formatRunRate } from '@/utils/formatScore';
import CommentaryItem from './CommentaryItem';

export default function BallFeed({
  balls = [],
  selectedInnings = 1,
  loading = false,
  liveScore = null,
}) {
  const containerRef = useRef(null);
  const [userScrolledDown, setUserScrolledDown] = useState(false);

  const groupedOvers = useMemo(() => {
    const filtered = getLatestInningsBalls(balls, selectedInnings);
    // Group by over index, keeping newest over first and newest ball first within over
    const overMap = new Map();
    for (const ball of filtered) {
      const overKey = ball.over ?? 0;
      if (!overMap.has(overKey)) {
        overMap.set(overKey, []);
      }
      overMap.get(overKey).push(ball);
    }

    return Array.from(overMap.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([overIndex, overBalls]) => {
        const sortedBalls = [...overBalls].sort((a, b) => b.seq - a.seq);
        const totalRuns = sortedBalls.reduce(
          (sum, b) => sum + (b?.runs?.total ?? 0),
          0
        );
        const wickets = sortedBalls.filter((b) => b.isWicket).length;
        return {
          overIndex,
          overNumber: formatOverNumber(overIndex),
          totalRuns,
          wickets,
          balls: sortedBalls,
        };
      });
  }, [balls, selectedInnings]);

  function handleScroll(e) {
    setUserScrolledDown(e.currentTarget.scrollTop > 80);
  }

  function scrollToLatest() {
    if (containerRef.current) {
      containerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  if (loading) {
    return (
      <div
        className="flex h-full min-h-[240px] flex-col items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-[#111827] p-6 text-slate-400"
        aria-label="Loading ball-by-ball feed"
      >
        <Loader2 className="h-6 w-6 animate-spin text-emerald-400" aria-hidden="true" />
        <p className="text-sm">Loading ball-by-ball feed...</p>
      </div>
    );
  }

  if (groupedOvers.length === 0) {
    return (
      <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-slate-800 bg-[#111827] p-8 text-center">
        <p className="text-sm font-medium text-slate-200">
          No deliveries recorded for Innings {selectedInnings} yet.
        </p>
        <p className="mt-1 text-xs text-slate-400">
          New deliveries will appear here automatically as they are bowled.
        </p>
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col rounded-2xl border border-slate-800 bg-[#111827]">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <h2 className="truncate text-sm font-semibold text-white">
            Ball-by-Ball Commentary
          </h2>
          {liveScore && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold tabular-nums text-emerald-300">
              <span>
                {liveScore.runs ?? 0}/{liveScore.wickets ?? 0}
              </span>
              <span className="font-medium text-slate-300">
                ({liveScore.overs ?? '0.0'} ov)
              </span>
              <span className="hidden font-medium text-emerald-400 sm:inline">
                • CRR {formatRunRate(liveScore.runRate ?? 0)}
              </span>
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={scrollToLatest}
          tabIndex={userScrolledDown ? 0 : -1}
          aria-hidden={!userScrolledDown}
          className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 text-xs font-semibold text-emerald-300 transition-opacity hover:bg-emerald-500/30 ${
            userScrolledDown
              ? 'opacity-100'
              : 'pointer-events-none opacity-0'
          }`}
        >
          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Latest ball</span>
        </button>
      </div>

      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="feed-scrollbar max-h-[420px] min-h-0 flex-1 space-y-5 overflow-y-auto p-4 lg:max-h-none [overflow-anchor:auto]"
      >
        {groupedOvers.map((overGroup) => (
          <div key={overGroup.overIndex} className="space-y-2.5">
            <div className="sticky top-0 z-10 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/95 px-3 py-1.5 text-xs font-semibold backdrop-blur">
              <span className="text-emerald-300">
                End / Over {overGroup.overNumber}
              </span>
              <span className="tabular-nums text-slate-300">
                {overGroup.totalRuns} runs
                {overGroup.wickets > 0
                  ? ` • ${overGroup.wickets} ${overGroup.wickets === 1 ? 'wicket' : 'wickets'}`
                  : ''}
              </span>
            </div>

            <div className="space-y-2">
              {overGroup.balls.map((ball) => (
                <CommentaryItem key={ball.seq} ball={ball} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
