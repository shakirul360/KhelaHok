import { useRouter } from 'expo-router';
import { useState } from 'react';
import { entriesFor, taka } from '@/domain/engine';
import { DAY, HOUR, dateLabel, deadline, startOfDay } from '@/domain/time';
import { addTournament, pitchesOf } from '@/domain/venue';
import { Button, Empty, Fact, Field, H, Muted, Row, Stepper } from '@/ui/kit';
import { useOwner } from '@/turf/store';
import { Page } from '@/turf/ui';

export default function Tournaments() {
  const { state, now, venue } = useOwner();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const list = Object.values(state.tournaments).filter((t) => t.venueId === venue.id).sort((a, b) => a.startsAt - b.startsAt);
  return (
    <Page title="Tournaments">
      <Muted size={16}>Teams enter and pay in the app. You run the draw and the matches yourself.</Muted>
      {list.map((t) => (
        <Row
          key={t.id} icon="trophy" title={t.name} onPress={() => router.push(`/turf/tournaments/${t.id}` as '/')}
          sub={`${dateLabel(t.startsAt)}. ${entriesFor(state, t.id).length} of ${t.maxTeams} teams, ${taka(t.fee)} each${now >= t.deadline ? '. Entries closed' : ''}`}
        />
      ))}
      {!list.length && !adding && <Empty title="No tournaments yet" body="Set a date, an entry fee and a team limit, and players can enter from the app." />}
      {adding ? <Add done={() => setAdding(false)} /> : <Button style={{ marginTop: 20, alignSelf: 'flex-start' }} icon="plus" label="Add a tournament" onPress={() => setAdding(true)} />}
    </Page>
  );
}

function Add({ done }: { done: () => void }) {
  const { state, now, venue, act } = useOwner();
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');
  const [fee, setFee] = useState('');
  const [teams, setTeams] = useState(8);
  const [inDays, setInDays] = useState(21);
  const [hour, setHour] = useState(9);
  const [closes, setCloses] = useState(3);
  const startsAt = startOfDay(now) + inDays * DAY + hour * HOUR;
  const closesAt = startOfDay(startsAt) - closes * DAY + 20 * HOUR;
  const save = () => act((s, t) => addTournament(s, {
    venueId: venue.id, name, about, fee: Number(fee.replace(/\D/g, '')), maxTeams: teams, side: pitchesOf(state, venue.id)[0].side, startsAt, deadline: closesAt,
  }, t).state, 'Tournament published.') && done();
  return (
    <>
      <H>New tournament</H>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Winter Cup" />
      <Field label="Entry fee for each team, in taka" value={fee} onChangeText={setFee} keyboardType="number-pad" placeholder="5000" />
      <Field label="About" value={about} onChangeText={setAbout} multiline placeholder="Format, prizes and anything teams should bring" />
      <Stepper label="Teams" value={teams} min={2} max={64} onChange={setTeams} />
      <Stepper label="Days from today" value={inDays} min={2} max={120} onChange={setInDays} />
      <Stepper label="Starts at (hour of the day)" value={hour} min={6} max={21} onChange={setHour} />
      <Stepper label="Entries close, days before" value={closes} min={1} max={14} onChange={setCloses} />
      <Fact label="Starts" value={deadline(startsAt)} />
      <Fact label="Entries close" value={deadline(closesAt)} />
      <Muted style={{ marginTop: 14 }}>A tournament doesn’t block your calendar. Close the slots you need for it there.</Muted>
      <Button style={{ marginTop: 18 }} label="Publish" disabled={!name.trim() || !fee} onPress={save} />
      <Button kind="plain" style={{ marginTop: 10 }} label="Discard" onPress={done} />
    </>
  );
}
