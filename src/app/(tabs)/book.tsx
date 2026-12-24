import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useStore } from '@/data/store';
import { slotsOn, taka } from '@/domain/engine';
import { DAY, startOfDay } from '@/domain/time';
import { DayStrip } from '@/ui/day-strip';
import { H, Muted, Row, TabPage } from '@/ui/kit';

export default function Book() {
  const { state, now } = useStore();
  const router = useRouter();
  const [day, setDay] = useState(startOfDay(now) + DAY);

  return (
    <TabPage title="Book a turf">
      <Muted style={{ marginBottom: 16 }}>Every slot is 90 minutes.</Muted>
      <DayStrip value={day} onChange={setDay} />
      <H>Turfs</H>
      {Object.values(state.venues).map((v) => {
        const { side } = Object.values(state.pitches).find((p) => p.venueId === v.id)!;
        const free = Object.values(state.pitches).filter((p) => p.venueId === v.id).flatMap((p) => slotsOn(state, p.id, day, now)).filter((x) => !x.taken);
        return (
          <Row
            key={v.id} icon="soccer-field" title={v.name}
            sub={`${side}v${side}${v.area ? `, ${v.area}` : ''}
${free.length ? `${free.length} free ${free.length === 1 ? 'slot' : 'slots'} from ${taka(Math.min(...free.map((x) => x.price)))}` : 'Fully booked this day'}`}
            onPress={() => router.push(`/venue/${v.id}?day=${day}`)}
          />
        );
      })}
      <Muted style={{ marginTop: 12 }}>Prices and free times are samples until each turf confirms its own.</Muted>
      <H>Can’t find a slot?</H>
      <Row icon="bell-plus-outline" title="Set a pitch alert" sub="We’ll tell you when a slot opens up" onPress={() => router.push('/alerts')} />
    </TabPage>
  );
}
