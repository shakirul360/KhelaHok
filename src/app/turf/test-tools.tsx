import { useRouter } from 'expo-router';
import { slotsOn } from '@/domain/engine';
import { DAY, HOUR, MINUTE, clock, deadline, relativeDay, startOfDay } from '@/domain/time';
import { bookingsOf, gameOf, pitchesOf } from '@/domain/venue';
import { Button, Chip, Chips, Fact, H, Muted, Row } from '@/ui/kit';
import { sampleBooking } from '@/turf/sample';
import { useOwner } from '@/turf/store';
import { Page } from '@/turf/ui';

export default function TestTools() {
  const { state, now, venue, desk, setRole, act, reset, openTurf, confirm, toast } = useOwner();
  const router = useRouter();
  const jump = (ms: number) => act((s) => ({ ...s, clockOffset: s.clockOffset + ms }), 'Time moved forward.');
  const next = bookingsOf(state, venue.id).find((b) => b.cutoffAt > now && gameOf(state, b.id).status === 'open');

  const newBooking = () => {
    const free = pitchesOf(state, venue.id).flatMap((p) => Array.from({ length: 14 }, (_, i) => slotsOn(state, p.id, startOfDay(now) + (i + 3) * DAY, now)).flat()).find((x) => !x.taken);
    if (!free) return toast('There is no free slot in the next two weeks.');
    const host = (state.nextId % 16) + 1;
    if (act((s, t) => sampleBooking(s, free, host, 1, t).state, `${state.users[`u${host}`].name} booked ${relativeDay(free.start, now)}, ${clock(free.start)}.`)) router.navigate('/turf');
  };

  return (
    <Page title="Test tools" width={620}>
      <Muted size={16}>These are only in the test version. Both sides of the app share the same bookings on this device.</Muted>
      <H>Try a booking</H>
      <Row icon="calendar-plus" title="A sample player books a slot" sub="It shows on Today and in the calendar" onPress={newBooking} />
      <H>See the site as</H>
      <Chips>
        <Chip label="Owner" on={desk.role === 'owner'} onPress={() => setRole('owner')} />
        <Chip label="Front desk" on={desk.role === 'desk'} onPress={() => setRole('desk')} />
      </Chips>
      <H>Time on the site</H>
      <Fact label="Now" value={deadline(now)} />
      <Row icon="clock-fast" title="Jump 1 hour" onPress={() => jump(HOUR)} />
      <Row icon="clock-fast" title="Jump 1 day" onPress={() => jump(DAY)} />
      {next && <Row icon="whistle-outline" title={`Jump to the cutoff for ${state.users[next.hostId].name}’s game`} sub={deadline(next.cutoffAt)} onPress={() => jump(next.cutoffAt - now + MINUTE)} />}
      <H>Try another turf</H>
      <Chips>{Object.values(state.venues).map((v) => <Chip key={v.id} label={v.name} on={v.id === venue.id} onPress={() => openTurf(v.id)} />)}</Chips>
      <H>Start again</H>
      <Button kind="plain" label="Reset all sample data" onPress={() => confirm({ title: 'Reset everything?', body: 'Everything you did on this device is cleared, on the player side and the turf side.', yes: 'Reset', onYes: reset })} />
    </Page>
  );
}
