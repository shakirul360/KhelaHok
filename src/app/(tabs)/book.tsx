import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AREAS } from '@/data/seed';
import { useStore } from '@/data/store';
import { slotsOn, taka } from '@/domain/engine';
import { DAY, startOfDay } from '@/domain/time';
import { DayStrip } from '@/ui/day-strip';
import { Chip, Chips, Empty, H, Muted, Row, T } from '@/ui/kit';
import { color, space } from '@/ui/theme';

export default function Book() {
  const { state, now } = useStore();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const [day, setDay] = useState(startOfDay(now) + DAY);
  const [area, setArea] = useState<string | null>(null);
  const venues = Object.values(state.venues).filter((v) => !area || v.area === area);

  return (
    <ScrollView style={{ backgroundColor: color.white }} contentContainerStyle={{ paddingTop: inset.top + 14, paddingHorizontal: space, paddingBottom: 32 }}>
      <T size={30} weight="heavy" accessibilityRole="header">Book a turf</T>
      <Muted style={{ marginBottom: 16 }}>Every slot is 90 minutes.</Muted>
      <DayStrip value={day} onChange={setDay} />
      <View style={{ height: 10 }} />
      <Chips scroll>{AREAS.map((a) => <Chip key={a} label={a} on={a === area} onPress={() => setArea(a === area ? null : a)} />)}</Chips>
      <H>{area ? `Turfs in ${area}` : 'Turfs in Dhaka'}</H>
      {venues.map((v) => {
        const free = Object.values(state.pitches).filter((p) => p.venueId === v.id).flatMap((p) => slotsOn(state, p.id, day, now)).filter((x) => !x.taken);
        return (
          <Row
            key={v.id} icon="soccer-field" title={v.name}
            sub={free.length ? `${v.area}. ${free.length} free ${free.length === 1 ? 'slot' : 'slots'} from ${taka(Math.min(...free.map((x) => x.price)))}` : `${v.area}. Fully booked this day`}
            onPress={() => router.push(`/venue/${v.id}?day=${day}`)}
          />
        );
      })}
      {venues.length === 0 && <Empty title={`No turfs in ${area} yet`} body="Pick another area to see free slots." />}
      <H>Can’t find a slot?</H>
      <Row icon="bell-plus-outline" title="Set a pitch alert" sub="We’ll tell you when a slot opens up" onPress={() => router.push('/alerts')} />
    </ScrollView>
  );
}
