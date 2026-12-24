import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AREAS } from '@/data/seed';
import { useStore } from '@/data/store';
import type { Position } from '@/domain/types';
import { ShaplaBand } from '@/ui/art';
import { Button, Chip, Chips, Field, LinkText, Muted, T } from '@/ui/kit';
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
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: color.white }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ backgroundColor: color.green, paddingTop: inset.top, overflow: 'hidden' }}>
          <View style={{ height: step === 'phone' ? 300 : 150, justifyContent: 'center' }}>
            {/* The flag: a red disc set a little left of centre on green. */}
            <View style={{ position: 'absolute', left: '45%', marginLeft: step === 'phone' ? -110 : -52, width: step === 'phone' ? 220 : 104, aspectRatio: 1, borderRadius: 999, backgroundColor: color.red }} />
            <T size={step === 'phone' ? 64 : 36} weight="heavy" color={color.white} style={{ textAlign: 'center' }}>খেলা হোক</T>
          </View>
          <ShaplaBand height={30} />
        </View>
        <View style={{ padding: space, paddingBottom: inset.bottom + space, flex: 1 }}>
          {step === 'phone' && (
            <>
              <T size={26} weight="bold">Find a game in Dhaka tonight</T>
              <Muted size={16} style={{ marginTop: 4 }}>Book a turf, fill your team and split the cost.</Muted>
              <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="01712 345678" />
              <Button style={{ marginTop: 20 }} label="Send code" disabled={!validPhone} onPress={() => setStep('code')} />
            </>
          )}
          {step === 'code' && (
            <>
              <T size={26} weight="bold">Enter your code</T>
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
              <T size={26} weight="bold">What should players call you?</T>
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
