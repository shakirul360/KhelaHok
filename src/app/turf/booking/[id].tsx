import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { collected, taka, venueCancel } from '@/domain/engine';
import { clock, deadline, relativeDay } from '@/domain/time';
import { gameOf } from '@/domain/venue';
import { PlaceStrip } from '@/ui/art';
import { Button, Chip, Chips, Empty, Fact, H, Initials, Muted, Note, Row, T } from '@/ui/kit';
import { useOwner } from '@/turf/store';
import { Columns, Page } from '@/turf/ui';

const REASONS = ['The pitch is flooded.', 'The lights are broken.', 'The pitch is under repair.', 'The turf has to close.'];

export default function BookingPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, now, act, confirm } = useOwner();
  const router = useRouter();
  const [reason, setReason] = useState(REASONS[0]);
  const b = state.bookings[id];
  if (!b) return <Page title="Booking" back="/turf/calendar"><Empty title="This booking isn’t here" body="Go back to the calendar and pick another." /></Page>;
  const g = gameOf(state, b.id);
  const host = state.users[b.hostId];
  const paid = state.participations.filter((p) => p.gameId === g.id && p.status === 'confirmed');
  const held = collected(state, g.id);
  const live = b.start > now && b.status !== 'cancelled';
  const over = b.status === 'cancelled';
  const left = g.min - paid.length;

  const status = over
    ? { host: 'Cancelled by the host', venue: 'Cancelled by you', system: 'Cancelled: too few players paid' }[b.cancelledBy!]
    : g.status === 'played' ? 'Played' : b.start <= now ? 'Playing now' : g.status === 'confirmed' ? 'Game on' : g.status === 'covering' ? 'Players are covering a gap' : 'Filling up';

  return (
    <Page title={`${relativeDay(b.start, now)}, ${clock(b.start)}`} back="/turf/calendar" width={1000}>
      <Columns
        main={(
          <>
            <Fact label="Status" value={status} />
            <Fact label="Host" value={host.name} />
            <Fact label="Host’s mobile" value={host.phone} />
            <Fact label="Pitch" value={state.pitches[b.pitchId].name} />
            <Fact label="Ends" value={clock(b.end)} />
            {b.weeklyId && <Fact label="Repeats" value="Weekly booking" />}
            {live && g.status === 'open' && (
              <Note tone={left > 0 ? 'warn' : 'plain'}>
                {left > 0
                  ? `${left} more must pay by ${deadline(b.cutoffAt)}. If they don’t, the players here get 2 hours to cover the gap, or the slot opens again and you keep ${taka(b.depositCut)}.`
                  : `Enough players have paid. The game is confirmed on ${deadline(b.cutoffAt)}.`}
              </Note>
            )}
            <H>Money</H>
            <Fact label="Price" value={taka(b.price)} />
            {!over && <Fact label="Paid by players so far" value={taka(held)} />}
            {over
              ? <Fact label="You keep" value={taka(b.cancelledBy === 'venue' ? 0 : b.depositCut)} />
              : b.mode === 'full' ? <Fact label="Booked after the cutoff" value="Paid in full, can’t cancel" />
                : <Fact label="If the host cancels in time" value={`You keep ${taka(b.depositCut)} of the ${taka(b.deposit)} deposit`} />}
          </>
        )}
        side={!over && (
          <>
            <H>{`Players paid: ${paid.length} of ${g.max}`}</H>
            <PlaceStrip filled={paid.length} max={g.max} />
            <Muted style={{ marginTop: 6 }}>{`The game needs at least ${g.min}.`}</Muted>
            <View style={{ marginTop: 6 }}>
              {paid.map((p) => (
                <Row key={p.userId} left={<Initials name={state.users[p.userId].name} size={36} />} title={state.users[p.userId].name} sub={p.userId === g.hostId ? 'Host' : undefined} right={<T weight="medium">{taka(p.paid)}</T>} />
              ))}
            </View>
          </>
        )}
      />
      {live && (
        <View style={{ maxWidth: 560 }}>
          <H>If you can’t host this game</H>
          <Muted style={{ marginBottom: 10 }}>{`Everyone gets their money back in full, ${taka(held)} in all, and you keep nothing. Players see the reason you pick.`}</Muted>
          <Chips>{REASONS.map((r) => <Chip key={r} label={r.slice(0, -1)} on={r === reason} onPress={() => setReason(r)} />)}</Chips>
          <Button
            kind="plain" style={{ marginTop: 16 }} label="Cancel this game"
            onPress={() => confirm({
              title: `Cancel ${host.name}’s game?`, body: `Players get ${taka(held)} back in all and are told: “${reason}” You can’t undo this.`, yes: 'Cancel and refund', no: 'Keep the game',
              onYes: () => { if (act((s, t) => venueCancel(s, g.id, t, reason), 'Game cancelled. Everyone was refunded.')) router.replace('/turf/calendar'); },
            })}
          />
        </View>
      )}
    </Page>
  );
}
