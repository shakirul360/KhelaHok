import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RuleError, notify, tick, type HostGame } from '@/domain/engine';
import type { Id, Side, State, User } from '@/domain/types';
import { Button, T } from '@/ui/kit';
import { color, space } from '@/ui/theme';
import { addTurfSample } from '@/turf/sample';
import { samplePlayersReply, welcomeInvite } from './demo';
import { seed } from './seed';

const KEY = 'khelahok/v3';

export type Draft = HostGame & { slotId: Id; weeks: number; breaks: number[]; inviteIds: Id[] };
interface Confirm { title: string; body: string; yes: string; no?: string; onYes: () => void }

interface Store {
  state: State;
  now: number;
  me: User;
  /** Run a rule. Shows the player a message and returns false when the rule refuses. */
  act: (fn: (s: State, now: number) => State, done?: string) => boolean;
  signIn: (u: Pick<User, 'name' | 'phone' | 'area' | 'position'>) => void;
  /** Go to playing or to running a turf. The first visit to a side asks for its details. */
  chooseSide: (side: Side) => void;
  openTurf: (venueId: Id) => void;
  reset: () => void;
  draft: Draft | null;
  setDraft: (d: Draft | null) => void;
  confirm: (c: Confirm) => void;
  toast: (message: string) => void;
}

const Context = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Context);
  if (!s) throw new Error('useStore needs StoreProvider');
  return s;
};

/** Data saved before the turf side existed belongs to a player. */
const signedInBefore = (s: State): State => (s.me && !s.side ? { ...s, side: 'play', phone: s.users[s.me].phone } : s);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  const [, redraw] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [asking, setAsking] = useState<Confirm | null>(null);
  const [message, setMessage] = useState('');
  const latest = useRef<State | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inset = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= 960;

  const save = useCallback((s: State) => {
    if (latest.current === s) return;
    latest.current = s;
    setState(s);
    AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
  }, []);

  const toast = useCallback((text: string) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(''), 4000);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY).catch(() => null).then((raw) => {
      const saved = raw ? (JSON.parse(raw) as State) : null;
      const s = saved?.version === 2 ? signedInBefore(saved) : seed(Date.now());
      save(tick(s, Date.now() + s.clockOffset));
    });
    const beat = setInterval(() => {
      const s = latest.current;
      if (!s) return;
      const now = Date.now() + s.clockOffset;
      save(samplePlayersReply(tick(s, now), now));
      redraw((n) => n + 1);
    }, 3000);
    return () => clearInterval(beat);
  }, [save]);

  const act = useCallback<Store['act']>((fn, done) => {
    const s = latest.current!;
    const now = Date.now() + s.clockOffset;
    try {
      const next = fn(tick(s, now), now);
      save(tick(next, Date.now() + next.clockOffset));
      if (done) toast(done);
      return true;
    } catch (e) {
      if (!(e instanceof RuleError)) throw e;
      toast(e.message);
      return false;
    }
  }, [save, toast]);

  const signIn = useCallback<Store['signIn']>((u) => {
    act((s, now) => {
      const next: State = { ...s, me: 'me', side: 'play', users: { ...s.users, me: { ...u, id: 'me', ratings: s.users.me?.ratings ?? [] } } };
      if (s.users.me) return next;
      const invited = welcomeInvite(next, now);
      return notify(invited, 'me', {
        kind: 'invite', title: `${s.users[s.games.sg4.hostId].name} invited you to a game`, body: 'Open it to see who is playing.', at: now, href: '/game/sg4',
      });
    });
  }, [act]);

  const chooseSide = useCallback((side: Side) => { act((s) => ({ ...s, side })); }, [act]);
  const openTurf = useCallback((venueId: Id) => {
    act((s, now) => ({ ...addTurfSample(s, venueId, now), side: 'turf', desk: { venueId, role: 'owner' } }));
  }, [act]);

  const reset = useCallback(() => save(seed(Date.now())), [save]);

  if (!state) return <View style={{ flex: 1, backgroundColor: color.night }} />;
  // The beat above redraws every few seconds, which keeps this clock moving.
  const now = Date.now() + state.clockOffset;
  const me = state.users[state.me ?? ''];

  return (
    <Context.Provider value={{ state, now, me, act, signIn, chooseSide, openTurf, reset, draft, setDraft, confirm: setAsking, toast }}>
      {children}
      {!!message && (
        <View pointerEvents="none" style={{ position: 'absolute', left: space, right: space, bottom: inset.bottom + 96, alignItems: 'center' }}>
          <View accessibilityLiveRegion="polite" style={{ backgroundColor: color.ivory, paddingHorizontal: 16, paddingVertical: 12 }}>
            <T size={15} weight="medium" color={color.onIvory}>{message}</T>
          </View>
        </View>
      )}
      <Modal visible={!!asking} transparent animationType="fade" onRequestClose={() => setAsking(null)}>
        <View style={{ flex: 1, justifyContent: wide && state.side === 'turf' ? 'center' : 'flex-end', alignItems: 'center' }}>
          <Pressable accessibilityLabel="Close" onPress={() => setAsking(null)} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,8,5,0.72)' }} />
          <View style={{ width: '100%', maxWidth: 440, backgroundColor: color.surface, borderTopWidth: 3, borderColor: color.red, padding: space, paddingBottom: inset.bottom + space, gap: 10 }}>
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
