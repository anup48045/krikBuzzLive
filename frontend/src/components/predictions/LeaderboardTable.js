'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, Trophy } from 'lucide-react';
import { getLeaderboard } from '@/services/prediction.service';

export default function LeaderboardTable({ matchId, refreshTrigger = 0 }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchLeaderboard = useCallback(async () => {
    if (!matchId) return;
    setError('');
    try {
      const list = await getLeaderboard(matchId);
      setEntries(list);
    } catch (err) {
      setError(err?.message || 'Unable to load leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    setLoading(true);
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  useEffect(() => {
    if (refreshTrigger > 0) {
      fetchLeaderboard();
    }
  }, [refreshTrigger, fetchLeaderboard]);

  return (
    <section
      aria-labelledby="leaderboard-heading"
      className="flex h-full flex-col rounded-2xl border border-slate-800 bg-[#111827] p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-amber-400" aria-hidden="true" />
          <h2 id="leaderboard-heading" className="text-base font-bold text-white">
            Prediction Leaderboard
          </h2>
        </div>

        <button
          type="button"
          onClick={fetchLeaderboard}
          disabled={loading}
          aria-label="Refresh leaderboard"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      {loading && entries.length === 0 && (
        <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-amber-400" aria-hidden="true" />
          <p className="text-xs">Loading rankings...</p>
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <div className="space-y-2">
              <p>{error}</p>
              <button
                type="button"
                onClick={fetchLeaderboard}
                className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-center">
          <p className="text-sm font-medium text-slate-200">
            No scored predictions yet.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Submit an over prediction to appear on the leaderboard once the over completes.
          </p>
        </div>
      )}

      {entries.length > 0 && (
        <div className="feed-scrollbar mt-4 min-h-0 flex-1 overflow-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                <th scope="col" className="py-2 pr-2">
                  Rank
                </th>
                <th scope="col" className="py-2 px-2">
                  Fan
                </th>
                <th scope="col" className="py-2 px-2 text-right">
                  Exact
                </th>
                <th scope="col" className="py-2 pl-2 text-right">
                  Points
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {entries.map((row, idx) => (
                <tr key={row.userId || idx} className="hover:bg-slate-800/40">
                  <td className="py-2.5 pr-2 font-bold tabular-nums text-slate-300">
                    #{row.rank ?? idx + 1}
                  </td>
                  <td className="max-w-[150px] truncate py-2.5 px-2 font-medium text-white">
                    {row.name || 'Fan'}
                  </td>
                  <td className="py-2.5 px-2 text-right tabular-nums text-slate-300">
                    {row.correctPredictions ?? 0}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-bold tabular-nums text-emerald-400">
                    {row.points ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
