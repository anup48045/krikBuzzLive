import { apiRequest } from './api';

export async function getHealth() {
  return apiRequest('/api/health', { timeoutMs: 5000 });
}

export async function getMatches() {
  const data = await apiRequest('/api/matches');
  return data?.matches || [];
}

export async function getMatchBalls(matchId, since = 0) {
  const safeSince = Number.isFinite(since) && since >= 0 ? Math.floor(since) : 0;
  const data = await apiRequest(
    `/api/matches/${encodeURIComponent(matchId)}/balls?since=${safeSince}`
  );
  return data?.balls || [];
}

export async function askMatch(matchId, question) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
    method: 'POST',
    body: { question },
    timeoutMs: 20000, // AI Q&A may take longer than regular CRUD
  });
}

export async function simulateMatch(matchId, actionPayload) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/simulate`, {
    method: 'POST',
    body: actionPayload,
  });
}
