import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

import { Pressable } from '@/components/pressable';
import { Fonts } from '@/constants/theme';
import { GameDialog } from '@/features/game/components/game-dialog';
import type { Flikkable } from '@/features/game/types/game';
import { cityOf, timeUntil } from '@/features/game/utils/geo';
import { durations, easings } from '@/lib/motion';

function FlapCell({ text, delay, className }: { text: string; delay: number; className?: string }) {
  const r = useSharedValue(90);
  useEffect(() => {
    r.set(
      withDelay(
        delay,
        withSequence(
          withTiming(0, { duration: durations.flap, easing: easings.enter }),
          withTiming(90, { duration: durations.flap, easing: easings.exit }),
          withTiming(0, { duration: durations.flap, easing: easings.enter }),
        ),
      ),
    );
  }, [text, delay, r]);
  const style = useAnimatedStyle(() => ({ transform: [{ perspective: 400 }, { rotateX: `${r.get()}deg` }] }));
  return (
    <Animated.View style={style} className={className}>
      <View className="rounded bg-shade/60 px-1.5 py-0.5">
        <Text numberOfLines={1} className="text-[11px] font-bold tracking-widest text-board-ink" style={{ fontFamily: Fonts?.mono }}>
          {text.toUpperCase()}
        </Text>
      </View>
    </Animated.View>
  );
}

function statusOf(f: Flikkable) {
  if (f.status === 'picked_up') return `With ${f.picked_up_by_name ?? 'a finder'}`;
  const eta = f.return_ready_at ? timeUntil(f.return_ready_at) : null;
  return eta ? `Home in ${eta}` : 'Landed';
}

const SHOWN = 2;

function FlightRow({ f, delay }: { f: Flikkable; delay: number }) {
  return (
    <View className="flex-row gap-2">
      <FlapCell className="flex-1" text={`${f.emoji} ${f.name}`} delay={delay} />
      <FlapCell className="flex-1" text={cityOf(f.current_place) || f.current_place} delay={delay + durations.flap} />
      <FlapCell className="flex-1" text={statusOf(f)} delay={delay + durations.flap * 2} />
    </View>
  );
}

/** The terminal's split-flap departures board: the first few Flikkables out in the world, the rest in a popup so the lounge stays in view. */
export function DeparturesBoard({ away }: { away: Flikkable[] }) {
  const [all, setAll] = useState(false);
  const more = away.length - SHOWN;
  return (
    <View className="gap-1.5 rounded-2xl border border-border bg-board px-3 py-2">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs font-bold tracking-widest text-board-ink" style={{ fontFamily: Fonts?.mono }}>
          ✈ IN FLIGHT
        </Text>
        <Text className="text-xs font-semibold tracking-widest text-board-ink/70" style={{ fontFamily: Fonts?.mono }}>
          {away.length} OUT
        </Text>
      </View>
      <View className="flex-row gap-2">
        {['Flikkable', 'Now at', 'Status'].map((h) => (
          <Text key={h} className="flex-1 text-[10px] tracking-widest text-board-ink/60" style={{ fontFamily: Fonts?.mono }}>
            {h.toUpperCase()}
          </Text>
        ))}
      </View>
      {away.length === 0 ? (
        <Text className="py-2 text-center text-xs tracking-widest text-board-ink/70" style={{ fontFamily: Fonts?.mono }}>
          NO FLIGHTS. DRAG A FLIKKABLE TO THE GATE.
        </Text>
      ) : (
        away.slice(0, SHOWN).map((f, i) => <FlightRow key={f.id} f={f} delay={i * durations.flap * 2} />)
      )}
      {more > 0 ? (
        <Pressable onPress={() => setAll(true)} accessibilityLabel={`See all ${away.length} flights`}>
          <View className="items-center rounded bg-shade/60 py-1">
            <Text className="text-[11px] font-bold tracking-widest text-board-ink" style={{ fontFamily: Fonts?.mono }}>
              {`SEE ALL ${away.length} FLIGHTS ›`}
            </Text>
          </View>
        </Pressable>
      ) : null}
      <GameDialog isOpen={all} onClose={() => setAll(false)} title={`In flight (${away.length})`} scroll>
        <View className="gap-2 rounded-2xl bg-board p-3">
          {away.map((f) => (
            <FlightRow key={f.id} f={f} delay={0} />
          ))}
        </View>
      </GameDialog>
    </View>
  );
}
