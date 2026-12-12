import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Presets } from 'react-native-pulsar';

import { FallingTreat } from '@/features/game/components/games/falling-treat';
import { FlikkableFace } from '@/features/game/components/flikkable-face';
import { GameHeader } from '@/features/game/components/games/game-header';

const FOODS = ['🍎', '🍕', '🍔', '🍰', '🍪', '🥕'];
const AREA = 360;
const CATCHER = 64;
const TREAT = 40;
const REACH = 44;

interface Treat {
  id: number;
  emoji: string;
  x: number;
}

interface FeedingGameProps {
  emoji: string;
  templateID?: string | null;
  onComplete: (success: boolean) => void;
  onQuit: () => void;
}

export function FeedingGame({ emoji, templateID, onComplete, onQuit }: FeedingGameProps) {
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(20);
  const [treats, setTreats] = useState<Treat[]>([]);
  const next = useRef(0);
  const caught = useRef(new Set<number>());
  const over = time <= 0;
  const [width, setWidth] = useState(0);
  const catcherX = useSharedValue(0);
  const startX = useSharedValue(0);

  const pan = Gesture.Pan()
    .onBegin(() => {
      startX.set(catcherX.get());
    })
    .onUpdate((e) => {
      const half = Math.max(width / 2 - CATCHER / 2, 0);
      catcherX.set(Math.min(Math.max(startX.get() + e.translationX, -half), half));
    });
  const catcherStyle = useAnimatedStyle(() => ({ transform: [{ translateX: catcherX.get() }] }));

  const isCaught = (x: number) => {
    const treatCenter = (x / 100) * width + TREAT / 2;
    const catcherCenter = width / 2 + catcherX.get();
    return Math.abs(treatCenter - catcherCenter) < REACH;
  };

  useEffect(() => {
    if (over) return;
    const tick = setInterval(() => setTime((t) => t - 1), 1000);
    const spawn = setInterval(() => {
      next.current += 1;
      const id = next.current;
      setTreats((list) => [...list, { id, emoji: FOODS[Math.floor(Math.random() * FOODS.length)]!, x: 10 + Math.random() * 80 }]);
    }, 1000);
    return () => {
      clearInterval(tick);
      clearInterval(spawn);
    };
  }, [over]);

  useEffect(() => {
    if (!over) return;
    setTreats([]);
    const t = setTimeout(() => onComplete(score >= 5), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  const drop = (id: number) => setTreats((list) => list.filter((t) => t.id !== id));
  const caughtTreat = (id: number) => {
    if (caught.current.has(id)) return;
    caught.current.add(id);
    Presets.System.impactLight();
    setScore((s) => s + 1);
    drop(id);
  };

  return (
    <View className="gap-4">
      <Text className="text-center text-xl font-bold text-foreground">Feeding Time</Text>
      <Text className="text-center text-sm text-muted">Drag your Flikkable left and right to catch the falling treats!</Text>
      <GameHeader left={`Score: ${score}`} right={`Time: ${Math.max(time, 0)}s`} onQuit={onQuit} />
      <View
        className="overflow-hidden rounded-2xl border border-border bg-surface"
        style={{ height: AREA }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {treats.map((t) => (
          <FallingTreat
            key={t.id}
            emoji={t.emoji}
            x={t.x}
            height={AREA}
            onMiss={() => drop(t.id)}
            isCaught={isCaught}
            onCatch={() => caughtTreat(t.id)}
          />
        ))}
        <GestureDetector gesture={pan}>
          <View className="absolute bottom-0 left-0 right-0 h-24 items-center justify-end pb-2">
            <Animated.View style={catcherStyle} accessibilityLabel="Drag to move your Flikkable">
              <FlikkableFace emoji={emoji} templateID={templateID} size="text-5xl" />
            </Animated.View>
          </View>
        </GestureDetector>
        {over ? (
          <View className="absolute inset-0 items-center justify-center gap-2 bg-background/80 p-4">
            <Text className="text-center text-2xl font-bold text-foreground">🎉 Game Over! Score: {score}</Text>
            <Text className="text-center text-base text-muted">
              {score >= 5 ? 'Great job! +1 happiness' : 'Try to catch more next time!'}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
