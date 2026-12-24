import { useLocalSearchParams, useRouter } from 'expo-router';
import { Platform, Share, View } from 'react-native';
import { useStore } from '@/data/store';
import {
  askToJoin, averageRating, coverShare, dueFrom, gap, hostCancel, leaveGame, paidPlayers, participation, placesLeft, playersOf, rateable, taka,
} from '@/domain/engine';
import { clock, dateLabel, deadline, relativeDay, span } from '@/domain/time';
import { PitchMap } from '@/ui/art';
import { statusText } from '@/ui/game-row';
import { Button, Fact, H, Initials, LinkText, Muted, Note, Row, Screen, T } from '@/ui/kit';
import { color, space } from '@/ui/theme';

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, now, me, act, confirm, toast } = useStore();
  const router = useRouter();
  const game = state.games[id];
  if (!game) return <Screen title="Game not found"><Muted style={{ marginTop: 20 }}>This game doesn’t exist, or the link is out of date.</Muted></Screen>;

  const b = state.bookings[game.bookingId];
  const venue = state.venues[b.venueId];
  const pitch = state.pitches[b.pitchId];
  const host = state.users[game.hostId];
  const hosting = game.hostId === me.id;
  const mine = participation(state, id, me.id);
  const paid = paidPlayers(state, id);
  const names = [...paid].sort((a, c) => Number(c.userId === game.hostId) - Number(a.userId === game.hostId)).map((p) => state.users[p.userId].name);
  const left = placesLeft(state, game);
  const live = ['open', 'covering', 'confirmed'].includes(game.status) && b.start > now;
  const beforeCutoff = now < b.cutoffAt;
  const requests = playersOf(state, id).filter((p) => p.status === 'requested').length;
  const due = dueFrom(state, game, me.id);
  const rating = averageRating(host.ratings);
  const toRate = rateable(state, id, me.id).length;

  const share = async () => {
    // Links only make sense once games live on a server at a public address.
    const site = process.env.EXPO_PUBLIC_SITE_URL;
    const link = site ? `\n${site}/game/${id}` : '';
    const message = `খেলা হোক ${dateLabel(b.start)}, ${clock(b.start)} at ${venue.name}, ${venue.area}. ${left} ${left === 1 ? 'place' : 'places'} left, ${taka(game.share)} each.${link}`;
    try {
      if (Platform.OS === 'web' && !navigator.share) {
        await navigator.clipboard.writeText(message);
        toast('Invitation copied. Paste it in your group chat.');
      } else await Share.share({ message });
    } catch {
      toast('Couldn’t share the invitation. Try again.');
    }
  };

  const leave = () => confirm({
    title: 'Leave this game?', yes: 'Leave game', no: 'Stay in',
    body: mine?.status !== 'confirmed' ? 'Your place goes back to the host.' : beforeCutoff
      ? `${taka(mine.paid)} goes back to your credit.`
      : `The refund deadline has passed. You get your ${taka(mine.paid)} back only if someone takes your place.`,
    onYes: () => act((s, t) => leaveGame(s, id, me.id, t), 'You’ve left the game.'),
  });

  let action = null;
  if (toRate) action = <Button label="Rate players" icon="star-outline" onPress={() => router.push(`/rate/${id}`)} />;
  else if (live && game.status === 'covering' && mine?.status === 'confirmed') {
    action = (
      <>
        <Button label={`Cover my part, ${taka(Math.min(gap(state, game), coverShare(state, game)))}`} onPress={() => router.push(`/pay?kind=cover&id=${id}`)} />
        <Button kind="plain" label={`Cover all of it, ${taka(gap(state, game))}`} onPress={() => router.push(`/pay?kind=coverAll&id=${id}`)} />
      </>
    );
  } else if (live && hosting && due > 0) action = <Button label={`Pay the rest of your share, ${taka(due)}`} onPress={() => router.push(`/pay?kind=share&id=${id}`)} />;
  else if (live && hosting && left > 0) action = <Button label="Share invitation" icon="share-variant" onPress={share} />;
  else if (live && (mine?.status === 'accepted' || mine?.status === 'invited')) {
    action = <Button label={left ? `Pay ${taka(due)} and join` : 'This game is full'} disabled={!left} onPress={() => router.push(`/pay?kind=share&id=${id}`)} />;
  } else if (live && mine?.status === 'requested') action = <Button label="Waiting for the host" disabled onPress={() => {}} />;
  else if (live && (!mine || mine.status === 'withdrawn') && game.visibility === 'public') {
    action = <Button label={left ? 'Ask to join' : 'This game is full'} disabled={!left} onPress={() => act((s, t) => askToJoin(s, id, me.id, t), 'Request sent to the host.')} />;
  }

  return (
    <Screen title={`${venue.name}, ${venue.area}`} footer={action} flush>
      <PitchMap side={pitch.side} names={names} max={game.max} />
      <View style={{ paddingHorizontal: space, paddingTop: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T weight="medium">{relativeDay(b.start, now)}</T>
            <T size={40} weight="heavy" color={color.green}>{clock(b.start)}</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T weight="medium">Your share</T>
            <T size={32} weight="heavy">{taka(game.share)}</T>
          </View>
        </View>

        {game.status === 'covering' && (
          <Note tone="warn">{`${taka(gap(state, game))} is still missing. Paid players have ${span((game.coverUntil ?? now) - now)} to cover it, or the game is cancelled and players are refunded.`}</Note>
        )}
        {game.status === 'cancelled' && (
          <Note tone="warn">
            {{ host: 'The host cancelled this game.', venue: 'The turf cancelled this game. Everyone was refunded in full.', system: 'Cancelled because too few players paid in time.' }[b.cancelledBy ?? 'system']
              + (hosting && b.cancelledBy !== 'venue' ? ` The turf kept ${taka(b.depositCut)} of your deposit.` : '')}
          </Note>
        )}
        {mine?.awaitingReplacement && <Note tone="warn">{`You left after the deadline. Your ${taka(mine.paid)} comes back if someone takes your place.`}</Note>}
        {mine?.status === 'refused' && <Note>The host refused your request for this game.</Note>}
        {!!game.note && <T style={{ marginTop: 14 }}>{game.note}</T>}

        <View style={{ marginTop: 14 }}>
          {live && game.status === 'open' && <Fact label="Goes ahead if" value={paid.length >= game.min ? `Enough paid, ${paid.length} of ${game.min}` : `${game.min} pay by ${deadline(b.cutoffAt)}`} />}
          {game.status !== 'open' && <Fact label="Status" value={statusText(game.status)} />}
          {live && !hosting && <Fact label="Full refund until" value={beforeCutoff ? deadline(b.cutoffAt) : 'Deadline passed'} />}
          <Fact label="Pitch" value={`${pitch.name}, ${pitch.side}-a-side`} />
          <Fact label="Address" value={venue.address} />
          <Fact label="Turf price" value={taka(b.price)} />
        </View>

        <H>Players</H>
        <Row
          left={<Initials name={host.name} />} title={hosting ? 'You’re hosting' : `Hosted by ${host.name}`}
          sub={rating ? `Rated ${rating.toFixed(1)} from ${host.ratings.length} games` : 'No ratings yet'}
        />
        <Row
          icon="account-multiple-outline" title={hosting ? 'Players and requests' : 'See who’s playing'} onPress={() => router.push(`/players/${id}`)}
          sub={hosting && requests ? `${requests} waiting for your answer` : `${paid.length} of ${game.max} places filled`}
        />
        {hosting && live && left > 0 && due > 0 && <Row icon="share-variant" title="Share invitation" onPress={share} />}

        {live && hosting && game.status === 'open' && beforeCutoff && (
          <LinkText
            label="Cancel this game" tint={color.ink}
            onPress={() => confirm({
              title: 'Cancel this game?', yes: 'Cancel game', no: 'Keep it',
              body: `The turf keeps ${taka(b.depositCut)} of your deposit. The rest goes to your credit, and players get their shares back in full.`,
              onYes: () => act((s, t) => hostCancel(s, id, me.id, t), 'Game cancelled.'),
            })}
          />
        )}
        {live && hosting && !beforeCutoff && <Muted style={{ marginTop: 14 }}>The cancellation deadline has passed, so this booking can’t be cancelled.</Muted>}
        {live && !hosting && mine && ['requested', 'accepted', 'confirmed', 'invited'].includes(mine.status) && (
          <LinkText label={{ requested: 'Withdraw request', invited: 'Decline invitation' }[mine.status as string] ?? 'Leave game'} tint={color.ink} onPress={leave} />
        )}
      </View>
    </Screen>
  );
}
