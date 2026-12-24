import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/data/store';
import { averageRating, creditOf, taka } from '@/domain/engine';
import { ShaplaBand } from '@/ui/art';
import { Row, T } from '@/ui/kit';
import { color, space } from '@/ui/theme';

export default function Profile() {
  const { state, me } = useStore();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const played = state.participations.filter((p) => p.userId === me.id && p.status === 'confirmed' && state.games[p.gameId].status === 'played').length;
  const rating = averageRating(me.ratings);
  const stats = [[String(played), 'games played'], [rating ? rating.toFixed(1) : 'None', rating ? 'rating' : 'ratings yet'], [taka(creditOf(state, me.id)), 'credit']];
  return (
    <ScrollView style={{ backgroundColor: color.white }} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ backgroundColor: color.green, paddingTop: inset.top + 20 }}>
        <View style={{ paddingHorizontal: space, paddingBottom: 18 }}>
          <T size={32} weight="heavy" color={color.white}>{me.name}</T>
          <T color={color.white}>{`${me.position === 'Anywhere' ? 'Plays anywhere' : me.position}, ${me.area}`}</T>
          <View style={{ flexDirection: 'row', gap: 28, marginTop: 18 }}>
            {stats.map(([n, l]) => (
              <View key={l}><T size={26} weight="heavy" color={color.white}>{n}</T><T size={15} color={color.white}>{l}</T></View>
            ))}
          </View>
        </View>
        <ShaplaBand />
      </View>
      <View style={{ paddingHorizontal: space, paddingTop: 8 }}>
        <Row icon="account-group-outline" title="Teammates and groups" sub={`${state.teammates.length} teammates`} onPress={() => router.push('/teammates')} />
        <Row icon="bell-plus-outline" title="Pitch alerts" sub={state.alerts.length ? `${state.alerts.length} active` : 'None set'} onPress={() => router.push('/alerts')} />
        <Row icon="trophy-outline" title="Tournaments" onPress={() => router.push('/tournaments')} />
        <Row icon="receipt-text-outline" title="Payments and refunds" onPress={() => router.push('/payments')} />
        <Row icon="flask-outline" title="Test tools" sub="Move time forward to try deadlines" onPress={() => router.push('/test-tools')} />
      </View>
    </ScrollView>
  );
}
