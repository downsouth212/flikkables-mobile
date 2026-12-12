import { apiGet, apiPost, apiPut } from '@/utils/api';

import type { ChatMessage, ChatSummary, ChatThread } from '@/features/chat/types/chat';

export const chatApi = {
  summary: () => apiGet<ChatSummary>('/game/chat'),
  setEnabled: (enabled: boolean) => apiPut<{ ok: boolean }>('/game/chat/settings', { enabled }),
  setFriend: (friendID: string, on: boolean) =>
    apiPut<{ ok: boolean }>('/game/chat/settings', { friend_id: friendID, friend_enabled: on }),
  thread: (friendID: string, since?: string) =>
    apiGet<ChatThread>(`/game/chat/${friendID}${since ? `?since=${encodeURIComponent(since)}` : ''}`),
  send: (friendID: string, body: string) => apiPost<{ message: ChatMessage }>(`/game/chat/${friendID}`, { body }),
};
