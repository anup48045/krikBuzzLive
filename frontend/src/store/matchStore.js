/**
 * Pure state helpers for match balls, score, commentary, and chat messages.
 * Designed for idempotent WebSocket and REST reconciliation.
 */

export function mergeBallsIdempotent(existingBalls, incomingBalls) {
  if (!Array.isArray(incomingBalls) || incomingBalls.length === 0) {
    return existingBalls;
  }

  const bySeq = new Map();
  for (const ball of existingBalls) {
    if (typeof ball?.seq === 'number') {
      bySeq.set(ball.seq, ball);
    }
  }

  let changed = false;
  for (const ball of incomingBalls) {
    if (typeof ball?.seq !== 'number') continue;
    const prev = bySeq.get(ball.seq);
    if (!prev) {
      bySeq.set(ball.seq, ball);
      changed = true;
    } else if (ball.commentary && !prev.commentary) {
      bySeq.set(ball.seq, { ...prev, commentary: ball.commentary });
      changed = true;
    }
  }

  if (!changed) return existingBalls;

  return Array.from(bySeq.values()).sort((a, b) => a.seq - b.seq);
}

export function applyCommentaryToBalls(existingBalls, seq, commentary) {
  if (typeof seq !== 'number' || !commentary) return existingBalls;
  let updated = false;
  const next = existingBalls.map((ball) => {
    if (ball.seq === seq && ball.commentary !== commentary) {
      updated = true;
      return { ...ball, commentary };
    }
    return ball;
  });
  return updated ? next : existingBalls;
}

export function appendChatMessageIdempotent(existingMessages, incomingMessage) {
  if (!incomingMessage || !incomingMessage.id) return existingMessages;
  if (existingMessages.some((m) => m.id === incomingMessage.id)) {
    return existingMessages;
  }
  return [...existingMessages, incomingMessage];
}
