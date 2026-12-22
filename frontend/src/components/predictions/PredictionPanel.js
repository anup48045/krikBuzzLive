'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Target,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { submitPrediction } from '@/services/prediction.service';
import { formatOverNumber, getLatestInningsBalls } from '@/utils/formatOvers';

const BUCKETS = [
  { value: '0-5', label: '0 - 5 runs', hint: 'Quiet over' },
  { value: '6-10', label: '6 - 10 runs', hint: 'Steady scoring' },
  { value: '11+', label: '11+ runs', hint: 'Big over' },
];

function getBucketForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

function calculatePreviewPoints(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  if (predictedBucket === actualBucket) return 10;
  const order = ['0-5', '6-10', '11+'];
  const diff = Math.abs(order.indexOf(predictedBucket) - order.indexOf(actualBucket));
  return diff === 1 ? 3 : 0;
}

export default function PredictionPanel({
  matchId,
  balls = [],
  currentInnings = 1,
  onPredictionSubmitted,
}) {
  const { isAuthenticated } = useAuth();
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [predictionsByKey, setPredictionsByKey] = useState({});

  const inningsBalls = useMemo(
    () => getLatestInningsBalls(balls, currentInnings),
    [balls, currentInnings]
  );

  // Determine current active over and next predictable over
  const { currentOverIndex, currentOverStarted, nextOpenOverIndex } = useMemo(() => {
    if (inningsBalls.length === 0) {
      return {
        currentOverIndex: 0,
        currentOverStarted: false,
        nextOpenOverIndex: 0,
      };
    }

    const legalBalls = inningsBalls.filter((b) => b.isLegalDelivery).length;
    const activeOver = Math.floor(legalBalls / 6);
    const ballsInActiveOver = inningsBalls.filter((b) => b.over === activeOver);
    const started = ballsInActiveOver.length > 0;

    return {
      currentOverIndex: activeOver,
      currentOverStarted: started,
      nextOpenOverIndex: started ? activeOver + 1 : activeOver,
    };
  }, [inningsBalls]);

  const targetKey = `${currentInnings}:${nextOpenOverIndex}`;
  const existingForTarget = predictionsByKey[targetKey] || null;

  // Compute recent prediction history with live/scored status from balls
  const recentPredictions = useMemo(() => {
    return Object.values(predictionsByKey)
      .sort((a, b) => b.over - a.over)
      .slice(0, 4)
      .map((pred) => {
        const overBalls = balls.filter(
          (b) => (b.innings ?? 1) === pred.innings && b.over === pred.over
        );
        const legalCount = overBalls.filter((b) => b.isLegalDelivery).length;
        const isCompleted = legalCount >= 6;
        const actualRuns = overBalls.reduce(
          (sum, b) => sum + (b?.runs?.total ?? 0),
          0
        );
        const points = isCompleted
          ? calculatePreviewPoints(pred.bucket, actualRuns)
          : null;

        return {
          ...pred,
          isCompleted,
          actualRuns,
          points,
        };
      });
  }, [predictionsByKey, balls]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!isAuthenticated || submitting || existingForTarget) return;

    setError('');
    setSubmitting(true);

    try {
      const res = await submitPrediction(matchId, {
        innings: currentInnings,
        over: nextOpenOverIndex,
        bucket: selectedBucket,
      });

      const saved = res?.prediction || {
        id: `${targetKey}-${Date.now()}`,
        innings: currentInnings,
        over: nextOpenOverIndex,
        bucket: selectedBucket,
        status: 'pending',
      };

      setPredictionsByKey((prev) => ({
        ...prev,
        [targetKey]: saved,
      }));
      onPredictionSubmitted?.(saved);
    } catch (err) {
      if (err?.status === 409) {
        setError(
          err.message ||
          'Prediction is locked or already submitted for this over.'
        );
      } else {
        setError(err?.message || 'Failed to submit prediction.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="prediction-heading"
      className="feed-scrollbar flex h-full min-h-[268px] flex-col overflow-y-auto rounded-2xl border border-slate-800 bg-[#111827] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="h-5 w-5 text-emerald-400" aria-hidden="true" />
          <h2 id="prediction-heading" className="text-base font-bold text-white">
            Over Prediction
          </h2>
        </div>

        {existingForTarget ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Submitted</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open for Over {formatOverNumber(nextOpenOverIndex)}</span>
          </span>
        )}
      </div>

      <p className="mt-1.5 text-xs text-slate-400">
        Predict total runs in{' '}
        <strong className="text-slate-200">
          Innings {currentInnings}, Over {formatOverNumber(nextOpenOverIndex)}
        </strong>
        . Exact match = 10 pts, adjacent = 3 pts.
      </p>

      <div className="mt-3 flex min-h-[38px] items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-300">
        {currentOverStarted ? (
          <>
            <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>
              Over {formatOverNumber(currentOverIndex)} is in progress and locked.
              Predictions are open for Over {formatOverNumber(nextOpenOverIndex)}.
            </span>
          </>
        ) : (
          <>
            <Clock className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>
              Over {formatOverNumber(nextOpenOverIndex)} has not started yet —
              predictions are open now.
            </span>
          </>
        )}
      </div>

      {!isAuthenticated ? (
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-center">
          <p className="text-sm text-slate-300">
            Log in as a fan to submit over predictions and earn leaderboard points.
          </p>
          <Link
            href="/login"
            className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Log in to Predict
          </Link>
        </div>
      ) : existingForTarget ? (
        <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <p className="text-sm font-semibold text-emerald-200">
            Prediction locked in: {existingForTarget.bucket} runs
          </p>
          <p className="mt-1 text-xs text-emerald-300/80">
            For Over {formatOverNumber(existingForTarget.over)} • Points will be
            awarded automatically when the over completes.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 flex flex-1 flex-col gap-3">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <fieldset>
            <legend className="sr-only">Select predicted runs bucket</legend>
            <div className="grid grid-cols-3 gap-2">
              {BUCKETS.map((b) => {
                const active = selectedBucket === b.value;
                return (
                  <button
                    key={b.value}
                    type="button"
                    onClick={() => setSelectedBucket(b.value)}
                    aria-pressed={active}
                    className={`flex min-h-[56px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-colors ${active
                      ? 'border-emerald-400 bg-emerald-500/20 text-white'
                      : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-600 hover:bg-slate-800'
                      }`}
                  >
                    <span className="text-sm font-bold tabular-nums">{b.value}</span>
                    <span className="text-[11px] text-slate-400">{b.hint}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={submitting}
            className="mt-auto inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Submitting...</span>
              </>
            ) : (
              <span>
                Submit Prediction for Over {formatOverNumber(nextOpenOverIndex)}
              </span>
            )}
          </button>
        </form>
      )}

      {recentPredictions.length > 0 && (
        <div className="mt-5 border-t border-slate-800 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Your Recent Predictions
          </h3>
          <ul className="mt-2 space-y-2">
            {recentPredictions.map((item) => (
              <li
                key={`${item.innings}:${item.over}`}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs"
              >
                <span className="text-slate-300">
                  Over {formatOverNumber(item.over)} •{' '}
                  <strong className="text-white">{item.bucket}</strong>
                </span>
                {item.isCompleted ? (
                  <span className="font-semibold text-emerald-300 tabular-nums">
                    Scored: {item.actualRuns} runs (+{item.points} pts)
                  </span>
                ) : (
                  <span className="text-amber-300">Pending</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
