import { useRouter } from 'expo-router';
import { slotsOn, taka } from '@/domain/engine';
import { DAY, MINUTE, clock, dateLabel, relativeDay, span, startOfDay, when } from '@/domain/time';
import { bookingsOf, gameOf, pitchesOf, slotUse } from '@/domain/venue';
import { Button, H, Muted, Row } from '@/ui/kit';
import { SlotRow } from '@/turf/slot-row';
import { useOwner } from '@/turf/store';
import { Columns, Figure, Figures, Page } from '@/turf/ui';

export default function Today() {
  const { state, now, venue } = useOwner();
  const router = useRouter();
  const today = startOfDay(now);
  const slots = pitchesOf(state, venue.id).flatMap((p) => slotsOn(state, p.id, today, 0)).sort((a, b) => a.start - b.start);
  const uses = slots.map((slot) => ({ slot, use: slotUse(state, slot) }));
  const next = uses.find((x) => x.slot.start > now && (x.use.kind === 'app' || x.use.kind === 'phone'));
  const freeLeft = uses.filter((x) => x.slot.start > now && x.use.kind === 'free').length;
  const booked = uses.filter((x) => x.use.kind === 'app' || x.use.kind === 'phone').length;

  const upcoming = bookingsOf(state, venue.id).filter((b) => b.start > now && b.status !== 'cancelled').map((b) => {
    const g = gameOf(state, b.id);
    return { b, g, paid: state.participations.filter((p) => p.gameId === g.id && p.status === 'confirmed').length };
  });
  const short = upcoming.filter(({ b, g, paid }) => g.status === 'covering' || (g.status === 'open' && paid < g.min && b.cutoffAt - now < 3 * DAY));
  const owed = Object.values(state.slotEdits ?? {}).filter((e) => e.status === 'booked' && !e.paid && slots.some((s) => s.id === e.slotId));
  const bookedAt = (id: string) => state.payments.find((p) => p.bookingId === id && (p.type === 'deposit' || p.type === 'full'))?.at ?? 0;
  const latest = upcoming.map((x) => ({ ...x, at: bookedAt(x.b.id) })).filter((x) => x.at > now - 2 * DAY).sort((a, b) => b.at - a.at).slice(0, 4);

  return (
    <Page title="Today" width={1120} right={<Muted size={16}>{dateLabel(now)}</Muted>}>
      <Figures>
        <Figure label="Next kick-off" value={next ? clock(next.slot.start) : 'None'} sub={next ? `in ${span(next.slot.start - now)}` : 'Nothing else booked today'} />
        <Figure label="Booked today" value={`${booked} of ${uses.filter((x) => x.use.kind !== 'closed').length}`} sub={`${freeLeft} still free`} />
        <Figure label="Needs a look" value={String(short.length + owed.length)} sub={short.length + owed.length ? 'Short games and money to collect' : 'All clear'} />
      </Figures>
      <Columns
        main={(
          <>
            <H>Today’s slots</H>
            {slots.map((slot) => <SlotRow key={slot.id} slot={slot} />)}
            {!slots.length && <Muted>You don’t offer any slots today.</Muted>}
            <Button kind="plain" icon="calendar-month" label="Open the calendar" style={{ marginTop: 12 }} onPress={() => router.navigate('/turf/calendar')} />
          </>
        )}
        side={(
          <>
            <H>Needs a look</H>
            {short.map(({ b, g, paid }) => (
              <Row
                key={b.id} icon="account-alert" onPress={() => router.push(`/turf/booking/${b.id}` as '/')}
                title={`${state.users[g.hostId].name} is ${g.min - paid} ${g.min - paid === 1 ? 'player' : 'players'} short`}
                sub={`${when(b.start, now)}. ${g.status === 'covering' ? `Players have ${span(g.coverUntil! - now)} to cover it` : `Decides in ${span(b.cutoffAt - now)}`}`}
              />
            ))}
            {owed.map((e) => {
              const slot = slots.find((s) => s.id === e.slotId)!;
              return (
                <Row
                  key={e.slotId} icon="cash" onPress={() => router.push(`/turf/slot/${encodeURIComponent(e.slotId)}` as '/')}
                  title={`Collect ${taka(slot.price)} from ${e.name}`} sub={`Phone booking, ${clock(slot.start)}`}
                />
              );
            })}
            {!short.length && !owed.length && <Muted>Nothing needs you right now.</Muted>}
            <H>New bookings</H>
            {latest.map(({ b, g, paid, at }) => (
              <Row
                key={b.id} icon="calendar-check" onPress={() => router.push(`/turf/booking/${b.id}` as '/')}
                title={`${state.users[g.hostId].name}, ${relativeDay(b.start, now)} ${clock(b.start)}`}
                sub={`Booked ${now - at < MINUTE ? 'just now' : `${span(now - at)} ago`}. ${paid} paid so far`}
              />
            ))}
            {!latest.length && <Muted>No new bookings in the last two days.</Muted>}
          </>
        )}
      />
    </Page>
  );
}
