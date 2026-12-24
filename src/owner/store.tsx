import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RuleError, tick } from '@/domain/engine';
import type { Id, Staff, State, Venue } from '@/domain/types';
import { Button, T } from '@/ui/kit';
import { color, space } from '@/ui/theme';
import { ownerSample } from './sample';

const KEY = 'khelahok/owner/v1';

export interface Desk { venueId: Id; role: Staff['role'] }
interface Saved { state: State; desk: Desk }
interface Confirm { title: string; body: string; yes: string; no?: string; onYes: () => void }

interface Store extends Saved {
  now: number;
  venue: Venue;
  /** Run a rule. Shows a message and returns false when the rule refuses. */
  act: (fn: (s: State, now: number) => State, done?: string) => boolean;
  setRole: (role: Staff['role']) => void;
  reset: () => void;
  signOut: () => void;
  confirm: (c: Confirm) => void;
  toast: (message: string) => void;
}

const Context = createContext<Store | null>(null);
export const useOwner = () => {
  const s = useContext(Context);
  if (!s) throw new Error('useOwner needs OwnerProvider');
  return s;
};

const clockOf = (s: State) => Date.now() + s.clockOffset;

/** `signIn` is drawn until someone signs in for a turf. */
export function OwnerProvider({ children, signIn }: { children: ReactNode; signIn: (start: (venueId: Id) => void) => ReactNode }) {
  const [saved, setSaved] = useState<Saved | null | undefined>(undefined);
  const [, redraw] = useState(0);
  const [asking, setAsking] = useState<Confirm | null>(null);
  const [message, setMessage] = useState('');
  const latest = useRef<Saved | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inset = useSafeAreaInsets();

  const save = useCallback((next: Saved | null) => {
    latest.current = next;
    setSaved(next);
    (next ? AsyncStorage.setItem(KEY, JSON.stringify(next)) : AsyncStorage.removeItem(KEY)).catch(() => {});
  }, []);
  const saveState = useCallback((state: State) => {
    if (latest.current && latest.current.state !== state) save({ ...latest.current, state });
  }, [save]);

  useEffect(() => {
    AsyncStorage.getItem(KEY).catch(() => null).then((raw) => {
      const old = raw ? (JSON.parse(raw) as Saved) : null;
      save(old && { ...old, state: tick(old.state, clockOf(old.state)) });
    });
    const beat = setInterval(() => {
      const s = latest.current?.state;
      if (s) saveState(tick(s, clockOf(s)));
      redraw((n) => n + 1);
    }, 5000);
    return () => clearInterval(beat);
  }, [save, saveState]);

  const toast = useCallback((text: string) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(''), 4000);
  }, []);

  const act = useCallback<Store['act']>((fn, done) => {
    const s = latest.current!.state;
    try {
      const next = fn(tick(s, clockOf(s)), clockOf(s));
      saveState(tick(next, clockOf(next)));
      if (done) toast(done);
      return true;
    } catch (e) {
      if (!(e instanceof RuleError)) throw e;
      toast(e.message);
      return false;
    }
  }, [saveState, toast]);

  const start = useCallback((venueId: Id) => save({ state: ownerSample(Date.now(), venueId), desk: { venueId, role: 'owner' } }), [save]);

  if (saved === undefined) return <View style={{ flex: 1, backgroundColor: color.night }} />;
  if (!saved) return signIn(start);
  const { state, desk } = saved;

  return (
    <Context.Provider
      value={{
        state, desk, now: clockOf(state), venue: state.venues[desk.venueId], act, toast, confirm: setAsking,
        setRole: (role) => save({ state, desk: { ...desk, role } }),
        reset: () => start(desk.venueId), signOut: () => save(null),
      }}
    >
      {children}
      {!!message && (
        <View pointerEvents="none" style={{ position: 'absolute', left: space, right: space, bottom: inset.bottom + 96, alignItems: 'center' }}>
          <View accessibilityLiveRegion="polite" style={{ backgroundColor: color.ivory, paddingHorizontal: 16, paddingVertical: 12 }}>
            <T size={15} weight="medium" color={color.onIvory}>{message}</T>
          </View>
        </View>
      )}
      <Modal visible={!!asking} transparent animationType="fade" onRequestClose={() => setAsking(null)}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: space }}>
          <Pressable accessibilityLabel="Close" onPress={() => setAsking(null)} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,8,5,0.72)' }} />
          <View style={{ width: '100%', maxWidth: 460, backgroundColor: color.surface, borderTopWidth: 3, borderColor: color.red, padding: space, gap: 10 }}>
            <T size={20} weight="bold">{asking?.title}</T>
            <T color={color.muted} style={{ marginBottom: 8 }}>{asking?.body}</T>
            <Button label={asking?.yes ?? ''} onPress={() => { asking?.onYes(); setAsking(null); }} />
            <Button kind="plain" label={asking?.no ?? 'Go back'} onPress={() => setAsking(null)} />
          </View>
        </View>
      </Modal>
    </Context.Provider>
  );
}
