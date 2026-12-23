'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Database, Loader2, Send, Sparkles } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { askMatch } from '@/services/match.service';

const SAMPLE_QUESTIONS = [
  'Who is the top scorer?',
  'What is the current run rate?',
  'How many wickets have fallen?',
];

export default function AskMatchPanel({ matchId }) {
  const { isAuthenticated } = useAuth();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);

  async function submitQuestion(qText) {
    const trimmed = qText.trim();
    if (!trimmed || loading || !isAuthenticated) return;

    setError('');
    setLoading(true);

    try {
      const res = await askMatch(matchId, trimmed);
      const answer =
        res?.answer || 'No answer was returned by the match assistant.';
      setHistory((prev) => [
        { id: Date.now(), question: trimmed, answer },
        ...prev,
      ]);
      setQuestion('');
    } catch (err) {
      setError(
        err?.message ||
          'Unable to get an answer right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    submitQuestion(question);
  }

  return (
    <section
      aria-labelledby="ask-match-heading"
      className="flex h-[clamp(280px,calc(100dvh-430px),440px)] flex-col rounded-2xl border border-slate-800 bg-[#111827] p-4 sm:p-5 lg:h-full"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-emerald-400" aria-hidden="true" />
          <h2 id="ask-match-heading" className="text-base font-bold text-white">
            Ask the Match
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
          <Database className="h-3 w-3 text-emerald-400" aria-hidden="true" />
          <span>Data-grounded</span>
        </span>
      </div>

      <p className="mt-1.5 text-xs text-slate-400">
        Answers are calculated strictly from persisted match data. Unsupported
        questions are declined rather than guessed.
      </p>

      {!isAuthenticated ? (
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-center">
          <p className="text-sm text-slate-300">
            Log in to ask questions about match stats and deliveries.
          </p>
          <Link
            href="/login"
            className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Log in to Ask
          </Link>
        </div>
      ) : (
        <div className="mt-4 flex min-h-0 flex-1 flex-col">
          <div className="feed-scrollbar min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
            {history.length === 0 ? (
              <div className="flex h-full min-h-[140px] flex-col items-center justify-center text-center">
                <p className="text-sm font-medium text-slate-300">
                  Ask a question about the match.
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Tap a quick prompt below or type your own question.
                </p>
              </div>
            ) : (
              history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800 bg-[#0f1626] p-3.5 text-sm"
                >
                  <p className="text-xs font-semibold text-emerald-300">
                    Q: {item.question}
                  </p>
                  <p className="mt-1.5 leading-relaxed text-slate-200">
                    {item.answer}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="sticky bottom-[56px] z-20 mt-auto space-y-2.5 rounded-b-2xl border-t border-slate-800 bg-[#111827]/95 pt-3 backdrop-blur lg:static lg:bg-transparent lg:backdrop-blur-none">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_QUESTIONS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  disabled={loading}
                  onClick={() => submitQuestion(sample)}
                  className="min-h-[32px] rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1 text-xs text-slate-300 transition-colors hover:border-emerald-500/50 hover:text-white disabled:opacity-50"
                >
                  {sample}
                </button>
              ))}
            </div>

            <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
              <label htmlFor="ask-match-input" className="sr-only">
                Ask a question about the match
              </label>
              <input
                id="ask-match-input"
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about score, batters, or overs..."
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !question.trim()}
                aria-label="Submit question"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">Ask</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
