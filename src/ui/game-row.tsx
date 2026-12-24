import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useStore } from '@/data/store';
import { paidPlayers, participation, placesLeft, taka } from '@/domain/engine';
import { clock, relativeDay } from '@/domain/time';
import type { Game } from '@/domain/types';
import { PlaceStrip } from './art';
import { Muted, T } from './kit';
import { color } from './theme';

export function statusText(status: Game['status']) {
  return { open: 'Filling up', covering: 'Short of players', confirmed: 'Game on', cancelled: 'Cancelled', played: 'Played' }[status];
}

export function GameRow({ game, mine }: { game: Game; mine?: boolean }) {
  const { state, now, me } = useStore();
  const router = useRouter();
  const b = state.bookings[game.bookingId];
  const venue = state.venues[b.venueId];
  const pitch = state.pitches[b.pitchId];
  const left = placesLeft(state, game);
  const p = participation(state, game.id, me.id);
  const [time, half] = clock(b.start).split(' ');
  const my = game.hostId === me.id && game.status !== 'cancelled' ? 'You’re hosting' : p && ({
    invited: 'You’re invited', requested: 'Waiting for the host', accepted: 'Pay to keep your place', confirmed: 'You’re in',
    refused: 'Request refused', withdrawn: 'You left', cancelled: 'Cancelled',
  } as const)[p.status];

  return (
    <Pressable
      accessibilityRole="link" onPress={() => router.push(`/game/${game.id}`)}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 16, paddingVertical: 16, borderBottomWidth: 1, borderColor: color.line, opacity: pressed ? 0.7 : 1 })}
    >
      <View style={{ width: 74 }}>
        <T size={26} weight="heavy" color={color.green}>{time}</T>
        <T size={14} weight="medium">{half}</T>
        <Muted size={14}>{relativeDay(b.start, now)}</Muted>
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <T size={17} weight="bold" numberOfLines={1}>{venue.name}</T>
        <Muted>{`${venue.area}, ${pitch.side}-a-side`}</Muted>
        <PlaceStrip filled={paidPlayers(state, game.id).length} max={game.max} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 2 }}>
          {mine
            ? <T size={15} weight="medium" color={p?.status === 'accepted' ? color.amber : color.green}>{my}</T>
            : <T size={15} weight="medium" color={left <= 3 && left > 0 ? color.red : color.ink}>{left === 0 ? 'Full' : left === 1 ? '1 place left' : `${left} places left`}</T>}
          <T size={15} weight="bold" color={mine && game.status === 'covering' ? color.amber : color.ink}>{mine ? statusText(game.status) : taka(game.share)}</T>
        </View>
      </View>
    </Pressable>
  );
}
