import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AREAS } from '@/data/seed';
import { useStore } from '@/data/store';
import type { Position } from '@/domain/types';
import { Backdrop } from '@/ui/backdrop';
import { Button, Chip, Chips, Field, LinkText, Marker, Muted, T } from '@/ui/kit';
import { color, space } from '@/ui/theme';

export const POSITIONS: Position[] = ['Goalkeeper', 'Defender', 'Midfielder', 'Forward', 'Anywhere'];
const TEST_CODE = '1971';

export default function SignIn() {
  const { signIn, toast } = useStore();
  const inset = useSafeAreaInsets();
  const [step, setStep] = useState<'phone' | 'code' | 'name'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [area, setArea] = useState(AREAS[0]);
  const [position, setPosition] = useState<Position>('Anywhere');
  const digits = phone.replace(/\D/g, '').replace(/^(880|0)/, '');
  const validPhone = /^1[3-9]\d{8}$/.test(digits);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: color.night }}>
      <Backdrop quiet={step !== 'phone'} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ height: inset.top + (step === 'phone' ? 330 : 120), justifyContent: 'flex-end', paddingHorizontal: space, paddingBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Marker height={step === 'phone' ? 54 : 32} width={step === 'phone' ? 22 : 15} />
            <T size={step === 'phone' ? 54 : 32} weight="heavy" style={{ textShadowColor: color.night, textShadowRadius: 10, textShadowOffset: { width: 0, height: 2 } }}>খেলা হোক</T>
          </View>
        </View>
        <View style={{ padding: space, paddingBottom: inset.bottom + space, flex: 1, backgroundColor: step === 'phone' ? color.night : 'transparent' }}>
          {step === 'phone' && (
            <>
              <T size={24} weight="bold">Find a game in Dhaka tonight</T>
              <Muted size={16} style={{ marginTop: 4 }}>Book a turf, fill your team and split the cost.</Muted>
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
                onPress={() => (code === TEST_CODE ? setStep('name') : toast(`That code is wrong. The test code is ${TEST_CODE}.`))}
              />
              <LinkText label="Change number" onPress={() => setStep('phone')} />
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
                onPress={() => signIn({ name: name.trim(), phone: `+880${digits}`, area, position })}
              />
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
