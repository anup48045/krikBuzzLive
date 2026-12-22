import { apiRequest } from './api';

export async function sendChatMessage(matchId, text) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
    method: 'POST',
    body: { text },
    timeoutMs: 15000, // Moderation runs synchronously before response
  });
}
