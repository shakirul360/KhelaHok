import { useLocalSearchParams } from 'expo-router';
import { useStore } from '@/data/store';
import { clock, dateLabel, dayName, weekday } from '@/domain/time';
import { GameRow } from '@/ui/game-row';
import { Empty, H, Muted, Screen } from '@/ui/kit';

export default function WeeklyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state } = useStore();
  const w = state.weeklies.find((x) => x.id === id);
  if (!w) return <Screen title="Weekly booking"><Empty title="Not found" body="This weekly booking doesn’t exist any more." /></Screen>;
  const games = Object.values(state.games).filter((g) => w.bookingIds.includes(g.bookingId)).sort((a, b) => state.bookings[a.bookingId].start - state.bookings[b.bookingId].start);
  return (
    <Screen title={`${dayName(weekday(w.start))}s at ${clock(w.start)}`}>
      <Muted style={{ marginTop: 16 }}>Each week is its own game with its own players and deadline. Open one to invite players or cancel that week.</Muted>
      <H>{`${games.length} weeks`}</H>
      {games.map((g) => <GameRow key={g.id} game={g} mine />)}
      {w.breaks.length > 0 && <Muted style={{ marginTop: 14 }}>{`Skipped: ${w.breaks.map(dateLabel).join('; ')}`}</Muted>}
    </Screen>
  );
}
