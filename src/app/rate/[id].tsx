import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useStore } from '@/data/store';
import { rate, rateable } from '@/domain/engine';
import { Button, Empty, Icon, Initials, Muted, Screen, T } from '@/ui/kit';
import { color } from '@/ui/theme';

export default function Rate() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, me, act } = useStore();
  const [scores, setScores] = useState<Record<string, number>>({});
  const people = state.games[id] ? rateable(state, id, me.id) : [];
  const chosen = people.filter((p) => scores[p]);

  return (
    <Screen
      title="Rate players"
      footer={people.length > 0 && (
        <Button
          label="Save ratings" disabled={!chosen.length}
          onPress={() => act((s) => chosen.reduce((x, p) => rate(x, id, me.id, p, scores[p]), s), 'Ratings saved. Thanks.')}
        />
      )}
    >
      {people.length > 0
        ? <Muted style={{ marginTop: 16 }}>Did they turn up on time and play fair? Skip anyone you’re unsure about.</Muted>
        : <Empty title="All done" body="There’s nobody left to rate for this game." />}
      {people.map((p) => (
        <View key={p} style={{ paddingVertical: 14, borderBottomWidth: 1, borderColor: color.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Initials name={state.users[p].name} />
            <T weight="medium">{state.users[p].name}</T>
          </View>
          <View style={{ flexDirection: 'row', marginTop: 4 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n} accessibilityRole="button" accessibilityLabel={`${n} ${n === 1 ? 'star' : 'stars'} for ${state.users[p].name}`} onPress={() => setScores({ ...scores, [p]: n })}
                style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name={n <= (scores[p] ?? 0) ? 'star' : 'star-outline'} size={32} tint={color.ivory} />
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}
