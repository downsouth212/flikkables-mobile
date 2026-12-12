import { useToast } from 'heroui-native';
import { useEffect, useRef, useState } from 'react';
import { Presets } from 'react-native-pulsar';

import type { ChatMessage, ChatThread } from '@/features/chat/types/chat';
import { chatApi } from '@/features/chat/utils/chat-api';

const POLL_MS = 5000;

export function useChatScreen(friendID: string) {
  const { toast } = useToast();
  const [thread, setThread] = useState<Omit<ChatThread, 'messages'> | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<string | undefined>(undefined);

  const merge = (incoming: ChatMessage[]) => {
    if (incoming.length === 0) return;
    setMessages((list) => {
      const seen = new Set(list.map((m) => m.id));
      return [...list, ...incoming.filter((m) => !seen.has(m.id))];
    });
    latest.current = incoming[incoming.length - 1]!.created_at;
  };

  const poll = async () => {
    try {
      const { messages: fresh, ...rest } = await chatApi.thread(friendID, latest.current);
      setThread(rest);
      setError(null);
      merge(fresh);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t load the chat.');
    }
  };

  useEffect(() => {
    void poll();
    const t = setInterval(() => void poll(), POLL_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friendID]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const { message } = await chatApi.send(friendID, text);
      setDraft('');
      merge([message]);
      Presets.System.impactLight();
    } catch (err) {
      Presets.System.notificationError();
      toast.show({ label: err instanceof Error ? err.message : 'Message not sent. Try again.', variant: 'danger' });
    } finally {
      setSending(false);
    }
  };

  const setFriendEnabled = async (on: boolean) => {
    setThread((t) => (t ? { ...t, friend_enabled: on } : t));
    try {
      await chatApi.setFriend(friendID, on);
      await poll();
    } catch (err) {
      setThread((t) => (t ? { ...t, friend_enabled: !on } : t));
      toast.show({ label: err instanceof Error ? err.message : 'Couldn’t change that. Try again.', variant: 'danger' });
    }
  };

  return { thread, messages, draft, setDraft, sending, send, error, setFriendEnabled };
}
