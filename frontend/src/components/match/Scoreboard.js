'use client';

import { Bell, BellOff } from 'lucide-react';
import ConnectionStatus from '@/components/layout/ConnectionStatus';
import { formatRunRate } from '@/utils/formatScore';

export default function Scoreboard({
  match,
  matchId,
  liveScore,
  currentInnings,
  latestBall,
  connectionState,
  notificationsSupported = false,
  wicketAlertsEnabled = false,
  onToggleWicketAlerts,
}) {
  const title = match?.title || `Match ${matchId}`;
  const teamA = match?.teamA?.shortName || match?.teamA?.name || 'Team A';
  const teamB = match?.teamB?.shortName || match?.teamB?.name || 'Team B';
  const battingTeam = match?.battingTeam || teamA;
  const bowlingTeam = match?.bowlingTeam || teamB;
  const status = (match?.status || 'live').toUpperCase();

  const runs = liveScore?.runs ?? 0;
  const wickets = liveScore?.wickets ?? 0;
  const overs = liveScore?.overs ?? '0.0';
  const legalBalls = liveScore?.legalBalls ?? 0;
  const runRate = formatRunRate(liveScore?.runRate ?? 0);
  const target = match?.target ?? null;
  const runsNeeded =
    currentInnings === 2 && typeof target === 'number'
      ? Math.max(0, target - runs)
      : null;
  const ballsRemaining = Math.max(0, 120 - legalBalls);

  return (
    <section
      aria-labelledby="scoreboard-heading"
      className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#1c1e22] to-[#162033] p-4 shadow-lg sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-slate-300">
            {status}
          </span>
          <span className="text-xs font-medium text-slate-400">
            Innings {currentInnings}
          </span>
          {currentInnings === 2 && typeof target === 'number' && (
            <span className="rounded-md border border-indigo-500/40 bg-indigo-500/15 px-2 py-0.5 text-xs font-bold tabular-nums text-indigo-300">
              Target: {target}
              {runsNeeded > 0
                ? ` • Need ${runsNeeded} off ${ballsRemaining} balls`
                : ' • Target achieved!'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {notificationsSupported && (
            <button
              type="button"
              onClick={onToggleWicketAlerts}
              aria-pressed={wicketAlertsEnabled}
              aria-label={
                wicketAlertsEnabled
                  ? 'Disable wicket push notifications'
                  : 'Enable wicket push notifications'
              }
              title={
                wicketAlertsEnabled
                  ? 'Wicket notifications: On'
                  : 'Enable wicket notifications'
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                wicketAlertsEnabled
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              {wicketAlertsEnabled ? (
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {wicketAlertsEnabled ? 'Wicket Alerts On' : 'Wicket Alerts'}
              </span>
            </button>
          )}
          <ConnectionStatus state={connectionState} />
        </div>
      </div>

      <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1
            id="scoreboard-heading"
            className="text-lg font-bold tracking-tight text-white sm:text-xl"
          >
            {title}
          </h1>
          <p className="mt-0.5 text-sm text-slate-300">
            <span className="font-semibold text-white">{battingTeam}</span>{' '}
            <span className="text-slate-400">vs</span>{' '}
            <span>{bowlingTeam}</span>
          </p>
        </div>

        {/* Fixed-width / tabular-nums score block prevents layout jumps on live updates */}
        <div className="flex items-baseline gap-3 tabular-nums">
          <div className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            {runs}/{wickets}
          </div>
          <div className="flex flex-col text-sm">
            <span className="font-semibold text-slate-200">{overs} ov</span>
            <span className="text-xs font-medium text-sky-400">
              CRR {runRate}
            </span>
          </div>
        </div>
      </div>

      {/* Screen-reader announcement for significant events (wickets or overs) */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {latestBall?.isWicket
          ? `Wicket! Score is ${runs} for ${wickets} in ${overs} overs.`
          : latestBall?.ballInOver === 6 && latestBall?.isLegalDelivery
          ? `End of over. Score is ${runs} for ${wickets} in ${overs} overs.`
          : ''}
      </div>

      {(latestBall?.batterName || latestBall?.bowlerName) && (
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-800 pt-3 text-xs sm:flex sm:items-center sm:gap-6">
          {latestBall?.batterName && (
            <div className="truncate text-slate-300">
              <span className="text-slate-400">Batter: </span>
              <span className="font-semibold text-white">
                {latestBall.batterName}
              </span>
            </div>
          )}
          {latestBall?.bowlerName && (
            <div className="truncate text-slate-300">
              <span className="text-slate-400">Bowler: </span>
              <span className="font-semibold text-white">
                {latestBall.bowlerName}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
