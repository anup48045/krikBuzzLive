const env = require('../config/env');
const Ball = require('../models/Ball');
const Match = require('../models/Match');
const { AppError } = require('../utils/apiResponse');

const UNSUPPORTED_ANSWER =
  'The stored match data does not contain enough information to answer that question.';

function classifyQuestion(question) {
  const q = question.toLowerCase();
  if (/(top\s*scorer|most\s*runs|highest\s*scorer|leading\s*run)/i.test(q)) {
    return 'top_scorer';
  }
  if (/(top\s*bowler|most\s*wickets|highest\s*wicket)/i.test(q)) {
    return 'top_bowler';
  }
  if (/(run\s*rate|crr|scoring\s*rate)/i.test(q)) {
    return 'run_rate';
  }
  if (/(how\s*many\s*wickets|wickets\s*fallen|wickets\s*lost|total\s*wickets)/i.test(q)) {
    return 'wickets';
  }
  if (/(current\s*over|which\s*over|overs\s*bowled|how\s*many\s*overs)/i.test(q)) {
    return 'current_over';
  }
  if (/(score|total\s*runs|how\s*many\s*runs|batting\s*team)/i.test(q)) {
    return 'team_total';
  }
  if (/(last\s*ball|recent\s*ball|latest\s*ball|previous\s*ball)/i.test(q)) {
    return 'recent_balls';
  }
  return 'unsupported';
}

async function phraseWithAI(question, facts, fallbackAnswer) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(`${env.aiServiceUrl}/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, facts }),
      signal: controller.signal,
    });
    if (response.ok) {
      const data = await response.json();
      if (typeof data?.answer === 'string' && data.answer.trim()) {
        return data.answer.trim();
      }
    }
  } catch {
    // Use deterministic grounded answer
  } finally {
    clearTimeout(timeout);
  }

  return fallbackAnswer;
}

async function answerMatchQuestion(matchKey, rawQuestion) {
  const question = typeof rawQuestion === 'string' ? rawQuestion.trim() : '';
  if (!question) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Question cannot be empty.');
  }

  const match = await Match.findOne({ matchKey }).lean();
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match "${matchKey}" not found.`);
  }

  const queryType = classifyQuestion(question);
  if (queryType === 'unsupported') {
    return { answer: UNSUPPORTED_ANSWER };
  }

  const balls = await Ball.find({
    matchId: match._id,
    innings: match.currentInnings,
    seq: { $gt: match.activeInningsStartSeq || 0 },
  })
    .sort({ seq: 1 })
    .lean();

  const score = match.currentScore || {
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
  };

  if (queryType === 'team_total') {
    const fallback = `${match.battingTeam || match.teamA?.name || 'The batting team'} is ${score.runs}/${score.wickets} in ${score.overs} overs (run rate ${score.runRate}).`;
    return {
      answer: await phraseWithAI(question, { teamTotal: score, battingTeam: match.battingTeam }, fallback),
    };
  }

  if (queryType === 'wickets') {
    const fallback = `${score.wickets} ${score.wickets === 1 ? 'wicket has' : 'wickets have'} fallen so far in innings ${match.currentInnings} (${score.overs} overs).`;
    return {
      answer: await phraseWithAI(question, { wickets: score.wickets, overs: score.overs }, fallback),
    };
  }

  if (queryType === 'run_rate') {
    const fallback = `The current run rate is ${score.runRate} runs per over (${score.runs} runs in ${score.overs} overs).`;
    return {
      answer: await phraseWithAI(question, { runRate: score.runRate, runs: score.runs, overs: score.overs }, fallback),
    };
  }

  if (queryType === 'current_over') {
    const currentOverNum = Math.floor((score.legalBalls || 0) / 6) + 1;
    const fallback = `The match is currently in over ${currentOverNum} (${score.overs} overs bowled).`;
    return {
      answer: await phraseWithAI(question, { currentOver: currentOverNum, overs: score.overs }, fallback),
    };
  }

  if (balls.length === 0) {
    return { answer: UNSUPPORTED_ANSWER };
  }

  if (queryType === 'top_scorer') {
    const runsByBatter = new Map();
    for (const b of balls) {
      const name = b.batterName || 'Unknown';
      runsByBatter.set(name, (runsByBatter.get(name) || 0) + (b?.runs?.batter ?? 0));
    }
    const sorted = Array.from(runsByBatter.entries()).sort((a, b) => b[1] - a[1]);
    if (sorted.length === 0) return { answer: UNSUPPORTED_ANSWER };
    const [topName, topRuns] = sorted[0];
    const fallback = `${topName} is the top scorer in the current innings with ${topRuns} runs.`;
    return {
      answer: await phraseWithAI(question, { topScorer: { name: topName, runs: topRuns } }, fallback),
    };
  }

  if (queryType === 'top_bowler') {
    const wicketsByBowler = new Map();
    for (const b of balls) {
      if (!b.isWicket) continue;
      const name = b.bowlerName || 'Unknown';
      wicketsByBowler.set(name, (wicketsByBowler.get(name) || 0) + 1);
    }
    const sorted = Array.from(wicketsByBowler.entries()).sort((a, b) => b[1] - a[1]);
    if (sorted.length === 0) {
      return { answer: 'No wickets have been taken by any bowler in the current innings yet.' };
    }
    const [topName, topWickets] = sorted[0];
    const fallback = `${topName} leads the bowling with ${topWickets} ${topWickets === 1 ? 'wicket' : 'wickets'}.`;
    return {
      answer: await phraseWithAI(question, { topBowler: { name: topName, wickets: topWickets } }, fallback),
    };
  }

  if (queryType === 'recent_balls') {
    const last = balls[balls.length - 1];
    const fallback = `The latest delivery (over ${last.over + 1}.${last.ballInOver}) was bowled by ${last.bowlerName} to ${last.batterName} for ${last.runs?.total ?? 0} runs${last.isWicket ? ' (WICKET)' : ''}.`;
    return {
      answer: await phraseWithAI(question, { latestBall: last }, fallback),
    };
  }

  return { answer: UNSUPPORTED_ANSWER };
}

module.exports = { answerMatchQuestion, UNSUPPORTED_ANSWER };
