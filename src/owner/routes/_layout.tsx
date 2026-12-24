import {
  AnekBangla_400Regular, AnekBangla_500Medium, AnekBangla_700Bold, AnekBangla_800ExtraBold, useFonts,
} from '@expo-google-fonts/anek-bangla';
import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo';
import { RobotoSlab_800ExtraBold } from '@expo-google-fonts/roboto-slab';
import { Slot } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SignIn } from '../sign-in';
import { OwnerProvider } from '../store';
import { Shell } from '../ui';

export default function Layout() {
  const [ready, failed] = useFonts({ AnekBangla_400Regular, AnekBangla_500Medium, AnekBangla_700Bold, AnekBangla_800ExtraBold, Archivo_800ExtraBold, RobotoSlab_800ExtraBold });
  if (!ready && !failed) return null;
  return (
    <SafeAreaProvider>
      <OwnerProvider signIn={(start) => <SignIn start={start} />}>
        <Shell><Slot /></Shell>
      </OwnerProvider>
    </SafeAreaProvider>
  );
}
