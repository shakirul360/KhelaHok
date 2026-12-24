import { useRouter } from 'expo-router';
import { clock, dayName, relativeDay, weekday } from '@/domain/time';
import type { Id, Slot } from '@/domain/types';
import { regularSlots } from '@/domain/venue';
import { Empty, H, Muted, Row } from '@/ui/kit';
import { useOwner } from '@/turf/store';
import { Page } from '@/turf/ui';

export default function Regulars() {
  const { state, now, venue } = useOwner();
  const router = useRouter();
  const app = state.weeklies.filter((w) => state.pitches[w.pitchId].venueId === venue.id).map((w) => {
    const all = w.bookingIds.map((id) => state.bookings[id]).filter((b) => b.status !== 'cancelled');
    const next = all.filter((b) => b.start > now);
    return { w, next, dropped: w.bookingIds.length - all.length };
  }).filter((x) => x.next.length);
  const ids = [...new Set(Object.values(state.slotEdits ?? {}).map((e) => e.regularId).filter((x): x is Id => !!x))];
  const phone = ids.map((id) => regularSlots(state, id).filter((x) => x.start > now && x.venueId === venue.id)).filter((x) => x.length);
  const line = (next: { start: number }[]) => `${next.length} ${next.length === 1 ? 'week' : 'weeks'} left. Next is ${relativeDay(next[0].start, now)}`;
  const title = (who: string, x: Pick<Slot, 'start'>) => `${who}, ${dayName(weekday(x.start))}s ${clock(x.start)}`;

  return (
    <Page title="Regulars">
      <Muted size={16}>Groups who hold the same slot every week.</Muted>
      <H>Booked in the app</H>
      {app.map(({ w, next, dropped }) => (
        <Row
          key={w.id} icon="calendar-sync" title={title(state.users[w.hostId].name, next[0])}
          sub={`${line(next)}${w.breaks.length + dropped ? `. ${w.breaks.length + dropped} skipped or cancelled` : ''}`}
          onPress={() => router.push(`/turf/booking/${next[0].id}` as '/')}
        />
      ))}
      {!app.length && <Muted>No weekly bookings from the app right now.</Muted>}
      <H>Booked by phone</H>
      {phone.map((next) => (
        <Row
          key={next[0].id} icon="phone" title={title(state.slotEdits![next[0].id].name!, next[0])} sub={line(next)}
          onPress={() => router.push(`/turf/slot/${encodeURIComponent(next[0].id)}` as '/')}
        />
      ))}
      {!phone.length && <Empty title="No phone regulars yet" body="Pick a free slot in the calendar, choose Mark as booked, and repeat it for 4 or 8 weeks." />}
    </Page>
  );
}
