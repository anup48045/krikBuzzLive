'use client';

import { use, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  MessageSquare,
  Radio,
  RefreshCw,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { useMatchSocket } from '@/hooks/useMatchSocket';
import Scoreboard from '@/components/match/Scoreboard';
import InningsTabs from '@/components/match/InningsTabs';
import OverSummary from '@/components/match/OverSummary';
import BallFeed from '@/components/match/BallFeed';
import PredictionPanel from '@/components/predictions/PredictionPanel';
import LeaderboardTable from '@/components/predictions/LeaderboardTable';
import ChatPanel from '@/components/chat/ChatPanel';
import AskMatchPanel from '@/components/ask/AskMatchPanel';

const MOBILE_TABS = [
  { id: 'feed', label: 'Feed', Icon: Radio },
  { id: 'predict', label: 'Predict', Icon: Target },
  { id: 'chat', label: 'Chat', Icon: MessageSquare },
  { id: 'ask', label: 'Ask AI', Icon: Sparkles },
  { id: 'leaders', label: 'Leaders', Icon: Trophy },
];

export default function MatchPage({ params }) {
  const resolvedParams = use(params);
  const matchId = resolvedParams?.id || 'demo';

  const {
    match,
    balls,
    chatMessages,
    connectionState,
    loading,
    error,
    usingOfflineCache,
    liveScore,
    currentInnings,
    completedOversCount,
    lastScoredSeq,
    notificationsSupported,
    wicketAlertsEnabled,
    toggleWicketAlerts,
    retryBootstrap,
    addApprovedChatMessage,
    updateChatMessageLocal,
    removeChatMessageLocal,
    clearChatMessagesLocal,
  } = useMatchSocket(matchId);

  const [mobileTab, setMobileTab] = useState('feed');
  const [desktopRightTab, setDesktopRightTab] = useState('predict');
  const [selectedInnings, setSelectedInnings] = useState(null);

  const inningsList = useMemo(() => {
    const set = new Set([1]);
    for (const ball of balls) {
      if (ball?.innings) set.add(ball.innings);
    }
    if (currentInnings) set.add(currentInnings);
    return Array.from(set).sort((a, b) => a - b);
  }, [balls, currentInnings]);

  const activeInnings = selectedInnings ?? currentInnings ?? 1;
  const latestBall = balls.length > 0 ? balls[balls.length - 1] : null;
  const leaderboardRefreshTrigger = completedOversCount + lastScoredSeq;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <Link href="/" className="hover:text-white">
            Matches
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-mono text-slate-200">{matchId}</span>
        </div>
        <Link
          href={`/leaderboard/${encodeURIComponent(matchId)}`}
          className="inline-flex items-center gap-1 font-medium text-indigo-300 hover:text-indigo-200"
        >
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Full Leaderboard</span>
        </Link>
      </div>

      {usingOfflineCache && (
        <div
          role="status"
          className="rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-4 py-2.5 text-xs text-indigo-200"
        >
          Offline mode — displaying your last saved scorecard and ball feed. Live updates will resume when you reconnect.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
            <div>
              <p className="font-semibold text-white">
                Connection issue loading match
              </p>
              <p className="text-xs text-rose-200/90">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={retryBootstrap}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <Scoreboard
        match={match}
        matchId={matchId}
        liveScore={liveScore}
        currentInnings={currentInnings}
        latestBall={latestBall}
        connectionState={connectionState}
        notificationsSupported={notificationsSupported}
        wicketAlertsEnabled={wicketAlertsEnabled}
        onToggleWicketAlerts={toggleWicketAlerts}
      />

      <OverSummary balls={balls} currentInnings={activeInnings} />

      {/* Mobile compact tab bar */}
      <div
        role="tablist"
        aria-label="Match sections"
        className="grid grid-cols-5 gap-1 rounded-xl border border-slate-800 bg-[#1c1e22] p-1 lg:hidden"
      >
        {MOBILE_TABS.map((tab) => {
          const active = mobileTab === tab.id;
          const { Icon } = tab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMobileTab(tab.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-semibold transition-colors ${active
                ? 'bg-sky-500 text-white'
                : 'text-slate-300 hover:bg-slate-800'
                }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop 2-column equal-height layout; mobile shows active tab */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
        <div
          className={`flex flex-col gap-4 lg:col-span-7 lg:h-[540px] ${mobileTab === 'feed' ? 'flex' : 'hidden lg:flex'
            }`}
        >
          <InningsTabs
            inningsList={inningsList}
            selectedInnings={activeInnings}
            onSelectInnings={setSelectedInnings}
          />
          <div className="min-h-0 flex-1">
            <BallFeed
              balls={balls}
              selectedInnings={activeInnings}
              loading={loading}
              liveScore={liveScore}
            />
          </div>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5 lg:h-[540px]">
          {/* Desktop right-panel tab bar keeps the page compact so only BallFeed scrolls */}
          <div
            role="tablist"
            aria-label="Match tools"
            className="hidden shrink-0 grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-[#1c1e22] p-1 lg:grid"
          >
            {MOBILE_TABS.filter((t) => t.id !== 'feed').map((tab) => {
              const active = desktopRightTab === tab.id;
              const { Icon } = tab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setDesktopRightTab(tab.id)}
                  className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${active
                    ? 'bg-sky-500 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                    }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div
            className={`min-h-0 flex-1 ${mobileTab === 'predict'
              ? 'block'
              : desktopRightTab === 'predict'
                ? 'hidden lg:block'
                : 'hidden'
              }`}
          >
            <PredictionPanel
              matchId={matchId}
              balls={balls}
              currentInnings={currentInnings}
            />
          </div>

          <div
            className={`min-h-0 flex-1 ${mobileTab === 'chat'
              ? 'block'
              : desktopRightTab === 'chat'
                ? 'hidden lg:block'
                : 'hidden'
              }`}
          >
            <ChatPanel
              matchId={matchId}
              messages={chatMessages}
              onApprovedMessage={addApprovedChatMessage}
              onUpdatedMessage={updateChatMessageLocal}
              onDeletedMessage={removeChatMessageLocal}
              onClearedChat={clearChatMessagesLocal}
            />
          </div>

          <div
            className={`min-h-0 flex-1 ${mobileTab === 'ask'
              ? 'block'
              : desktopRightTab === 'ask'
                ? 'hidden lg:block'
                : 'hidden'
              }`}
          >
            <AskMatchPanel matchId={matchId} />
          </div>

          <div
            className={`min-h-0 flex-1 ${mobileTab === 'leaders'
              ? 'block'
              : desktopRightTab === 'leaders'
                ? 'hidden lg:block'
                : 'hidden'
              }`}
          >
            <LeaderboardTable
              matchId={matchId}
              refreshTrigger={leaderboardRefreshTrigger}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
