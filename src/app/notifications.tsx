import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useStore } from '@/data/store';
import { when } from '@/domain/time';
import type { Notice } from '@/domain/types';
import { Empty, Icon, LinkText, Muted, Screen, T, type IconName } from '@/ui/kit';
import { color } from '@/ui/theme';

const ICON: Record<Notice['kind'], IconName> = {
  reminder: 'clock-outline', request: 'account-plus-outline', cutoff: 'whistle-outline', venue: 'stadium-variant', pitch: 'soccer-field',
  money: 'cash', invite: 'email-outline', game: 'soccer',
};

export default function Notifications() {
  const { state, now, act } = useStore();
  const router = useRouter();
  const read = (id?: string) => act((s) => ({ ...s, notices: s.notices.map((n) => (!id || n.id === id ? { ...n, read: true } : n)) }));
  return (
    <Screen title="Notifications">
      {state.notices.some((n) => !n.read) && <LinkText label="Mark all as read" onPress={() => read()} />}
      {state.notices.map((n) => (
        <Pressable
          key={n.id} accessibilityRole="button" accessibilityLabel={`${n.read ? '' : 'New. '}${n.title}`}
          onPress={() => { read(n.id); if (n.href) router.push(n.href as '/'); }}
          style={{ flexDirection: 'row', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderColor: color.line }}
        >
          <Icon name={ICON[n.kind]} tint={color.ivory} />
          <View style={{ flex: 1 }}>
            <T weight={n.read ? 'regular' : 'bold'}>{n.title}</T>
            <Muted>{n.body}</Muted>
            <Muted size={14}>{when(n.at, now)}</Muted>
          </View>
          {!n.read && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color.red, marginTop: 7 }} />}
        </Pressable>
      ))}
      {state.notices.length === 0 && <Empty title="Nothing new" body="Join requests, deadlines, refunds and pitch alerts show up here." />}
    </Screen>
  );
}
