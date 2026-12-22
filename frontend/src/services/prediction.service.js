import { apiRequest } from './api';

export async function submitPrediction(matchId, { innings, over, bucket }) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
    method: 'POST',
    body: { innings, over, bucket },
  });
}

export async function getLeaderboard(matchId) {
  const data = await apiRequest(
    `/api/matches/${encodeURIComponent(matchId)}/leaderboard`
  );
  return data?.leaderboard || [];
}
