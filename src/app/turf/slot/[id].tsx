import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { getSlot, taka } from '@/domain/engine';
import { relativeDay, clock } from '@/domain/time';
import type { CutoffHours, Slot } from '@/domain/types';
import { closeSlot, endRegular, freeSlot, markBooked, regularSlots, setPaid, setSlotTerms, slotUse } from '@/domain/venue';
import { Button, Chip, Chips, Empty, Fact, Field, H, LinkText, Muted, Note, T } from '@/ui/kit';
import { useOwner } from '@/turf/store';
import { Page, useColour } from '@/turf/ui';

const digits = (text: string) => Number(text.replace(/\D/g, ''));

export default function SlotPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, now } = useOwner();
  const slot = getSlot(state, id);
  if (!slot) return <Page title="Slot" back="/turf/calendar"><Empty title="This slot isn’t on your calendar" body="You may have removed its kick-off time in Settings." /></Page>;
  const use = slotUse(state, slot);
  if (use.kind === 'app') return <Redirect href={`/turf/booking/${use.booking.id}` as '/'} />;
  return (
    <Page title={`${relativeDay(slot.start, now)}, ${clock(slot.start)}`} back="/turf/calendar" width={560}>
      <Fact label="Pitch" value={state.pitches[slot.pitchId].name} />
      <Fact label="Ends" value={clock(slot.end)} />
      <Fact label="Now" value={useColour[use.kind].label} />
      {use.kind === 'phone' && <Phone slot={slot} />}
      {use.kind === 'closed' && <Closed slot={slot} />}
      {use.kind === 'free' && (slot.start > now ? <Free slot={slot} /> : <Note>Nobody booked this slot.</Note>)}
    </Page>
  );
}

function Free({ slot }: { slot: Slot }) {
  const { act, now, venue, toast } = useOwner();
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [paid, setPaidNow] = useState(false);
  const [weeks, setWeeks] = useState(1);
  const [price, setPrice] = useState(String(slot.price));
  const cutoff = slot.cutoffHours ?? venue.cutoffHours;

  const book = () => {
    let booked = 0;
    const ok = act((s) => {
      const r = markBooked(s, slot.id, { name, phone, paid, weeks }, now);
      booked = r.booked;
      return r.state;
    });
    if (!ok) return;
    toast(weeks === 1 ? 'Marked as booked. Players can’t take it now.'
      : booked === weeks ? `Booked for ${weeks} weeks.` : `Booked for ${booked} weeks. ${weeks - booked === 1 ? 'One week was' : `${weeks - booked} weeks were`} already taken.`);
    router.back();
  };

  return (
    <>
      <H>Mark as booked</H>
      <Muted>For a booking you took by phone or at the gate.</Muted>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Who booked it" />
      <Field label="Mobile number, if you have it" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="01712 345678" />
      <T size={15} weight="medium" style={{ marginTop: 18, marginBottom: 8 }}>Payment</T>
      <Chips>
        <Chip label="Pays later" on={!paid} onPress={() => setPaidNow(false)} />
        <Chip label={weeks > 1 ? 'Paid the first week' : `Paid ${taka(slot.price)}`} on={paid} onPress={() => setPaidNow(true)} />
      </Chips>
      <T size={15} weight="medium" style={{ marginTop: 18, marginBottom: 8 }}>Repeat every week</T>
      <Chips>{[1, 4, 8].map((n) => <Chip key={n} label={n === 1 ? 'Just once' : `${n} weeks`} on={n === weeks} onPress={() => setWeeks(n)} />)}</Chips>
      <Button style={{ marginTop: 22 }} label="Mark as booked" disabled={!name.trim()} onPress={book} />

      <H>Price and cutoff for this slot</H>
      <Field label="Price in taka" value={price} onChangeText={setPrice} keyboardType="number-pad" />
      {digits(price) !== slot.price && (
        <Button
          kind="plain" style={{ marginTop: 12 }} label={`Set ${taka(digits(price))} for this slot`}
          onPress={() => act((s, t) => setSlotTerms(s, slot.id, { price: digits(price) }, t), 'Price changed for this slot only.')}
        />
      )}
      <T size={15} weight="medium" style={{ marginTop: 18, marginBottom: 8 }}>Players can cancel until</T>
      <Chips>
        {([48, 72] as CutoffHours[]).map((h) => (
          <Chip key={h} label={`${h} hours before`} on={h === cutoff} onPress={() => act((s, t) => setSlotTerms(s, slot.id, { cutoffHours: h }, t), 'Cutoff changed for this slot only.')} />
        ))}
      </Chips>

      <H>Close this slot</H>
      <Muted>Players won’t see it. You can reopen it at any time before it starts.</Muted>
      <Button
        kind="plain" style={{ marginTop: 12 }} label="Close slot"
        onPress={() => { if (act((s, t) => closeSlot(s, slot.id, t), 'Slot closed.')) router.back(); }}
      />
    </>
  );
}

