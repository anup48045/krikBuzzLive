const env = require('../config/env');
const Ball = require('../models/Ball');
const Match = require('../models/Match');
const { AppError } = require('../utils/apiResponse');

const UNSUPPORTED_ANSWER =
  'The stored match data does not contain enough information to answer that question.';

function classifyQuestion(question) {
  const q = question.toLowerCase();

  // Immediately refuse clearly off-topic, future-prediction, or non-match questions
  if (/(world\s*cup|next\s*year|tomorrow|weather|favorite|who\s*will\s*win|salary|age|wife|born)/i.test(q)) {
    return 'unsupported';
  }

  if (/(top\s*scorer|most\s*runs|highest\s*scorer|leading\s*run)/i.test(q)) {
    return 'top_scorer';
  }
  if (/(top\s*bowler|most\s*wickets|highest\s*wicket)/i.test(q)) {
    return 'top_bowler';
  }
  if (/(run\s*rate|crr|scoring\s*rate)/i.test(q)) {
    return 'run_rate';
  }
  if (
    /(how\s*many\s*wickets|wickets?\s*(fallen|lost|down)|total\s*wickets|players?\s*(are\s*)?out|how\s*many\s*(are\s*)?out|dismiss(ed|als?))/i.test(
      q
    )
  ) {
    return 'wickets';
  }
  if (/(current\s*over|which\s*over|overs?\s*bowled|how\s*many\s*overs)/i.test(q)) {
    return 'current_over';
  }
  if (/(score|total\s*runs|how\s*many\s*runs|batting\s*team)/i.test(q)) {
    return 'team_total';
  }
  if (/(last\s*ball|recent\s*ball|latest\s*ball|previous\s*ball)/i.test(q)) {
    return 'recent_balls';
  }
  if (
    /(six|sixes|four|fours|boundar|extra|wide|no\s*ball|batter|bowler|target|summary|playing|innings|match|player|team|out|runs|wicket|over)/i.test(
      q
    )
  ) {
    return 'match_summary';
  }
  return 'unsupported';
}

async function callAskAIService(question, facts) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(`${env.aiServiceUrl}/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, facts }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new AppError(503, 'AI_SERVICE_UNAVAILABLE', 'Ask the Match AI service returned an error.');
    }

    const data = await response.json();
    if (typeof data?.answer === 'string' && data.answer.trim()) {
      return data.answer.trim();
    }
    return UNSUPPORTED_ANSWER;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      503,
      'AI_SERVICE_UNAVAILABLE',
      'Ask the Match AI service is currently unavailable.'
    );
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Query MongoDB for authoritative match facts, then delegate phrasing to ai-module (/ask).
 */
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

  let facts = null;

  if (queryType === 'team_total') {
    facts = { teamTotal: score, battingTeam: match.battingTeam };
  } else if (queryType === 'wickets') {
    facts = { wickets: score.wickets, overs: score.overs };
  } else if (queryType === 'run_rate') {
    facts = { runRate: score.runRate, runs: score.runs, overs: score.overs };
  } else if (queryType === 'current_over') {
    facts = {
      currentOver: Math.floor((score.legalBalls || 0) / 6) + 1,
      overs: score.overs,
    };
  } else if (balls.length > 0 && queryType === 'top_scorer') {
    const runsByBatter = new Map();
    for (const b of balls) {
      const name = b.batterName || 'Unknown';
      runsByBatter.set(name, (runsByBatter.get(name) || 0) + (b?.runs?.batter ?? 0));
    }
    const sorted = Array.from(runsByBatter.entries()).sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0) {
      facts = { topScorer: { name: sorted[0][0], runs: sorted[0][1] } };
    }
  } else if (balls.length > 0 && queryType === 'top_bowler') {
    const wicketsByBowler = new Map();
    for (const b of balls) {
      if (!b.isWicket) continue;
      const name = b.bowlerName || 'Unknown';
      wicketsByBowler.set(name, (wicketsByBowler.get(name) || 0) + 1);
    }
    const sorted = Array.from(wicketsByBowler.entries()).sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0) {
      facts = { topBowler: { name: sorted[0][0], wickets: sorted[0][1] } };
    }
  } else if (balls.length > 0 && queryType === 'recent_balls') {
    facts = { latestBall: balls[balls.length - 1] };
  } else if (queryType === 'match_summary') {
    const fours = balls.filter((b) => b?.runs?.batter === 4).length;
    const sixes = balls.filter((b) => b?.runs?.batter === 6).length;
    const totalExtras = balls.reduce((sum, b) => sum + (b?.runs?.extras ?? 0), 0);
    facts = {
      matchSummary: {
        battingTeam: match.battingTeam,
        bowlingTeam: match.bowlingTeam,
        innings: match.currentInnings,
        target: match.target ?? null,
        score,
        fours,
        sixes,
        totalExtras,
      },
    };
  }

  if (!facts) {
    return { answer: UNSUPPORTED_ANSWER };
  }

  const answer = await callAskAIService(question, facts);
  return { answer };
}

module.exports = { answerMatchQuestion, UNSUPPORTED_ANSWER };
