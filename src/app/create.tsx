import { Redirect, useRouter } from 'expo-router';
import { useStore } from '@/data/store';
import { getSlot, quote, shareFor, taka, weeklySlots } from '@/domain/engine';
import { HOUR, clock, dateLabel, dayName, weekday } from '@/domain/time';
import type { Slot } from '@/domain/types';
import { slotUse } from '@/domain/venue';
import { Button, Chip, Chips, Fact, Field, H, Muted, Note, Screen, Stepper } from '@/ui/kit';

export default function Create() {
  const { state, now, draft, setDraft } = useStore();
  const router = useRouter();
  const slot = draft && getSlot(state, draft.slotId);
  if (!draft || !slot) return <Redirect href="/book" />;
  const set = (d: Partial<typeof draft>) => setDraft({ ...draft, ...d });
  const venue = state.venues[slot.venueId];
  const pitch = state.pitches[slot.pitchId];
  const q = quote(slot, venue, now);
  const weeks = weeklySlots(state, slot.id, draft.weeks);
  const playing = weeks.filter((w) => !w.taken && !draft.breaks.includes(w.start));
  const weekLabel = (w: Slot) => {
    if (w.taken) return `${dateLabel(w.start)}, ${slotUse(state, w).kind === 'closed' ? 'closed' : 'booked'}`;
    return w.price === slot.price ? dateLabel(w.start) : `${dateLabel(w.start)}, ${taka(w.price)}`;
  };
  const invited = (ids: string[]) => ids.every((x) => draft.inviteIds.includes(x));
  const toggle = (ids: string[]) => set({
    inviteIds: invited(ids) ? draft.inviteIds.filter((x) => !ids.includes(x)) : [...new Set([...draft.inviteIds, ...ids])],
  });

  return (
    <Screen
      title="Set up your game"
      footer={<Button label={`Continue to pay`} disabled={draft.weeks > 1 && playing.length < 2} onPress={() => router.push('/pay?kind=book')} />}
    >
      <H>{`${venue.name}, ${pitch.name}`}</H>
      <Fact label="Kick-off" value={`${dateLabel(slot.start)}, ${clock(slot.start)}`} />
      <Fact label="Turf price" value={taka(slot.price)} />

      <H>Players</H>
      <Stepper label="Minimum to play" value={draft.min} min={4} max={draft.max} onChange={(min) => set({ min })} />
      <Stepper label="Maximum" value={draft.max} min={draft.min} max={pitch.side * 2 + 4} onChange={(max) => set({ max })} />
      <Fact label="Each player pays" value={taka(shareFor(slot.price, draft.min))} />
      <Muted style={{ marginTop: 8 }}>
        {draft.max > draft.min
          ? `If all ${draft.max} join, everyone gets money back after kick-off and pays about ${taka(slot.price / draft.max)}.`
          : 'The share is the turf price split between the minimum number of players.'}
      </Muted>

      <H>Who can join</H>
      <Chips>
        <Chip label="Anyone can ask" on={draft.visibility === 'public'} onPress={() => set({ visibility: 'public' })} />
        <Chip label="Only people I invite" on={draft.visibility === 'invite'} onPress={() => set({ visibility: 'invite' })} />
      </Chips>
      {(state.groups.length > 0 || state.teammates.length > 0) && (
        <>
          <H>Invite now</H>
          <Chips>
            {state.groups.filter((g) => g.memberIds.length).map((g) => <Chip key={g.id} label={`${g.name} (${g.memberIds.length})`} on={invited(g.memberIds)} onPress={() => toggle(g.memberIds)} />)}
            {state.teammates.map((id) => <Chip key={id} label={state.users[id].name} on={invited([id])} onPress={() => toggle([id])} />)}
          </Chips>
        </>
      )}

      <H>How often</H>
      <Chips>
        {([[1, 'Just once'], [4, 'Weekly for 4 weeks'], [8, 'Weekly for 8 weeks']] as const).map(([n, l]) => (
          <Chip key={n} label={l} on={draft.weeks === n} disabled={n > 1 && q.mode === 'full'} onPress={() => set({ weeks: n, breaks: [] })} />
        ))}
      </Chips>
      {q.mode === 'full' && <Muted style={{ marginTop: 8 }}>Weekly bookings start with a slot that’s still before its cancellation deadline.</Muted>}
      {draft.weeks > 1 && (
        <>
          <Muted style={{ marginVertical: 10 }}>{`Every ${dayName(weekday(slot.start))} at ${clock(slot.start)}. Tap a week to skip it.`}</Muted>
          <Chips>
            {weeks.map((w) => (
              <Chip
                key={w.id} disabled={w.taken || w.start === slot.start} on={playing.includes(w)}
                label={weekLabel(w)}
                onPress={() => set({ breaks: draft.breaks.includes(w.start) ? draft.breaks.filter((x) => x !== w.start) : [...draft.breaks, w.start] })}
              />
            ))}
          </Chips>
          {playing.some((w) => w.price !== slot.price) && <Muted style={{ marginTop: 10 }}>Some weeks have a different price, so each player’s share changes in those weeks.</Muted>}
        </>
      )}

      <Field label="Note for players (optional)" value={draft.note} onChangeText={(note) => set({ note })} multiline maxLength={140} placeholder="Level, bibs, what to bring" />
      {q.mode === 'full' && (
        <Note tone="warn">{`This slot is past ${venue.name}’s ${Math.round((slot.start - q.cutoffAt) / HOUR)}-hour cancellation deadline. You pay the full ${taka(slot.price)} now and can’t cancel. Players’ shares come back to you after kick-off.`}</Note>
      )}
    </Screen>
  );
}