function Phone({ slot }: { slot: Slot }) {
  const { state, act, now, confirm } = useOwner();
  const router = useRouter();
  const e = state.slotEdits?.[slot.id];
  const weeks = e?.regularId ? regularSlots(state, e.regularId).filter((x) => x.start > now) : [];
  const free = () => { if (act((s, t) => freeSlot(s, slot.id, t), 'The slot is free again.')) router.back(); };
  return (
    <>
      <Fact label="Name" value={e?.name ?? 'Not recorded'} />
      <Fact label="Mobile" value={e?.phone || 'Not recorded'} />
      <Fact label="Price" value={taka(slot.price)} />
      <Fact label="Payment" value={e?.paid ? 'Paid at the turf' : 'Not paid yet'} />
      {weeks.length > 1 && <Fact label="Repeats" value={`${weeks.length} more weeks booked`} />}
      <Button
        style={{ marginTop: 22 }} kind={e?.paid ? 'plain' : 'primary'} label={e?.paid ? 'Mark as not paid' : `Mark ${taka(slot.price)} as paid`}
        onPress={() => act((s) => setPaid(s, slot.id, !e?.paid), e?.paid ? 'Marked as not paid.' : 'Marked as paid.')}
      />
      {slot.start > now && (
        <>
          <H>If they cancel</H>
          <Muted>Freeing the slot puts it back in the player app straight away.</Muted>
          <Button
            kind="plain" style={{ marginTop: 12 }} label="Free this slot"
            onPress={() => confirm({ title: 'Free this slot?', body: `${e?.name ?? 'This booking'} comes off the calendar and players can book the slot.${e?.paid ? ` Give back the ${taka(slot.price)} yourself, since it was paid at the turf.` : ''}`, yes: 'Free the slot', no: 'Keep the booking', onYes: free })}
          />
          {weeks.length > 1 && (
            <LinkText
              label="Free every remaining week"
              onPress={() => confirm({
                title: `Free ${weeks.length} weeks?`, body: `All of ${e?.name}’s remaining weeks open to players.`, yes: 'Free every week', no: 'Keep the bookings',
                onYes: () => { if (act((s, t) => endRegular(s, e!.regularId!, t), 'Every remaining week is free.')) router.back(); },
              })}
            />
          )}
        </>
      )}
    </>
  );
}

function Closed({ slot }: { slot: Slot }) {
  const { state, act, now } = useOwner();
  const router = useRouter();
  const use = slotUse(state, slot);
  const closure = use.kind === 'closed' ? use.closure : undefined;
  if (closure) {
    return (
      <>
        <Note>{`The whole turf is closed on this day${closure.reason ? `: ${closure.reason}` : '.'}`}</Note>
        <Button kind="plain" style={{ marginTop: 16 }} label="See closures" onPress={() => router.push('/turf/notices')} />
      </>
    );
  }
  return slot.start > now
    ? <Button style={{ marginTop: 22 }} label="Reopen slot" onPress={() => act((s, t) => freeSlot(s, slot.id, t), 'The slot is open again.')} />
    : null;
}
