import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useStore } from '@/data/store';
import { slotsOn, taka } from '@/domain/engine';
import { DAY, clock, startOfDay } from '@/domain/time';
import type { Slot } from '@/domain/types';
import { slotUse } from '@/domain/venue';
import { DayStrip } from '@/ui/day-strip';
import { VenueMap } from '@/ui/venue-map';
import { Fact, H, Muted, Row, Screen, T } from '@/ui/kit';
import { color } from '@/ui/theme';

export default function VenueScreen() {
  const { id, day: dayParam } = useLocalSearchParams<{ id: string; day?: string }>();
  const { state, now, setDraft } = useStore();
  const router = useRouter();
  const [day, setDay] = useState(Math.max(startOfDay(now), Number(dayParam) || startOfDay(now) + DAY));
  const venue = state.venues[id];
  if (!venue) return <Screen title="Turf not found"><Muted style={{ marginTop: 20 }}>This turf isn’t listed any more.</Muted></Screen>;
  const label = (slot: Slot) => (!slot.taken ? taka(slot.price) : slotUse(state, slot).kind === 'closed' ? 'Closed' : 'Booked');
  const pitches = Object.values(state.pitches).filter((p) => p.venueId === id);

  return (
    <Screen title={venue.name}>
      <VenueMap venue={venue} />
      <View style={{ height: 20 }} />
      <DayStrip value={day} onChange={setDay} />
      {pitches.map((p) => (
        <View key={p.id}>
          <H>{p.name}</H>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {slotsOn(state, p.id, day, now).map((slot) => (
              <Pressable
                key={slot.id} accessibilityRole="button" accessibilityState={{ disabled: slot.taken }} disabled={slot.taken}
                accessibilityLabel={`${clock(slot.start)}, ${label(slot)}`}
                onPress={() => {
                  setDraft({ slotId: slot.id, min: p.side * 2 - 2, max: p.side * 2, visibility: 'public', note: '', weeks: 1, breaks: [], inviteIds: [] });
                  router.push('/create');
                }}
                style={{ width: '31.5%', paddingVertical: 10, alignItems: 'center', backgroundColor: slot.taken ? 'transparent' : color.surface, borderWidth: 1.5, borderColor: slot.taken ? color.line : color.ivory }}
              >
                <T weight="bold" color={slot.taken ? color.muted : color.ivory} style={slot.taken && { textDecorationLine: 'line-through' }}>{clock(slot.start)}</T>
                <Muted size={14}>{label(slot)}</Muted>
              </Pressable>
            ))}
          </View>
          {slotsOn(state, p.id, day, now).length === 0 && <Muted>No more slots today.</Muted>}
        </View>
      ))}
      <H>Booking rules here</H>
      {venue.sample && <Muted style={{ marginBottom: 6 }}>{`Prices, free times and rules on this page are samples. ${venue.name} hasn’t confirmed them.`}</Muted>}
      <Fact label="Deposit" value={taka(venue.deposit)} />
      <Fact label="Host can cancel until" value={`${venue.cutoffHours} hours before kick-off`} />
      <Fact label="Kept if cancelled" value={taka((venue.deposit * venue.depositCutPct) / 100)} />
      <Row icon="bell-plus-outline" title="Tell me when a slot opens here" onPress={() => router.push(`/alerts?venue=${id}`)} />
    </Screen>
  );
}
