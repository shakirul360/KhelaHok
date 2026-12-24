import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useStore } from '@/data/store';
import { averageRating, creditOf, taka } from '@/domain/engine';
import { Muted, Row, T, TabPage } from '@/ui/kit';
import { color } from '@/ui/theme';

export default function Profile() {
  const { state, me, chooseSide } = useStore();
  const router = useRouter();
  const played = state.participations.filter((p) => p.userId === me.id && p.status === 'confirmed' && state.games[p.gameId].status === 'played').length;
  const rating = averageRating(me.ratings);
  const stats = [[String(played), 'games played'], [rating ? rating.toFixed(1) : 'None', rating ? 'rating' : 'ratings yet'], [taka(creditOf(state, me.id)), 'credit']];
  return (
    <TabPage title={me.name}>
      <T style={{ marginTop: -8 }}>{`${me.position === 'Anywhere' ? 'Plays anywhere' : me.position}, ${me.area}`}</T>
      <View style={{ flexDirection: 'row', gap: 28, marginTop: 20, marginBottom: 14 }}>
        {stats.map(([n, l]) => (
          <View key={l}><T size={27} weight="slab" color={color.ivory}>{n}</T><Muted>{l}</Muted></View>
        ))}
      </View>
      <Row icon="account-group-outline" title="Teammates and groups" sub={`${state.teammates.length} teammates`} onPress={() => router.push('/teammates')} />
      <Row icon="bell-plus-outline" title="Pitch alerts" sub={state.alerts.length ? `${state.alerts.length} active` : 'None set'} onPress={() => router.push('/alerts')} />
      <Row icon="trophy-outline" title="Tournaments" onPress={() => router.push('/tournaments')} />
      <Row icon="receipt-text-outline" title="Payments and refunds" onPress={() => router.push('/payments')} />
      <Row icon="stadium-variant" title="Run a turf" sub={state.desk ? state.venues[state.desk.venueId].name : 'Calendar, prices and earnings for turf staff'} onPress={() => chooseSide('turf')} />
      <Row icon="flask-outline" title="Test tools" sub="Move time forward to try deadlines" onPress={() => router.push('/test-tools')} />
    </TabPage>
  );
}
