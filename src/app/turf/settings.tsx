import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { taka } from '@/domain/engine';
import type { CutoffHours, Staff } from '@/domain/types';
import { addPitch, addStaff, pitchesOf, removeStaff, setRules, staffOf } from '@/domain/venue';
import { Button, Chip, Chips, Fact, Field, H, LinkText, Muted, Note, Row, T } from '@/ui/kit';
import { useOwner } from '@/turf/store';
import { Columns, Page } from '@/turf/ui';

const number = (text: string) => Number(text.replace(/\D/g, ''));

export default function Settings() {
  const { desk } = useOwner();
  if (desk.role !== 'owner') return <Redirect href="/turf" />;
  return (
    <Page title="Settings" width={1040}>
      <Columns main={<><Rules /><Pitches /></>} side={<Team />} />
    </Page>
  );
}

function Rules() {
  const { venue, act } = useOwner();
  const [deposit, setDeposit] = useState(String(venue.deposit));
  const label = { marginTop: 18, marginBottom: 8 };
  return (
    <>
      <H style={{ marginTop: 10 }}>Booking rules</H>
      <Fact label="Address" value={venue.address} />
      <T size={15} weight="medium" style={label}>Hosts can cancel until</T>
      <Chips>{([48, 72] as CutoffHours[]).map((h) => <Chip key={h} label={`${h} hours before`} on={h === venue.cutoffHours} onPress={() => act((s) => setRules(s, venue.id, { cutoffHours: h }), 'Saved for new bookings.')} />)}</Chips>
      <Field label="Deposit in taka" value={deposit} onChangeText={setDeposit} keyboardType="number-pad" />
      {number(deposit) !== venue.deposit && (
        <Button kind="plain" style={{ marginTop: 12 }} label={`Set the deposit to ${taka(number(deposit))}`} onPress={() => act((s) => setRules(s, venue.id, { deposit: number(deposit) }), 'Saved for new bookings.')} />
      )}
      <T size={15} weight="medium" style={label}>You keep, when a game is cancelled</T>
      <Chips>{([25, 50] as const).map((n) => <Chip key={n} label={`${n}% of the deposit`} on={n === venue.depositCutPct} onPress={() => act((s) => setRules(s, venue.id, { depositCutPct: n }), 'Saved for new bookings.')} />)}</Chips>
      <Note>{`A host pays ${taka(venue.deposit)} to hold a slot. If the game is cancelled, you keep ${taka((venue.deposit * venue.depositCutPct) / 100)} and the rest goes back. Games already booked keep their old terms.`}</Note>
    </>
  );
}

function Pitches() {
  const { state, venue, act } = useOwner();
  const router = useRouter();
  const list = pitchesOf(state, venue.id);
  const first = list[0];
  return (
    <>
      <H>Pitches</H>
      {list.map((p) => (
        <Row
          key={p.id} icon="soccer-field" title={p.name} onPress={() => router.push(`/turf/pitch/${p.id}` as '/')}
          sub={p.basePrice === p.peakPrice ? `${taka(p.basePrice)} a slot` : `${taka(p.basePrice)}, or ${taka(p.peakPrice)} at busy times`}
        />
      ))}
      <LinkText
        label="Add a pitch"
        onPress={() => act((s) => addPitch(s, venue.id, { name: `Pitch ${list.length + 1}`, side: first.side, basePrice: first.basePrice, peakPrice: first.peakPrice }), `Pitch ${list.length + 1} added. Open it to set its name and prices.`)}
      />
    </>
  );
}

const ROLE: Record<Staff['role'], string> = { owner: 'Owner, sees everything', desk: 'Front desk, no earnings or settings' };

function Team() {
  const { state, venue, act, confirm } = useOwner();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<Staff['role']>('desk');
  return (
    <>
      <H style={{ marginTop: 10 }}>Staff</H>
      {staffOf(state, venue.id).map((x) => (
        <Row
          key={x.id} icon="account" title={x.name} sub={`${ROLE[x.role]}. ${x.phone}`}
          right={<LinkText label="Remove" onPress={() => confirm({ title: `Remove ${x.name}?`, body: 'They can’t sign in to this turf any more.', yes: 'Remove', onYes: () => act((s) => removeStaff(s, x.id), 'Removed.') })} />}
        />
      ))}
      <Field label="Name" value={name} onChangeText={setName} placeholder="Who is joining" />
      <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="01712 345678" />
      <T size={15} weight="medium" style={{ marginTop: 18, marginBottom: 8 }}>What they can see</T>
      <Chips>{(['desk', 'owner'] as const).map((r) => <Chip key={r} label={r === 'desk' ? 'Front desk' : 'Owner'} on={r === role} onPress={() => setRole(r)} />)}</Chips>
      <Button
        kind="plain" style={{ marginTop: 14 }} label="Add to staff" disabled={!name.trim() || !phone}
        onPress={() => { if (act((s) => addStaff(s, { venueId: venue.id, name, phone, role }), 'Added.')) { setName(''); setPhone(''); } }}
      />
      <Muted style={{ marginTop: 10 }}>They sign in with this number.</Muted>
    </>
  );
}
