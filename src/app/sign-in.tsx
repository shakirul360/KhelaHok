import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AREAS } from '@/data/seed';
import { useStore } from '@/data/store';
import type { Position } from '@/domain/types';
import { Backdrop } from '@/ui/backdrop';
import { TurfList } from '@/turf/turf-list';
import { useWide } from '@/turf/ui';
import { Button, Chip, Chips, Field, LinkText, Marker, Muted, Row, T } from '@/ui/kit';
import { color, space } from '@/ui/theme';

export const POSITIONS: Position[] = ['Goalkeeper', 'Defender', 'Midfielder', 'Forward', 'Anywhere'];
const TEST_CODE = '1971';
/** On a wide window the picture melts into the page on its left. */
const FADE = { maskImage: 'linear-gradient(to right, transparent, black 45%)' } as object;

export default function SignIn() {
  const { state, act, signIn, chooseSide, toast } = useStore();
  const wide = useWide();
  const inset = useSafeAreaInsets();
  const [entry, setStep] = useState<'phone' | 'code'>('phone');
  // Once the number is known, what is still missing decides the step. Switching sides lands here too.
  const step = !state.phone ? entry : !state.side ? 'side' : state.side === 'play' ? 'name' : 'turf';
  const other = state.side === 'play' ? state.desk && 'turf' : state.me && 'play';
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [area, setArea] = useState(AREAS[0]);
  const [position, setPosition] = useState<Position>('Anywhere');
  const digits = phone.replace(/\D/g, '').replace(/^(880|0)/, '');
  const validPhone = /^1[3-9]\d{8}$/.test(digits);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: color.night }}>
      <View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, right: 0, width: '100%', maxWidth: wide ? 760 : undefined }, wide && FADE]}>
        <Backdrop quiet={step !== 'phone' && !wide} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingLeft: wide ? '8%' : 0 }}>
        <View style={{ height: wide ? 180 : inset.top + (step === 'phone' ? 330 : 120), justifyContent: 'flex-end', paddingHorizontal: space, paddingBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Marker height={step === 'phone' ? 54 : 32} width={step === 'phone' ? 22 : 15} />
            <T size={step === 'phone' ? 54 : 32} weight="heavy" style={{ textShadowColor: color.night, textShadowRadius: 10, textShadowOffset: { width: 0, height: 2 } }}>খেলা হোক</T>
          </View>
        </View>
        <View style={{ width: '100%', maxWidth: wide ? 480 : undefined, padding: space, paddingBottom: inset.bottom + space, flex: 1, backgroundColor: step === 'phone' && !wide ? color.night : 'transparent' }}>
          {step === 'phone' && (
            <>
              <T size={24} weight="bold">Find a game in Dhaka tonight</T>
              <Muted size={16} style={{ marginTop: 4 }}>Book a turf and split the cost, or run a turf of your own.</Muted>
              <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="01712 345678" />
              <Button style={{ marginTop: 20 }} label="Send code" disabled={!validPhone} onPress={() => setStep('code')} />
            </>
          )}
          {step === 'code' && (
            <>
              <T size={24} weight="bold">Enter your code</T>
              <Muted size={16} style={{ marginTop: 4 }}>{`This is a test version, so no message was sent to +880 ${digits}. Use ${TEST_CODE}.`}</Muted>
              <Field label="Four-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={4} autoComplete="one-time-code" />
              <Button
                style={{ marginTop: 20 }} label="Continue" disabled={code.length < 4}
                onPress={() => (code === TEST_CODE ? act((s) => ({ ...s, phone: `+880${digits}` })) : toast(`That code is wrong. The test code is ${TEST_CODE}.`))}
              />
              <LinkText label="Change number" onPress={() => setStep('phone')} />
            </>
          )}
          {step === 'side' && (
            <>
              <T size={24} weight="bold" style={{ marginBottom: 8 }}>What brings you here?</T>
              <Row icon="soccer" title="Play football" sub="Find games, book a turf and split the cost" onPress={() => chooseSide('play')} />
              <Row icon="stadium-variant" title="Run a turf" sub="Manage your calendar, prices and earnings" onPress={() => chooseSide('turf')} />
              <Muted style={{ marginTop: 14 }}>You can do both, and switch at any time.</Muted>
            </>
          )}
          {step === 'turf' && (
            <>
              <T size={24} weight="bold">Which turf do you run?</T>
              <TurfList />
            </>
          )}
          {step === 'name' && (
            <>
              <T size={24} weight="bold">What should players call you?</T>
              <Field label="Name" value={name} onChangeText={setName} autoComplete="name" placeholder="Your name" />
              <T size={15} weight="medium" style={{ marginTop: 18, marginBottom: 8 }}>Where do you usually play?</T>
              <Chips>{AREAS.map((a) => <Chip key={a} label={a} on={a === area} onPress={() => setArea(a)} />)}</Chips>
              <T size={15} weight="medium" style={{ marginTop: 18, marginBottom: 8 }}>Position</T>
              <Chips>{POSITIONS.map((p) => <Chip key={p} label={p} on={p === position} onPress={() => setPosition(p)} />)}</Chips>
              <Button
                style={{ marginTop: 24 }} label="Start playing" disabled={!name.trim()}
                onPress={() => signIn({ name: name.trim(), phone: state.phone!, area, position })}
              />
            </>
          )}
          {(step === 'name' || step === 'turf') && (
            <LinkText label="Go back" onPress={() => (other ? chooseSide(other) : act((s) => ({ ...s, side: undefined })))} />
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
