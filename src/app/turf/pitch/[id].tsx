import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { kickOffs } from '@/domain/engine';
import { dayName, hourClock } from '@/domain/time';
import type { Pitch } from '@/domain/types';
import { roomFor, savePitch, setKickOffs } from '@/domain/venue';
import { Button, Chip, Chips, Field, H, LinkText, Muted, T } from '@/ui/kit';
import { useOwner } from '@/turf/store';
import { Columns, Page } from '@/turf/ui';

const number = (text: string) => Number(text.replace(/\D/g, ''));

export default function PitchPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, desk } = useOwner();
  const p = state.pitches[id];
  if (!p || desk.role !== 'owner') return <Redirect href="/turf" />;
  return (
    <Page title={p.name} back="/turf/settings" width={1040}>
      <Columns main={<Times pitch={p} />} side={<Prices pitch={p} />} />
    </Page>
  );
}

function Prices({ pitch }: { pitch: Pitch }) {
  const { act } = useOwner();
  const [name, setName] = useState(pitch.name);
  const [side, setSide] = useState(pitch.side);
  const [base, setBase] = useState(String(pitch.basePrice));
  const [peak, setPeak] = useState(String(pitch.peakPrice));
  const next = { name, side, basePrice: number(base), peakPrice: number(peak) };
  const same = name === pitch.name && side === pitch.side && next.basePrice === pitch.basePrice && next.peakPrice === pitch.peakPrice;
  return (
    <>
      <H style={{ marginTop: 10 }}>Pitch and prices</H>
      <Field label="Name" value={name} onChangeText={setName} />
      <T size={15} weight="medium" style={{ marginTop: 18, marginBottom: 8 }}>Size</T>
      <Chips>{([5, 6, 7] as const).map((n) => <Chip key={n} label={`${n}v${n}`} on={n === side} onPress={() => setSide(n)} />)}</Chips>
      <Field label="Weekday daytime, in taka" value={base} onChangeText={setBase} keyboardType="number-pad" />
      <Field label="From 5 PM, and all Friday and Saturday" value={peak} onChangeText={setPeak} keyboardType="number-pad" />
      <Muted style={{ marginTop: 10 }}>The price is for the whole pitch for 90 minutes. Games already booked keep their price.</Muted>
      <Button style={{ marginTop: 18 }} label="Save" disabled={same} onPress={() => act((s) => savePitch(s, pitch.id, next), 'Saved for new bookings.')} />
    </>
  );
}

function Times({ pitch }: { pitch: Pitch }) {
  const { act } = useOwner();
  const [day, setDay] = useState(5);
  const [adding, setAdding] = useState(false);
  const starts = kickOffs(pitch, day);
  const set = (days: number[], next: number[], done: string) => act((s) => setKickOffs(s, pitch.id, days, next), done);
  return (
    <>
      <H style={{ marginTop: 10 }}>Kick-off times</H>
      <Muted>Each slot lasts 90 minutes. Games already booked stay on the calendar.</Muted>
      <View style={{ marginTop: 14 }}>
        <Chips>{[0, 1, 2, 3, 4, 5, 6].map((d) => <Chip key={d} label={dayName(d).slice(0, 3)} on={d === day} onPress={() => { setDay(d); setAdding(false); }} />)}</Chips>
      </View>
      <T size={18} weight="bold" style={{ marginTop: 20 }}>{`${dayName(day)}s`}</T>
      {starts.map((h) => (
        <View key={h} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, maxWidth: 420 }}>
          <T size={19} weight="slab" style={{ width: 110 }}>{hourClock(h)}</T>
          <Muted style={{ flex: 1 }}>{`to ${hourClock(h + 1.5)}`}</Muted>
          <LinkText label="Remove" onPress={() => set([day], starts.filter((x) => x !== h), `${hourClock(h)} removed on ${dayName(day)}s.`)} />
        </View>
      ))}
      {!starts.length && <Muted style={{ marginTop: 8 }}>{`Closed on ${dayName(day)}s.`}</Muted>}
      {adding ? (
        <View style={{ marginTop: 14 }}>
          <T size={15} weight="medium" style={{ marginBottom: 8 }}>Times that still fit</T>
          <Chips>
            {roomFor(starts).map((h) => <Chip key={h} label={hourClock(h)} onPress={() => { set([day], [...starts, h], `${hourClock(h)} added on ${dayName(day)}s.`); setAdding(false); }} />)}
          </Chips>
          {!roomFor(starts).length && <Muted>The day is full. Remove a time first.</Muted>}
        </View>
      ) : <LinkText label="Add a time" onPress={() => setAdding(true)} />}
      <Button kind="plain" style={{ marginTop: 10, alignSelf: 'flex-start' }} label="Use these times every day" onPress={() => set([0, 1, 2, 3, 4, 5, 6], starts, 'Every day now has these times.')} />
    </>
  );
}
