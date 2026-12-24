import {
  AnekBangla_400Regular, AnekBangla_500Medium, AnekBangla_700Bold, AnekBangla_800ExtraBold, useFonts,
} from '@expo-google-fonts/anek-bangla';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '@/data/store';
import { color } from '@/ui/theme';

export default function Layout() {
  const [ready, failed] = useFonts({ AnekBangla_400Regular, AnekBangla_500Medium, AnekBangla_700Bold, AnekBangla_800ExtraBold });
  if (!ready && !failed) return null;
  return (
    <SafeAreaProvider>
      {/* On a wide browser window the app keeps to a phone's width. */}
      <View style={{ flex: 1, backgroundColor: color.deep, alignItems: 'center' }}>
        <View style={{ flex: 1, width: '100%', maxWidth: 440, backgroundColor: color.white, overflow: 'hidden' }}>
          <StoreProvider>
            <Screens />
          </StoreProvider>
        </View>
      </View>
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}

function Screens() {
  const { state } = useStore();
  const signedIn = !!state.me;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.white } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="game/[id]" />
        <Stack.Screen name="players/[id]" />
        <Stack.Screen name="rate/[id]" />
        <Stack.Screen name="venue/[id]" />
        <Stack.Screen name="create" />
        <Stack.Screen name="pay" />
        <Stack.Screen name="weekly/[id]" />
        <Stack.Screen name="tournaments/index" />
        <Stack.Screen name="tournaments/[id]" />
        <Stack.Screen name="teammates" />
        <Stack.Screen name="alerts" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="payments" />
        <Stack.Screen name="test-tools" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );
}
