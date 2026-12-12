import { Text, View } from 'react-native';

import { cn } from '@/lib/cn';
import type { ChatMessage } from '@/features/chat/types/chat';

function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function ChatBubble({ message }: { message: ChatMessage }) {
  return (
    <View className={cn('max-w-[80%] gap-0.5', message.mine ? 'self-end items-end' : 'self-start items-start')}>
      <View className={cn('rounded-2xl px-3 py-2', message.mine ? 'bg-accent' : 'bg-default')}>
        <Text className={cn('text-base', message.mine ? 'text-accent-foreground' : 'text-default-foreground')}>{message.body}</Text>
      </View>
      <Text className="text-xs text-muted">{timeOf(message.created_at)}</Text>
    </View>
  );
}
