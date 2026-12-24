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
      style={({ pressed }) => ({ flexDirection: 'row', gap: 14, paddingVertical: 16, borderBottomWidth: 1, borderColor: color.line, opacity: pressed ? 0.7 : 1 })}
    >
      <View style={{ width: 82 }}>
        <T size={25} weight="slab" color={color.ivory}>{time}</T>
        <T size={14} weight="medium">{half}</T>
        <Muted size={14}>{relativeDay(b.start, now)}</Muted>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <T size={17} weight="bold" numberOfLines={1} style={{ flex: 1 }}>{venue.name}</T>
          <Muted size={16}>{`${pitch.side}v${pitch.side}`}</Muted>
        </View>
        <PlaceStrip filled={paidPlayers(state, game.id).length} max={game.max} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 2 }}>
          {mine
            ? <T size={15} weight="medium" color={p?.status === 'accepted' ? color.redText : color.ivory}>{my}</T>
            : <T size={15} weight="medium" color={left <= 3 && left > 0 ? color.redText : color.text}>{left === 0 ? 'Full' : left === 1 ? '1 place left' : `${left} places left`}</T>}
          <T size={15} weight="bold" color={mine && game.status === 'covering' ? color.redText : color.text}>{mine ? statusText(game.status) : taka(game.share)}</T>
        </View>
      </View>
    </Pressable>
  );
}
