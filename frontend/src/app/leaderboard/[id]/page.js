'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import LeaderboardTable from '@/components/predictions/LeaderboardTable';

export default function LeaderboardPage({ params }) {
  const resolvedParams = use(params);
  const matchId = resolvedParams?.id || 'demo';

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Match Leaderboard
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Live prediction rankings for match{' '}
            <span className="font-mono text-slate-200">{matchId}</span>
          </p>
        </div>
        <Link
          href={`/match/${encodeURIComponent(matchId)}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Match</span>
        </Link>
      </div>

      <LeaderboardTable matchId={matchId} />
    </div>
  );
}
