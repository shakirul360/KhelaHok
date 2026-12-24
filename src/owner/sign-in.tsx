import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { seed } from '@/data/seed';
import type { Id } from '@/domain/types';
import { Backdrop } from '@/ui/backdrop';
import { Button, Field, H, LinkText, Marker, Muted, Row, T } from '@/ui/kit';
import { color, space } from '@/ui/theme';
import { useWide } from './ui';

const TEST_CODE = '1971';
/** On a wide window the picture melts into the page on its left. */
const FADE = { maskImage: 'linear-gradient(to right, transparent, black 45%)' } as object;
const TURFS = Object.values(seed(Date.now()).venues);

export function SignIn({ start }: { start: (venueId: Id) => void }) {
  const wide = useWide();
  const [step, setStep] = useState<'phone' | 'code' | 'turf'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const digits = phone.replace(/\D/g, '').replace(/^(880|0)/, '');
  const wrong = code.length === 4 && code !== TEST_CODE;

  return (
    <View style={{ flex: 1, backgroundColor: color.night, overflow: 'hidden' }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: '100%', maxWidth: 760, ...(wide && FADE) }}><Backdrop quiet={step !== 'phone' && !wide} /></View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ width: '100%', maxWidth: 480, marginLeft: wide ? '8%' : 0, paddingHorizontal: space, paddingTop: wide ? 120 : step === 'phone' ? 250 : 70, paddingBottom: 40 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 }}>
            <Marker height={step === 'phone' ? 54 : 32} width={step === 'phone' ? 22 : 15} />
            <T size={step === 'phone' ? 54 : 32} weight="heavy">খেলা হোক</T>
          </View>
          {step === 'phone' && (
            <>
              <T size={24} weight="bold">Run your turf</T>
              <Muted size={16} style={{ marginTop: 4 }}>See who is booked, open and close slots, and follow your money.</Muted>
              <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="01712 345678" />
              <Button style={{ marginTop: 20 }} label="Send code" disabled={!/^1[3-9]\d{8}$/.test(digits)} onPress={() => setStep('code')} />
            </>
          )}
          {step === 'code' && (
            <>
              <T size={24} weight="bold">Enter your code</T>
              <Muted size={16} style={{ marginTop: 4 }}>{`This is a test version, so no message was sent to +880 ${digits}. Use ${TEST_CODE}.`}</Muted>
              <Field label="Four-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={4} autoComplete="one-time-code" />
              {wrong && <T size={15} color={color.redText} style={{ marginTop: 6 }}>{`That code is wrong. The test code is ${TEST_CODE}.`}</T>}
              <Button style={{ marginTop: 20 }} label="Continue" disabled={code !== TEST_CODE} onPress={() => setStep('turf')} />
              <LinkText label="Change number" onPress={() => setStep('phone')} />
            </>
          )}
          {step === 'turf' && (
            <>
              <H style={{ marginTop: 6 }}>Which turf do you want to try?</H>
              <Muted>Every turf opens with made-up bookings, prices and earnings. Later, a turf’s number will open only its own calendar.</Muted>
              {TURFS.map((v) => <Row key={v.id} icon="soccer-field" title={v.name} sub={v.address} onPress={() => start(v.id)} />)}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
