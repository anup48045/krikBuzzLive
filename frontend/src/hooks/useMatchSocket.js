'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WS_BASE_URL } from '@/services/api';
import { getMatchBalls, getMatches } from '@/services/match.service';
import { getChatMessages } from '@/services/chat.service';
import {
  appendChatMessageIdempotent,
  applyCommentaryToBalls,
  mergeBallsIdempotent,
} from '@/store/matchStore';
import { computeScoreFromBalls } from '@/utils/formatScore';

const MAX_BACKOFF_MS = 30000;
const OFFLINE_CACHE_PREFIX = 'krikbuzz_offline_match_v1_';
const WICKET_ALERTS_KEY = 'krikbuzz_wicket_alerts_v1';

function readOfflineSnapshot(matchId) {
  if (typeof window === 'undefined' || !matchId) return null;
  try {
    const raw = window.localStorage.getItem(`${OFFLINE_CACHE_PREFIX}${matchId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeOfflineSnapshot(matchId, data) {
  if (typeof window === 'undefined' || !matchId) return;
  try {
    window.localStorage.setItem(
      `${OFFLINE_CACHE_PREFIX}${matchId}`,
      JSON.stringify({
        match: data.match,
        balls: Array.isArray(data.balls) ? data.balls.slice(-150) : [],
        savedAt: Date.now(),
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

async function notifyWicket(ball, matchTitle) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const title = `WICKET! ${matchTitle || 'Live Match'}`;
  const scoreText = ball?.score
    ? ` — ${ball.score.runs}/${ball.score.wickets} (${ball.score.overs} ov)`
    : '';
  const mode = ball?.wicketType ? ` (${ball.wicketType})` : '';
  const body = `${ball?.bowlerName || 'Bowler'} dismisses ${
    ball?.batterName || 'Batter'
  }${mode}${scoreText}`;

  const options = {
    body,
    icon: '/images/krikBuzzIcon.png',
    badge: '/images/krikBuzzIcon.png',
    tag: `wicket-${ball.seq}`,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, options);
        return;
      }
    }
    new Notification(title, options);
  } catch {
    // ignore notification errors in restricted contexts
  }
}

/**
 * Connects to a match via REST bootstrap + WebSocket with sequence-based replay,
 * gap recovery, exponential backoff with jitter, and Live/Reconnecting/Offline status.
 */
export function useMatchSocket(matchId) {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [connectionState, setConnectionState] = useState('reconnecting'); // 'live' | 'reconnecting' | 'offline'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [usingOfflineCache, setUsingOfflineCache] = useState(false);
  const [lastScoredSeq, setLastScoredSeq] = useState(0);
  const [notificationsSupported, setNotificationsSupported] = useState(false);
  const [wicketAlertsEnabled, setWicketAlertsEnabled] = useState(false);

  const lastSeqRef = useRef(0);
  const lastNotifiedSeqRef = useRef(0);
  const wicketAlertsRef = useRef(false);
  const matchTitleRef = useRef('');
  const socketRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const attemptRef = useRef(0);
  const reconcilingRef = useRef(false);
  const unmountedRef = useRef(false);
  const sessionTokenRef = useRef(0);

  const reconcileGap = useCallback(
    async (fromSeq) => {
      if (reconcilingRef.current || !matchId) return;
      reconcilingRef.current = true;
      try {
        const missed = await getMatchBalls(matchId, fromSeq);
        if (unmountedRef.current || !Array.isArray(missed) || missed.length === 0) return;
        setBalls((prev) => {
          const merged = mergeBallsIdempotent(prev, missed);
          const highest = merged.length > 0 ? merged[merged.length - 1].seq : lastSeqRef.current;
          if (highest > lastSeqRef.current) {
            lastSeqRef.current = highest;
          }
          return merged;
        });
      } catch {
        // Gap recovery will be retried on next reconnect or event if needed
      } finally {
        reconcilingRef.current = false;
      }
    },
    [matchId]
  );

  const connectSocket = useCallback((token = sessionTokenRef.current) => {
    if (!matchId || unmountedRef.current || token !== sessionTokenRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setConnectionState('offline');
      return;
    }

    if (socketRef.current) {
      try {
        socketRef.current.close();
      } catch {
        // ignore
      }
    }

    setConnectionState('reconnecting');

    const wsUrl = `${WS_BASE_URL}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeqRef.current}`;
    let ws;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      setConnectionState('offline');
      return;
    }
    socketRef.current = ws;

    ws.onopen = () => {
      if (unmountedRef.current || token !== sessionTokenRef.current) {
        try {
          ws.close();
        } catch {
          // ignore
        }
        return;
      }
      attemptRef.current = 0;
      setConnectionState('live');
    };

    ws.onmessage = (event) => {
      if (unmountedRef.current || token !== sessionTokenRef.current) return;
      let payload;
      try {
        payload = JSON.parse(event.data);
      } catch {
        return;
      }

      if (!payload || !payload.type) return;

      if (payload.type === 'ball') {
        const incomingSeq = payload.seq;
        if (typeof incomingSeq !== 'number') return;

        // Ignore duplicate events
        if (incomingSeq <= lastSeqRef.current) {
          return;
        }

        // Detect sequence gap (next expected is lastSeq + 1)
        const expectedSeq = lastSeqRef.current + 1;
        if (lastSeqRef.current > 0 && incomingSeq > expectedSeq) {
          reconcileGap(lastSeqRef.current);
        }

        setBalls((prev) => mergeBallsIdempotent(prev, [payload]));
        setUsingOfflineCache(false);
        if (payload.score) {
          setMatch((prev) =>
            prev
              ? {
                  ...prev,
                  currentInnings: payload.innings ?? prev.currentInnings,
                  target: payload.target !== undefined ? payload.target : prev.target,
                  score: payload.score,
                }
              : prev
          );
        }
        if (
          payload.isWicket &&
          wicketAlertsRef.current &&
          incomingSeq > lastNotifiedSeqRef.current
        ) {
          lastNotifiedSeqRef.current = incomingSeq;
          notifyWicket(payload, matchTitleRef.current);
        }
        // Update lastSeq only after processing the ball
        lastSeqRef.current = Math.max(lastSeqRef.current, incomingSeq);
        return;
      }

      if (payload.type === 'match_reset') {
        if (payload.isNewMatchCycle) {
          setBalls([]);
        }
        setMatch((prev) =>
          prev
            ? {
                ...prev,
                currentInnings: payload.currentInnings ?? 1,
                battingTeam: payload.battingTeam ?? prev.battingTeam,
                bowlingTeam: payload.bowlingTeam ?? prev.bowlingTeam,
                target: payload.target !== undefined ? payload.target : prev.target,
                score: payload.score ?? {
                  runs: 0,
                  wickets: 0,
                  legalBalls: 0,
                  overs: '0.0',
                  runRate: 0,
                },
              }
            : prev
        );
        return;
      }

      if (payload.type === 'commentary') {
        setBalls((prev) => applyCommentaryToBalls(prev, payload.seq, payload.commentary));
        return;
      }

      if (payload.type === 'chat' && payload.message) {
        setChatMessages((prev) => appendChatMessageIdempotent(prev, payload.message));
        return;
      }

      if (payload.type === 'chat_updated' && payload.message) {
        setChatMessages((prev) =>
          prev.map((m) => (m.id === payload.message.id ? payload.message : m))
        );
        return;
      }

      if (payload.type === 'chat_deleted' && payload.messageId) {
        setChatMessages((prev) => prev.filter((m) => m.id !== payload.messageId));
        return;
      }

      if (payload.type === 'chat_cleared') {
        setChatMessages([]);
        return;
      }

      if (payload.type === 'prediction_scored' || payload.type === 'leaderboard_update') {
        setLastScoredSeq((n) => n + 1);
      }
    };

    ws.onclose = () => {
      if (unmountedRef.current || token !== sessionTokenRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setConnectionState('offline');
        return;
      }

      setConnectionState('reconnecting');
      const attempt = attemptRef.current;
      attemptRef.current = attempt + 1;
      const baseDelay = Math.min(MAX_BACKOFF_MS, 1000 * Math.pow(2, attempt));
      const jitter = Math.floor(Math.random() * 500);

      reconnectTimerRef.current = setTimeout(() => {
        connectSocket();
      }, baseDelay + jitter);
    };

    ws.onerror = () => {
      // onclose will handle scheduling reconnect
    };
  }, [matchId, reconcileGap]);

  const bootstrap = useCallback(async () => {
    if (!matchId) return;
    const token = ++sessionTokenRef.current;
    setLoading(true);
    setError(null);

    try {
      const [matchesList, initialBalls, initialChat] = await Promise.all([
        getMatches(),
        getMatchBalls(matchId, 0),
        getChatMessages(matchId).catch(() => []),
      ]);

      if (unmountedRef.current || token !== sessionTokenRef.current) return;

      const foundMatch =
        matchesList.find((m) => m.id === matchId || m.matchKey === matchId) || null;
      setMatch(foundMatch);

      const sorted = mergeBallsIdempotent([], initialBalls);
      setBalls(sorted);
      setChatMessages(Array.isArray(initialChat) ? initialChat : []);
      setUsingOfflineCache(false);

      if (sorted.length > 0) {
        lastSeqRef.current = sorted[sorted.length - 1].seq;
        lastNotifiedSeqRef.current = sorted[sorted.length - 1].seq;
      } else {
        lastSeqRef.current = 0;
        lastNotifiedSeqRef.current = 0;
      }

      setLoading(false);
      connectSocket(token);
    } catch (err) {
      if (unmountedRef.current || token !== sessionTokenRef.current) return;
      const cached = readOfflineSnapshot(matchId);
      if (cached && (cached.match || (cached.balls && cached.balls.length > 0))) {
        setMatch(cached.match || null);
        setBalls(cached.balls || []);
        setUsingOfflineCache(true);
        setError(null);
      } else {
        setError(err?.message || 'Failed to load match data.');
      }
      setLoading(false);
      setConnectionState(
        typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'reconnecting'
      );
    }
  }, [matchId, connectSocket]);

  useEffect(() => {
    unmountedRef.current = false;
    lastSeqRef.current = 0;
    bootstrap();

    const handleOnline = () => {
      attemptRef.current = 0;
      connectSocket();
    };
    const handleOffline = () => {
      setConnectionState('offline');
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unmountedRef.current = true;
      sessionTokenRef.current += 1;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (socketRef.current) {
        try {
          socketRef.current.close();
        } catch {
          // ignore
        }
      }
    };
  }, [bootstrap, connectSocket]);

  // Sync offline scorecard cache whenever match or balls update
  useEffect(() => {
    matchTitleRef.current = match?.title || matchId;
    if (match || balls.length > 0) {
      writeOfflineSnapshot(matchId, { match, balls });
    }
  }, [matchId, match, balls]);

  // Initialize wicket push notification state on client
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    setNotificationsSupported(true);
    const saved = window.localStorage.getItem(WICKET_ALERTS_KEY) === 'true';
    const enabled = saved && Notification.permission === 'granted';
    setWicketAlertsEnabled(enabled);
    wicketAlertsRef.current = enabled;
  }, []);

  const toggleWicketAlerts = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;

    if (wicketAlertsEnabled) {
      setWicketAlertsEnabled(false);
      wicketAlertsRef.current = false;
      window.localStorage.setItem(WICKET_ALERTS_KEY, 'false');
      return;
    }

    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }

    if (permission === 'granted') {
      setWicketAlertsEnabled(true);
      wicketAlertsRef.current = true;
      window.localStorage.setItem(WICKET_ALERTS_KEY, 'true');
    }
  }, [wicketAlertsEnabled]);

  const addApprovedChatMessage = useCallback((message) => {
    setChatMessages((prev) => appendChatMessageIdempotent(prev, message));
  }, []);

  const updateChatMessageLocal = useCallback((message) => {
    if (!message?.id) return;
    setChatMessages((prev) =>
      prev.map((m) => (m.id === message.id ? message : m))
    );
  }, []);

  const removeChatMessageLocal = useCallback((messageId) => {
    setChatMessages((prev) => prev.filter((m) => m.id !== messageId));
  }, []);

  const clearChatMessagesLocal = useCallback(() => {
    setChatMessages([]);
  }, []);

  const currentInnings = useMemo(() => {
    if (match?.currentInnings) {
      return match.currentInnings;
    }
    if (balls.length > 0) {
      return balls[balls.length - 1].innings || 1;
    }
    return 1;
  }, [balls, match]);

  const effectiveMatch = useMemo(() => {
    if (!match) return null;
    if (currentInnings === 2 && (match.target === null || match.target === undefined)) {
      const inn1Balls = balls.filter((b) => (b.innings ?? 1) === 1);
      if (inn1Balls.length > 0) {
        const inn1Runs = computeScoreFromBalls(inn1Balls, 1).runs;
        return { ...match, target: inn1Runs + 1 };
      }
    }
    return match;
  }, [match, balls, currentInnings]);

  const liveScore = useMemo(() => {
    if (match?.score) {
      return {
        runs: match.score.runs ?? 0,
        wickets: match.score.wickets ?? 0,
        overs: match.score.overs ?? '0.0',
        runRate: match.score.runRate ?? 0,
        legalBalls: match.score.legalBalls ?? 0,
      };
    }
    if (match?.currentScore) {
      return match.currentScore;
    }
    if (balls.length > 0) {
      return computeScoreFromBalls(balls, currentInnings);
    }
    return { runs: 0, wickets: 0, overs: '0.0', runRate: 0, legalBalls: 0 };
  }, [balls, currentInnings, match]);

  // Detect over completion to trigger leaderboard refresh
  const completedOversCount = useMemo(() => {
    return Math.floor((liveScore.legalBalls || 0) / 6);
  }, [liveScore.legalBalls]);

  return {
    match: effectiveMatch,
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
    retryBootstrap: bootstrap,
    addApprovedChatMessage,
    updateChatMessageLocal,
    removeChatMessageLocal,
    clearChatMessagesLocal,
  };
}
