import { useLocalSearchParams, useRouter } from 'expo-router';
import { entriesFor, taka } from '@/domain/engine';
import { deadline } from '@/domain/time';
import { cancelTournament } from '@/domain/venue';
import { Button, Empty, Fact, H, Muted, Row } from '@/ui/kit';
import { useOwner } from '@/turf/store';
import { Page } from '@/turf/ui';

export default function TournamentPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, now, act, confirm } = useOwner();
  const router = useRouter();
  const t = state.tournaments[id];
  if (!t) return <Page title="Tournament" back="/turf/tournaments"><Empty title="This tournament isn’t here" body="It may have been cancelled." /></Page>;
  const entries = entriesFor(state, id);
  return (
    <Page title={t.name} back="/turf/tournaments">
      <Fact label="Starts" value={deadline(t.startsAt)} />
      <Fact label={now < t.deadline ? 'Entries close' : 'Entries closed'} value={deadline(t.deadline)} />
      <Fact label="Format" value={`${t.side}v${t.side}`} />
      <Fact label="Entry fee" value={taka(t.fee)} />
      <Fact label="Paid so far" value={taka(entries.length * t.fee)} />
      {!!t.about && <Muted style={{ marginTop: 14 }}>{t.about}</Muted>}
      <H>{`Teams: ${entries.length} of ${t.maxTeams}`}</H>
      {entries.map((e) => (
        <Row key={e.id} icon="shield-half-full" title={e.teamName} sub={`Captain ${state.users[e.captainId].name}, ${state.users[e.captainId].phone}. ${new Set([e.captainId, ...e.memberIds]).size} players`} />
      ))}
      {!entries.length && <Muted>No teams have entered yet.</Muted>}
      {t.startsAt > now && (
        <Button
          kind="plain" style={{ marginTop: 26, alignSelf: 'flex-start' }} label="Cancel tournament"
          onPress={() => confirm({
            title: `Cancel ${t.name}?`, body: entries.length ? `${entries.length} teams get ${taka(entries.length * t.fee)} back in all. You can’t undo this.` : 'It disappears from the player app.', yes: 'Cancel tournament', no: 'Keep it',
            onYes: () => { if (act((s, n) => cancelTournament(s, id, n), 'Tournament cancelled.')) router.replace('/turf/tournaments'); },
          })}
        />
      )}
    </Page>
  );
}
