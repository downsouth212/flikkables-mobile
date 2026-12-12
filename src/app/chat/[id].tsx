import { useLocalSearchParams } from 'expo-router';
import { Button, Input, Spinner, Switch, TextField } from 'heroui-native';
import { useRef } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

import { pressHaptic } from '@/components/pressable';
import { ChatBubble } from '@/features/chat/components/chat-bubble';
import { useChatScreen } from '@/features/chat/hooks/use-chat-screen';
import { BackHeader } from '@/features/game/components/back-header';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useChatScreen(id);
  const scroller = useRef<ScrollView>(null);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <View className="flex-1 gap-3 bg-background px-5 pt-safe-offset-2 pb-safe-offset-4">
        <BackHeader
          title={s.thread?.friend.display_name ?? 'Chat'}
          subtitle="Friend chat"
          right={
            s.thread ? (
              <View className="flex-row items-center gap-2">
                <Text className="text-xs text-muted">Chat on</Text>
                <Switch
                  isSelected={s.thread.friend_enabled}
                  onSelectedChange={(on) => void s.setFriendEnabled(on)}
                  accessibilityLabel={`Chat with ${s.thread.friend.display_name}`}
                />
              </View>
            ) : null
          }
        />

        <ScrollView
          ref={scroller}
          className="flex-1"
          contentContainerClassName="gap-3 py-2"
          onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}
        >
          {!s.thread && !s.error ? (
            <View className="items-center py-8">
              <Spinner />
            </View>
          ) : null}
          {s.error && !s.thread ? <Text className="text-center text-sm text-muted">{s.error}</Text> : null}
          {s.thread && s.messages.length === 0 ? (
            <Text className="py-8 text-center text-sm text-muted">Say hi to {s.thread.friend.display_name}! 👋</Text>
          ) : null}
          {s.messages.map((m) => (
            <ChatBubble key={m.id} message={m} />
          ))}
        </ScrollView>

        {s.thread && !s.thread.can_send ? (
          <Text className="text-center text-sm text-muted">{s.thread.reason}</Text>
        ) : null}
        <View className="flex-row items-center gap-2">
          <TextField className="flex-1">
            <Input
              className="leading-none"
              value={s.draft}
              onChangeText={s.setDraft}
              placeholder="Message"
              maxLength={500}
              editable={s.thread?.can_send ?? false}
              onSubmitEditing={() => void s.send()}
              returnKeyType="send"
            />
          </TextField>
          <Button
            isDisabled={!s.thread?.can_send || s.sending || s.draft.trim().length === 0}
            onPress={() => {
              pressHaptic();
              void s.send();
            }}
          >
            <Button.Label>Send</Button.Label>
          </Button>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
