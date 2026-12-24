import { useState } from 'react';
import { taka, collected } from '@/domain/engine';
import { DAY, clock, dateLabel, relativeDay, startOfDay } from '@/domain/time';
import { bookedBetween, closeDays, gameOf, postNotice, removeClosure, removeNotice } from '@/domain/venue';
import { Button, Field, H, LinkText, Muted, Note, Row, Stepper } from '@/ui/kit';
import { useOwner } from '../store';
import { Columns, Page } from '../ui';

export default function Notices() {
  return (
    <Page title="Notices" width={1040}>
      <Columns main={<Closing />} side={<News />} />
    </Page>
  );
}

function Closing() {
  const { state, now, venue, act, confirm } = useOwner();
  const today = startOfDay(now);
  const [ahead, setAhead] = useState(1);
  const [days, setDays] = useState(1);
  const [reason, setReason] = useState('');
  const from = today + ahead * DAY;
  const to = from + (days - 1) * DAY;
  const hit = bookedBetween(state, venue.id, from, to, now);
  const refund = hit.app.reduce((n, b) => n + collected(state, gameOf(state, b.id).id), 0);
  const range = from === to ? dateLabel(from) : `${dateLabel(from)} to ${dateLabel(to)}`;
  const close = () => act((s, t) => closeDays(s, { venueId: venue.id, from, to, reason }, t), `Closed ${range}.`) && setReason('');
  const closures = (state.closures ?? []).filter((c) => c.venueId === venue.id && c.to >= today).sort((a, b) => a.from - b.from);
  return (
    <>
      <H style={{ marginTop: 10 }}>Close the turf</H>
      <Muted>For Eid, repairs or a private event. Players can’t book these days.</Muted>
      <Stepper label={`First day: ${relativeDay(from, now)}`} value={ahead} min={0} max={59} onChange={setAhead} />
      <Stepper label={days === 1 ? 'Closed for one day' : `Until ${dateLabel(to)}`} value={days} min={1} max={30} onChange={setDays} />
      <Field label="Reason players see" value={reason} onChangeText={setReason} placeholder="Closed for Eid" />
      {!!hit.app.length && (
        <Note tone="warn">{`${hit.app.length} ${hit.app.length === 1 ? 'game is' : 'games are'} booked in the app on these days. Closing cancels ${hit.app.length === 1 ? 'it' : 'them'} and gives back ${taka(refund)}.`}</Note>
      )}
      {!!hit.phone.length && (
        <Note>{`Call these phone bookings yourself: ${hit.phone.map((x) => `${state.slotEdits?.[x.id]?.name ?? 'Phone booking'} (${dateLabel(x.start)}, ${clock(x.start)})`).join(', ')}.`}</Note>
      )}
      <Button
        style={{ marginTop: 18 }} label={`Close ${range}`}
        onPress={() => (hit.app.length
          ? confirm({ title: `Close and cancel ${hit.app.length} ${hit.app.length === 1 ? 'game' : 'games'}?`, body: `Players get ${taka(refund)} back in full. Reopening the days later doesn’t bring the games back.`, yes: 'Close and refund', no: 'Stay open', onYes: close })
          : close())}
      />
      <H>Closed days</H>
      {closures.map((c) => (
        <Row
          key={c.id} icon="calendar-remove" title={c.from === c.to ? dateLabel(c.from) : `${dateLabel(c.from)} to ${dateLabel(c.to)}`} sub={c.reason || undefined}
          right={<LinkText label="Reopen" onPress={() => act((s) => removeClosure(s, c.id), 'Those days are open again.')} />}
        />
      ))}
      {!closures.length && <Muted>No closed days coming up.</Muted>}
    </>
  );
}

function News() {
  const { state, now, venue, act } = useOwner();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const notices = (state.venueNotices ?? []).filter((n) => n.venueId === venue.id);
  return (
    <>
      <H style={{ marginTop: 10 }}>Tell players something</H>
      <Muted>For players who have booked or played here. In this test version nothing is sent.</Muted>
      <Field label="Title" value={title} onChangeText={setTitle} placeholder="New lights on the pitch" />
      <Field label="Message" value={body} onChangeText={setBody} multiline placeholder="What players should know" />
      <Button
        style={{ marginTop: 18 }} label="Post notice" disabled={!title.trim()}
        onPress={() => { if (act((s, t) => postNotice(s, venue.id, title, body, t), 'Notice posted.')) { setTitle(''); setBody(''); } }}
      />
      <H>Posted</H>
      {notices.map((n) => (
        <Row
          key={n.id} icon="bullhorn" title={n.title} sub={[n.body, relativeDay(n.at, now)].filter(Boolean).join(' · ')}
          right={<LinkText label="Remove" onPress={() => act((s) => removeNotice(s, n.id), 'Notice removed.')} />}
        />
      ))}
      {!notices.length && <Muted>Nothing posted yet.</Muted>}
    </>
  );
}
