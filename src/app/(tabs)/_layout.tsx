import type { ComponentProps } from 'react';
import { Tabs } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, T, type IconName } from '@/ui/kit';
import { LEAN, color } from '@/ui/theme';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Play', icon: 'soccer' },
  book: { label: 'Book', icon: 'soccer-field' },
  games: { label: 'My games', icon: 'tshirt-crew' },
  profile: { label: 'Profile', icon: 'account' },
};

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** A slanted ivory bar along the bottom, with the open tab marked in red. */
function Bar({ state, navigateToTab }: BarProps) {
  const inset = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: color.night, paddingTop: 8, paddingBottom: inset.bottom + 8, paddingHorizontal: 18 }}>
      <View style={{ flexDirection: 'row' }} accessibilityRole="tablist">
        <View style={{ position: 'absolute', inset: 0, backgroundColor: color.ivory, transform: [{ skewX: LEAN }] }} />
        {state.routes.map((route, i) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const on = state.index === i;
          return (
            <Pressable
              key={route.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tab.label}
              onPress={() => navigateToTab(route.key)}
              style={{ flex: 1, height: 56, alignItems: 'center', justifyContent: 'center' }}
            >
              {on && <View style={{ position: 'absolute', inset: 0, backgroundColor: color.red, transform: [{ skewX: LEAN }] }} />}
              <Icon name={tab.icon} size={23} tint={on ? color.text : color.onIvory} />
              <T size={13} weight="bold" color={on ? color.text : color.onIvory} style={{ lineHeight: 17 }}>{tab.label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs tabBar={(p) => <Bar {...p} />} screenOptions={{ headerShown: false }}>
      {Object.keys(TABS).map((name) => <Tabs.Screen key={name} name={name} options={{ title: TABS[name].label }} />)}
    </Tabs>
  );
}
