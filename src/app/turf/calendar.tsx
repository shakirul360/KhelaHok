import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { slotsOn, taka } from '@/domain/engine';
import { DAY, clock, dayNumber, hourClock, hourOf, relativeDay, shortDay, startOfDay, weekday } from '@/domain/time';
import type { Slot } from '@/domain/types';
import { pitchesOf, weekFill, type SlotUse } from '@/domain/venue';
import { Chip, Chips, H, Muted, T } from '@/ui/kit';
import { color } from '@/ui/theme';
import { SlotRow } from '@/turf/slot-row';
import { useOwner } from '@/turf/store';
import { Page, WeekBar, describe, useColour, useWide } from '@/turf/ui';

const Key = () => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4, marginVertical: 14 }}>
    {(Object.keys(useColour) as SlotUse['kind'][]).map((k) => (
      <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <View style={{ width: 14, height: 14, backgroundColor: useColour[k].bg, borderWidth: k === 'free' ? 1.5 : 0, borderColor: color.line }} />
        <Muted size={14}>{useColour[k].label}</Muted>
      </View>
    ))}
  </View>
);

/** The week on show, kept while someone opens a slot and comes back. */
let last: { from: number; day: number } | undefined;

export default function Calendar() {
  const { state, now, venue } = useOwner();
  const wide = useWide();
  const today = startOfDay(now);
  // The week in Bangladesh starts on Sunday.
  const [from, setFrom] = useState(last?.from ?? today - weekday(today) * DAY);
  const [day, setDay] = useState(last?.day ?? today);
  useEffect(() => { last = { from, day }; }, [from, day]);
  const pitches = pitchesOf(state, venue.id);
  const [chosen, setChosen] = useState(pitches[0].id);
  const fill = weekFill(state, venue.id, from);

  return (
    <Page title="Calendar" width={1240} right={<Muted size={16}>{`${fill.booked} of ${fill.all} slots booked this week`}</Muted>}>
      {pitches.length > 1 && <View style={{ marginBottom: 10 }}><Chips>{pitches.map((p) => <Chip key={p.id} label={p.name} on={p.id === chosen} onPress={() => setChosen(p.id)} />)}</Chips></View>}
      <WeekBar
        from={from} day={day} onDay={wide ? undefined : setDay}
        onWeek={(f) => { setFrom(f); setDay(today >= f && today < f + 7 * DAY ? today : f); }}
      />
      <Key />
      {wide ? <Week from={from} pitchId={chosen} /> : (
        <>
          <H style={{ marginTop: 6 }}>{relativeDay(day, now)}</H>
          {slotsOn(state, chosen, day, 0).map((slot) => <SlotRow key={slot.id} slot={slot} />)}
          {!slotsOn(state, chosen, day, 0).length && <Muted>You don’t offer any slots on this day.</Muted>}
        </>
      )}
    </Page>
  );
}

function Week({ from, pitchId }: { from: number; pitchId: string }) {
  const { state, now } = useOwner();
  const today = startOfDay(now);
  const days = Array.from({ length: 7 }, (_, i) => from + i * DAY);
  const slots = days.map((d) => slotsOn(state, pitchId, d, 0));
  const hours = [...new Set(slots.flat().map((s) => hourOf(s.start)))].sort((a, b) => a - b);
  const row = { flexDirection: 'row', gap: 5, marginBottom: 5 } as const;
  return (
    <View>
      <View style={row}>
        <View style={{ width: 78 }} />
        {days.map((d) => (
          <View key={d} style={{ flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: d === today ? color.red : 'transparent' }}>
            <T size={20} weight="slab">{dayNumber(d)}</T>
            <T size={14} weight="medium" color={d === today ? color.text : color.muted}>{shortDay(d)}</T>
          </View>
        ))}
      </View>
      {hours.map((h) => (
        <View key={h} style={row}>
          <T size={15} weight="bold" color={color.ivory} style={{ width: 78, paddingTop: 8 }}>{hourClock(h)}</T>
          {slots.map((list, i) => {
            const slot = list.find((s) => hourOf(s.start) === h);
            return slot ? <Cell key={days[i]} slot={slot} /> : <View key={days[i]} style={{ flex: 1 }} />;
          })}
        </View>
      ))}
    </View>
  );
}

function Cell({ slot }: { slot: Slot }) {
  const { state, now } = useOwner();
  const router = useRouter();
  const { use, who, detail, href } = describe(state, slot, taka(slot.price), now);
  const c = useColour[use.kind];
  return (
    <Pressable
      accessibilityRole="link" accessibilityLabel={`${relativeDay(slot.start, now)} ${clock(slot.start)}, ${useColour[use.kind].label}, ${who}, ${detail}`}
      onPress={() => router.push(href as '/')}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => ({
        flex: 1, height: 64, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: c.bg, opacity: pressed ? 0.7 : slot.end <= now ? 0.5 : 1,
        borderWidth: 1.5, borderColor: hovered ? color.red : use.kind === 'free' ? color.line : c.bg,
      })}
    >
      <T size={15} weight="bold" color={c.fg} numberOfLines={1}>{who}</T>
      <T size={13} color={c.sub} numberOfLines={1}>{detail}</T>
    </Pressable>
  );
}
