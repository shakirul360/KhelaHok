import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/ui/kit';
import { color, font } from '@/ui/theme';

const tab = (title: string, icon: IconName) => ({
  title, tabBarIcon: ({ color: c }: { color: unknown }) => <Icon name={icon} size={25} tint={c as string} />,
});

export default function TabLayout() {
  const inset = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: color.green, tabBarInactiveTintColor: color.muted,
      tabBarLabelStyle: { fontFamily: font.medium, fontSize: 13, lineHeight: 18 }, tabBarStyle: { borderTopColor: color.line, height: 64 + inset.bottom, paddingTop: 4 },
    }}>
      <Tabs.Screen name="index" options={tab('Play', 'soccer')} />
      <Tabs.Screen name="book" options={tab('Book', 'soccer-field')} />
      <Tabs.Screen name="games" options={tab('My games', 'tshirt-crew')} />
      <Tabs.Screen name="profile" options={tab('Profile', 'account')} />
    </Tabs>
  );
}
