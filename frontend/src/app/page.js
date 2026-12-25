'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Radio,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import { WS_BASE_URL } from '@/services/api';
import { getMatches } from '@/services/match.service';
import { formatRunRate } from '@/utils/formatScore';

function MatchStatusBadge({ status }) {
  const normalized = (status || 'live').toLowerCase();
  if (normalized === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-400" aria-hidden="true" />
        LIVE
      </span>
    );
  }
  if (normalized === 'completed') {
    return (
      <span className="inline-flex items-center rounded-full border border-slate-600 bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-300">
        COMPLETED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
      UPCOMING
    </span>
  );
}

export default function HomePage() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const socketsRef = useRef(new Map());

  const loadMatches = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const list = await getMatches();
      setMatches(list);
    } catch (err) {
      if (!silent) {
        setError(err?.message || 'Unable to load matches.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
    const interval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        loadMatches({ silent: true });
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [loadMatches]);

  // Subscribe to live WebSocket updates for each live match so scores update in real time
  const liveMatchKeys = matches
    .filter((m) => (m.status || 'live').toLowerCase() === 'live')
    .map((m) => `${m.id || m.matchKey}:${m.lastSeq ?? 0}`)
    .join(',');

  useEffect(() => {
    const activeMap = socketsRef.current;
    const liveMatches = matches.filter(
      (m) => (m.status || 'live').toLowerCase() === 'live'
    );
    const desiredIds = new Set(liveMatches.map((m) => m.id || m.matchKey));

    // Close sockets for matches no longer live
    for (const [id, ws] of activeMap.entries()) {
      if (!desiredIds.has(id)) {
        try {
          ws.close();
        } catch {
          // ignore
        }
        activeMap.delete(id);
      }
    }

    // Open sockets for newly discovered live matches
    for (const m of liveMatches) {
      const id = m.id || m.matchKey;
      if (!id || activeMap.has(id)) continue;

      const since = Number.isInteger(m.lastSeq) && m.lastSeq >= 0 ? m.lastSeq : 0;
      let ws;
      try {
        ws = new WebSocket(
          `${WS_BASE_URL}/ws?matchId=${encodeURIComponent(id)}&since=${since}`
        );
      } catch {
        continue;
      }

      ws.onmessage = (event) => {
        let payload;
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!payload) return;

        if (payload.type === 'ball' && payload.score) {
          setMatches((prev) =>
            prev.map((item) =>
              (item.id || item.matchKey) === id
                ? {
                  ...item,
                  lastSeq: payload.seq ?? item.lastSeq,
                  currentInnings: payload.innings ?? item.currentInnings,
                  target:
                    payload.target !== undefined ? payload.target : item.target,
                  score: payload.score,
                }
                : item
            )
          );
        } else if (payload.type === 'match_reset' && payload.score) {
          setMatches((prev) =>
            prev.map((item) =>
              (item.id || item.matchKey) === id
                ? {
                  ...item,
                  currentInnings: payload.currentInnings ?? item.currentInnings,
                  battingTeam: payload.battingTeam ?? item.battingTeam,
                  bowlingTeam: payload.bowlingTeam ?? item.bowlingTeam,
                  target:
                    payload.target !== undefined ? payload.target : item.target,
                  score: payload.score,
                }
                : item
            )
          );
        }
      };

      ws.onclose = () => {
        if (activeMap.get(id) === ws) {
          activeMap.delete(id);
        }
      };

      activeMap.set(id, ws);
    }
  }, [liveMatchKeys, matches]);

  useEffect(() => {
    const activeMap = socketsRef.current;
    return () => {
      for (const ws of activeMap.values()) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
      activeMap.clear();
    };
  }, []);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800/90 bg-[#1c1e22]/85 p-5 backdrop-blur-sm sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              <span>REAL-TIME CRICKET EXPERIENCE</span>
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Every Run. Every Wicket. Every Moment.
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
              Experience cricket beyond the scoreboard. Stay updated with live match action, predict upcoming overs, compete with fellow fans and get AI-powered insights into the game.
            </p>
          </div>
          <Link
            href="/match/demo"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-400"
          >
            <span>Open Live Match</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section aria-labelledby="matches-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="matches-heading" className="text-lg font-semibold text-white">
            Available Matches
          </h2>
          <button
            type="button"
            onClick={loadMatches}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>

        {loading && (
          <div className="grid gap-4 sm:grid-cols-2" aria-label="Loading matches">
            {[1, 2].map((item) => (
              <div
                key={item}
                className="h-44 animate-pulse rounded-2xl border border-slate-800 bg-[#1c1e22] p-5"
              >
                <div className="h-4 w-24 rounded bg-slate-800" />
                <div className="mt-4 h-6 w-48 rounded bg-slate-800" />
                <div className="mt-6 h-8 w-32 rounded bg-slate-800" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-5 text-sm text-rose-200"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
              <div className="space-y-3">
                <div>
                  <h3 className="font-semibold text-white">Could not load matches</h3>
                  <p className="mt-1 text-rose-200/90">{error}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={loadMatches}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                  <Link
                    href="/match/demo"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                  >
                    <span>Try Demo Match directly</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {!loading && !error && matches.length === 0 && (
          <div className="rounded-2xl border border-slate-800 bg-[#1c1e22] p-8 text-center">
            <p className="text-base font-medium text-slate-200">
              No matches are currently listed.
            </p>
            <p className="mt-1 text-sm text-slate-400">
              You can still open the demo match centre directly.
            </p>
            <Link
              href="/match/demo"
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400"
            >
              <span>Go to Demo Match</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        )}

        {!loading && !error && matches.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {matches.map((match) => {
              const id = match.id || match.matchKey || 'demo';
              const score = match.score || match.currentScore || {};
              const runs = score.runs ?? 0;
              const wickets = score.wickets ?? 0;
              const overs = score.overs ?? '0.0';
              const runRate = formatRunRate(score.runRate ?? 0);

              return (
                <article
                  key={id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#1c1e22] p-5 transition-colors hover:border-slate-700"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <MatchStatusBadge status={match.status} />
                      <span className="text-xs font-mono text-slate-400">
                        ID: {id}
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-white">
                      {match.title || 'Live Match'}
                    </h3>
                    {(match.teamA?.name || match.teamB?.name) && (
                      <p className="mt-0.5 text-sm text-slate-400">
                        {match.teamA?.name || 'Team A'} vs{' '}
                        {match.teamB?.name || 'Team B'}
                      </p>
                    )}

                    <div className="mt-4 flex items-baseline gap-3 tabular-nums">
                      <span className="text-3xl font-extrabold text-white">
                        {runs}/{wickets}
                      </span>
                      <span className="text-sm font-medium text-slate-300">
                        ({overs} ov)
                      </span>
                      <span className="text-xs font-medium text-sky-400">
                        RR {runRate}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-800/80 pt-4">
                    <Link
                      href={`/match/${encodeURIComponent(id)}`}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-400"
                    >
                      <span>Watch Live</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/leaderboard/${encodeURIComponent(id)}`}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700"
                    >
                      <Trophy className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                      <span>Leaderboard</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
