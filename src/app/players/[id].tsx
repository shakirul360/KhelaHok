import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useStore } from '@/data/store';
import { answerRequest, averageRating, invite, placesLeft, playersOf, taka, toggleTeammate } from '@/domain/engine';
import type { PlayerStatus } from '@/domain/types';
import { Button, Chip, Chips, Empty, H, Initials, LinkText, Muted, Row, Screen } from '@/ui/kit';
import { color } from '@/ui/theme';

const STATUS: Record<PlayerStatus, string> = {
  confirmed: 'Paid', accepted: 'Accepted, not paid yet', invited: 'Invited', requested: 'Wants to join',
  refused: 'Refused', withdrawn: 'Left', cancelled: 'Cancelled',
};

export default function Players() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, me, act } = useStore();
  const game = state.games[id];
  if (!game) return <Screen title="Players"><Empty title="Game not found" body="The link may be out of date." /></Screen>;
  const hosting = game.hostId === me.id;
  const all = playersOf(state, id);
  const live = ['open', 'covering', 'confirmed'].includes(game.status) && state.bookings[game.bookingId].start > Date.now() + state.clockOffset;
  const requests = all.filter((p) => p.status === 'requested');
  const listed = all.filter((p) => p.status === 'confirmed' || (hosting && p.status !== 'requested'));
  const about = (userId: string) => {
    const u = state.users[userId];
    const r = averageRating(u.ratings);
    return `${u.position}, ${u.area}${r ? `, rated ${r.toFixed(1)}` : ', no ratings yet'}`;
  };
  const inGame = (u: string) => all.some((p) => p.userId === u && ['invited', 'accepted', 'confirmed', 'requested'].includes(p.status));
  const free = state.teammates.filter((u) => !inGame(u));
  const send = (ids: string[]) => act((s, t) => invite(s, id, me.id, ids, t), ids.length > 1 ? 'Invitations sent.' : 'Invitation sent.');

  return (
    <Screen title="Players">
      {hosting && live && (
        <>
          <H>Requests</H>
          {requests.map((p) => (
            <View key={p.userId} style={{ borderBottomWidth: 1, borderColor: color.line, paddingBottom: 14 }}>
              <View style={{ marginBottom: -1 }}><Row left={<Initials name={state.users[p.userId].name} />} title={state.users[p.userId].name} sub={about(p.userId)} /></View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <Button style={{ flex: 1 }} label="Accept" onPress={() => act((s, t) => answerRequest(s, id, me.id, p.userId, true, t), 'Accepted. They can pay now.')} />
                <Button style={{ flex: 1 }} kind="plain" label="Refuse" onPress={() => act((s, t) => answerRequest(s, id, me.id, p.userId, false, t))} />
              </View>
            </View>
          ))}
          {requests.length === 0 && <Muted>{game.visibility === 'public' ? 'No one is waiting for an answer.' : 'This game is invite-only, so nobody can ask to join.'}</Muted>}
          {free.length > 0 && placesLeft(state, game) > 0 && (
            <>
              <H>Invite teammates</H>
              <Chips>
                {state.groups.filter((g) => g.memberIds.some((u) => !inGame(u))).map((g) => <Chip key={g.id} label={`All of ${g.name}`} onPress={() => send(g.memberIds)} />)}
                {free.map((u) => <Chip key={u} label={state.users[u].name} onPress={() => send([u])} />)}
              </Chips>
            </>
          )}
        </>
      )}
      <H>{`${all.filter((p) => p.status === 'confirmed').length} of ${game.max} places filled`}</H>
      {listed.map((p) => {
        const u = state.users[p.userId];
        const self = p.userId === me.id;
        const paidNote = hosting && p.status === 'confirmed' ? `Paid ${taka(p.paid)}` : STATUS[p.status];
        return (
          <Row
            key={p.userId} left={<Initials name={u.name} />} title={self ? `${u.name} (you)` : u.name}
            sub={p.status === 'confirmed' && !hosting ? about(p.userId) : paidNote}
            right={self ? <View /> : (
              <LinkText
                label={state.teammates.includes(u.id) ? 'Teammate' : 'Add teammate'} tint={state.teammates.includes(u.id) ? color.muted : color.green}
                onPress={() => !state.teammates.includes(u.id) && act((s) => toggleTeammate(s, u.id), `${u.name} is now a teammate.`)}
              />
            )}
          />
        );
      })}
    </Screen>
  );
}
