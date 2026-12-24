import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useStore } from '@/data/store';
import { entriesFor, taka } from '@/domain/engine';
import { clock, dateLabel, deadline } from '@/domain/time';
import { Button, Chip, Chips, Empty, Fact, Field, H, Muted, Note, Row, Screen, T } from '@/ui/kit';

export default function TournamentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, now, me } = useStore();
  const router = useRouter();
  const [team, setTeam] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const t = state.tournaments[id];
  if (!t) return <Screen title="Tournament"><Empty title="Not found" body="This tournament isn’t listed any more." /></Screen>;
  const entries = entriesFor(state, id);
  const mine = entries.find((e) => e.captainId === me.id);
  const open = now < t.deadline && entries.length < t.maxTeams;
  const need = t.side - 1 - picked.length;

  return (
    <Screen
      title={t.name}
      footer={!mine && open && (
        <Button label={need > 0 ? `Pick ${need} more ${need === 1 ? 'player' : 'players'}` : `Continue to pay ${taka(t.fee)}`} disabled={need > 0 || !team.trim()}
          onPress={() => router.push({ pathname: '/pay', params: { kind: 'entry', id, team: team.trim(), members: picked.join(',') } })} />
      )}
    >
      <T style={{ marginVertical: 14 }}>{t.about}</T>
      <Fact label="Starts" value={`${dateLabel(t.startsAt)}, ${clock(t.startsAt)}`} />
      <Fact label="Where" value={`${state.venues[t.venueId].name}, ${state.venues[t.venueId].area}`} />
      <Fact label="Format" value={`${t.side}-a-side`} />
      <Fact label="Entry fee" value={`${taka(t.fee)} a team`} />
      <Fact label="Entries close" value={deadline(t.deadline)} />
      {mine && <Note>{`${mine.teamName} is entered with ${new Set([mine.captainId, ...mine.memberIds]).size} players. The turf will post the draw before the first game.`}</Note>}
      {!mine && !open && <Note>Entries are closed.</Note>}
      {!mine && open && (
        <>
          <H>Your team</H>
          <Field label="Team name" value={team} onChangeText={setTeam} maxLength={30} />
          <Muted style={{ marginVertical: 12 }}>{`You need ${t.side} players, including you.`}</Muted>
          <Chips>
            {state.groups.filter((g) => g.memberIds.length).map((g) => <Chip key={g.id} label={`All of ${g.name}`} onPress={() => setPicked([...new Set([...picked, ...g.memberIds])])} />)}
            {state.teammates.map((u) => <Chip key={u} label={state.users[u].name} on={picked.includes(u)} onPress={() => setPicked(picked.includes(u) ? picked.filter((x) => x !== u) : [...picked, u])} />)}
          </Chips>
          {state.teammates.length < t.side - 1 && <Row icon="account-plus-outline" title="Add more teammates" sub={`You have ${state.teammates.length} saved`} onPress={() => router.push('/teammates')} />}
        </>
      )}
      <H>{`${entries.length} of ${t.maxTeams} teams`}</H>
      {entries.map((e) => <Row key={e.id} icon="shield-outline" title={e.teamName} sub={e.captainId === me.id ? 'Your team' : `Captain: ${state.users[e.captainId].name}`} />)}
    </Screen>
  );
}
