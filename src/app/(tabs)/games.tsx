import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/data/store';
import { clock, dayName, weekday } from '@/domain/time';
import { GameRow } from '@/ui/game-row';
import { Button, Chip, Chips, Empty, H, Row, T } from '@/ui/kit';
import { color, space } from '@/ui/theme';

type View_ = 'upcoming' | 'past' | 'cancelled';

export default function MyGames() {
  const { state, now, me } = useStore();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const [view, setView] = useState<View_>('upcoming');
  const mine = state.participations.filter((p) => p.userId === me.id).map((p) => ({ p, g: state.games[p.gameId], b: state.bookings[state.games[p.gameId].bookingId] }));
  const lost = (x: (typeof mine)[number]) => x.g.status === 'cancelled' || ['refused', 'withdrawn', 'cancelled'].includes(x.p.status);
  const shown = mine
    .filter((x) => (view === 'cancelled' ? lost(x) : !lost(x) && (view === 'past' ? x.b.start <= now : x.b.start > now)))
    .sort((a, b) => (view === 'upcoming' ? a.b.start - b.b.start : b.b.start - a.b.start));

  return (
    <ScrollView style={{ backgroundColor: color.white }} contentContainerStyle={{ paddingTop: inset.top + 14, paddingHorizontal: space, paddingBottom: 32 }}>
      <T size={30} weight="heavy" accessibilityRole="header" style={{ marginBottom: 12 }}>My games</T>
      <Chips>
        {([['upcoming', 'Upcoming'], ['past', 'Past'], ['cancelled', 'Cancelled']] as const).map(([k, l]) => <Chip key={k} label={l} on={view === k} onPress={() => setView(k)} />)}
      </Chips>
      {shown.map((x) => <GameRow key={x.g.id} game={x.g} mine />)}
      {shown.length === 0 && (
        view === 'upcoming'
          ? <Empty title="Nothing booked yet" body="Join a game with places left, or book a turf and host." action={<Button label="Find a game" onPress={() => router.push('/')} />} />
          : <Empty title={view === 'past' ? 'No past games' : 'Nothing cancelled'} body={view === 'past' ? 'Games you’ve played show up here.' : 'Cancelled games and refused requests show up here.'} />
      )}
      {view === 'upcoming' && state.weeklies.length > 0 && <H>Weekly bookings</H>}
      {view === 'upcoming' && state.weeklies.map((w) => (
        <Row
          key={w.id} icon="repeat" title={`${dayName(weekday(w.start))}s at ${clock(w.start)}`}
          sub={`${state.venues[state.pitches[w.pitchId].venueId].name}, ${w.bookingIds.filter((b) => state.bookings[b].status !== 'cancelled' && state.bookings[b].start > now).length} weeks to play`}
          onPress={() => router.push(`/weekly/${w.id}`)}
        />
      ))}
    </ScrollView>
  );
}
