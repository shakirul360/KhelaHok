import { useStore } from '@/data/store';
import { venueCancel } from '@/domain/engine';
import { DAY, HOUR, MINUTE, deadline } from '@/domain/time';
import { Button, Fact, H, Muted, Row, Screen } from '@/ui/kit';

export default function TestTools() {
  const { state, now, me, act, reset, confirm } = useStore();
  const jump = (ms: number) => act((s) => ({ ...s, clockOffset: s.clockOffset + ms }), 'Time moved forward.');
  const mine = Object.values(state.games).filter((g) => g.hostId === me.id && ['open', 'covering', 'confirmed'].includes(g.status))
    .sort((a, b) => state.bookings[a.bookingId].start - state.bookings[b.bookingId].start)[0];
  const b = mine && state.bookings[mine.bookingId];
  return (
    <Screen title="Test tools">
      <Muted style={{ marginTop: 16 }}>These are only in the test version. Sample players reply to you on their own after a few seconds.</Muted>
      <H>Time in the app</H>
      <Fact label="Now" value={deadline(now)} />
      <Row icon="clock-fast" title="Jump 1 hour" onPress={() => jump(HOUR)} />
      <Row icon="clock-fast" title="Jump 1 day" onPress={() => jump(DAY)} />
      {b && now < b.cutoffAt && <Row icon="whistle-outline" title="Jump to my next game’s cutoff" sub={deadline(b.cutoffAt)} onPress={() => jump(b.cutoffAt - now + MINUTE)} />}
      {b && now < b.end && now >= b.cutoffAt && <Row icon="flag-checkered" title="Jump to the end of my next game" sub={deadline(b.end)} onPress={() => jump(b.end - now + MINUTE)} />}
      {b && now < b.start && <Row icon="stadium-variant" title="Turf cancels my next game" sub="Everyone is refunded in full" onPress={() => act((s, t) => venueCancel(s, mine.id, t), 'The turf cancelled the game.')} />}
      <H>Start again</H>
      <Button kind="plain" label="Reset all sample data" onPress={() => confirm({ title: 'Reset everything?', body: 'Your games, payments and profile on this device are cleared.', yes: 'Reset', onYes: reset })} />
    </Screen>
  );
}
