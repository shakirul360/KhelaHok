import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { taka } from '@/domain/engine';
import { clock } from '@/domain/time';
import type { Slot } from '@/domain/types';
import { pitchesOf } from '@/domain/venue';
import { T } from '@/ui/kit';
import { color } from '@/ui/theme';
import { useOwner } from './store';
import { describe, useColour } from './ui';

/** One slot in a day's list: the time, then a band coloured by who has it. */
export function SlotRow({ slot }: { slot: Slot }) {
  const { state, now, venue } = useOwner();
  const router = useRouter();
  const { use, who, detail, href } = describe(state, slot, taka(slot.price), now);
  const c = useColour[use.kind];
  const [time, half] = clock(slot.start).split(' ');
  const playing = slot.start <= now && now < slot.end;
  return (
    <Pressable
      accessibilityRole="link" onPress={() => router.push(href as '/')}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 12, marginBottom: 6, opacity: pressed ? 0.7 : slot.end <= now ? 0.6 : 1 })}
    >
      <View style={{ width: 66, paddingTop: 8 }}>
        <T size={21} weight="slab" color={color.ivory}>{time}</T>
        <T size={13} weight="medium" color={playing ? color.redText : color.muted}>{playing ? 'Playing' : half}</T>
      </View>
      <View style={{ flex: 1, minHeight: 60, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, backgroundColor: c.bg, borderWidth: use.kind === 'free' ? 1.5 : 0, borderColor: color.line }}>
        <T weight="bold" color={c.fg} numberOfLines={1}>{who}</T>
        <T size={14} color={c.sub} numberOfLines={1}>
          {[detail, pitchesOf(state, venue.id).length > 1 && state.pitches[slot.pitchId].name].filter(Boolean).join(' · ')}
        </T>
      </View>
    </Pressable>
  );
}
