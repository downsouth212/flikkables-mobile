export interface ChatSummary {
  enabled: boolean;
  muted_ids: string[];
  unread: Record<string, number>;
}

export interface ChatMessage {
  id: string;
  mine: boolean;
  body: string;
  created_at: string;
}

export interface ChatThread {
  friend: { user_id: string; display_name: string };
  can_send: boolean;
  reason: string | null;
  friend_enabled: boolean;
  messages: ChatMessage[];
}
