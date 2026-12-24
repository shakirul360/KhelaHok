import { useRouter } from 'expo-router';
import { useStore } from '@/data/store';
import { entriesFor, taka } from '@/domain/engine';
import { dateLabel } from '@/domain/time';
import { Muted, Row, Screen } from '@/ui/kit';

export default function Tournaments() {
  const { state } = useStore();
  const router = useRouter();
  return (
    <Screen title="Tournaments">
      <Muted style={{ marginVertical: 14 }}>Enter as a team and pay one fee. The turf makes the draw and runs the day.</Muted>
      {Object.values(state.tournaments).sort((a, b) => a.startsAt - b.startsAt).map((t) => (
        <Row key={t.id} icon="trophy-outline" title={t.name} onPress={() => router.push(`/tournaments/${t.id}`)}
          sub={`${dateLabel(t.startsAt)}, ${state.venues[t.venueId].area}. ${t.maxTeams - entriesFor(state, t.id).length} team places left, ${taka(t.fee)}`} />
      ))}
    </Screen>
  );
}
