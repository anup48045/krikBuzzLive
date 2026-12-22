import { apiRequest } from './api';

export async function getChatMessages(matchId) {
  const data = await apiRequest(`/api/matches/${encodeURIComponent(matchId)}/chat`);
  return data?.messages || [];
}

export async function sendChatMessage(matchId, text) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
    method: 'POST',
    body: { text },
    timeoutMs: 15000, // Moderation runs synchronously before response
  });
}

export async function editChatMessage(matchId, messageId, text) {
  return apiRequest(
    `/api/matches/${encodeURIComponent(matchId)}/chat/${encodeURIComponent(messageId)}`,
    {
      method: 'PATCH',
      body: { text },
      timeoutMs: 15000,
    }
  );
}

export async function deleteChatMessage(matchId, messageId) {
  return apiRequest(
    `/api/matches/${encodeURIComponent(matchId)}/chat/${encodeURIComponent(messageId)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function clearMatchChat(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
    method: 'DELETE',
  });
}
