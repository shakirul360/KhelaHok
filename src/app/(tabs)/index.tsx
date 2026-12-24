import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AREAS } from '@/data/seed';
import { useStore } from '@/data/store';
import { participation, placesLeft } from '@/domain/engine';
import { DAY, clock, relativeDay, startOfDay, weekday } from '@/domain/time';
import { ShaplaBand } from '@/ui/art';
import { GameRow } from '@/ui/game-row';
import { Button, Chip, Chips, Empty, H, Icon, Row, T } from '@/ui/kit';
import { color, space } from '@/ui/theme';

type Day = 'any' | 'today' | 'tomorrow' | 'weekend';
const PRICES = [300, 400, 500];

export default function Play() {
  const { state, now, me } = useStore();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const [day, setDay] = useState<Day>('any');
  const [area, setArea] = useState<string | null>(null);
  const [price, setPrice] = useState<number | null>(null);

  const start = (id: string) => state.bookings[state.games[id].bookingId].start;
  const upcoming = Object.values(state.games).filter((g) => start(g.id) > now && g.status !== 'cancelled').sort((a, b) => start(a.id) - start(b.id));
  const next = upcoming.find((g) => participation(state, g.id, me.id)?.status === 'confirmed' || g.hostId === me.id);
  const open = upcoming.filter((g) => {
    const p = participation(state, g.id, me.id);
    return g.visibility === 'public' && g.hostId !== me.id && placesLeft(state, g) > 0 && (!p || p.status === 'withdrawn');
  });
  const invites = upcoming.filter((g) => participation(state, g.id, me.id)?.status === 'invited');
  const days = (id: string) => Math.round((startOfDay(start(id)) - startOfDay(now)) / DAY);
  const shown = open.filter((g) => {
    const b = state.bookings[g.bookingId];
    if (area && state.venues[b.venueId].area !== area) return false;
    if (price && g.share > price) return false;
    if (day === 'today') return days(g.id) === 0;
    if (day === 'tomorrow') return days(g.id) === 1;
    return day === 'any' || [5, 6].includes(weekday(b.start)); // Friday and Saturday
  });
  const unread = state.notices.filter((n) => !n.read).length;
  const nextBooking = next && state.bookings[next.bookingId];
  const [time, half] = nextBooking ? clock(nextBooking.start).split(' ') : [];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.white }} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ backgroundColor: color.green, paddingTop: inset.top + 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: space, paddingRight: 8 }}>
          <T size={26} weight="heavy" color={color.white}>খেলা হোক</T>
          <Pressable
            accessibilityRole="button" accessibilityLabel={unread ? `Notifications, ${unread} new` : 'Notifications'}
            onPress={() => router.push('/notifications')} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="bell-outline" size={26} tint={color.white} />
            {unread > 0 && (
              <View style={{ position: 'absolute', top: 5, right: 4, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: color.red, alignItems: 'center', justifyContent: 'center' }}>
                <T size={13} weight="bold" color={color.white} style={{ lineHeight: 18 }}>{unread}</T>
              </View>
            )}
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="link" onPress={() => (next ? router.push(`/game/${next.id}`) : router.push('/book'))}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: space, paddingTop: 10, paddingBottom: 22 }}
        >
          <View style={{ width: 148, height: 148, borderRadius: 74, backgroundColor: color.red, alignItems: 'center', justifyContent: 'center' }}>
            <T size={time ? 42 : 56} weight="heavy" color={color.white} style={{ lineHeight: time ? 44 : 60 }}>{time ?? open.length}</T>
            <T size={16} weight="medium" color={color.white}>{half ?? 'open games'}</T>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T size={24} weight="bold" color={color.white}>{nextBooking ? relativeDay(nextBooking.start, now) : 'No game yet'}</T>
            <T color={color.white}>{nextBooking ? `Your next game, at ${state.venues[nextBooking.venueId].name}` : 'Join one below, or book a turf and host your own.'}</T>
          </View>
        </Pressable>
        <ShaplaBand />
      </View>

      <View style={{ paddingHorizontal: space }}>
        {invites.length > 0 && <><H>You’re invited</H>{invites.map((g) => <GameRow key={g.id} game={g} mine />)}</>}
        <H>Games with places left</H>
        <View style={{ gap: 8 }}>
          <Chips scroll>
            {([['any', 'Any day'], ['today', 'Today'], ['tomorrow', 'Tomorrow'], ['weekend', 'Fri and Sat']] as const).map(([k, l]) => <Chip key={k} label={l} on={day === k} onPress={() => setDay(k)} />)}
            {PRICES.map((p) => <Chip key={p} label={`Up to ৳${p}`} on={price === p} onPress={() => setPrice(price === p ? null : p)} />)}
          </Chips>
          <Chips scroll>{AREAS.map((a) => <Chip key={a} label={a} on={area === a} onPress={() => setArea(area === a ? null : a)} />)}</Chips>
        </View>
        {shown.map((g) => <GameRow key={g.id} game={g} />)}
        {shown.length === 0 && (
          <Empty title="No games match" body="Try another day or area, or host one yourself." action={<Button label="Book a turf" onPress={() => router.push('/book')} />} />
        )}
        <H>Tournaments</H>
        <Row icon="trophy-outline" title="Enter your team" sub={`${Object.values(state.tournaments).filter((t) => t.deadline > now).length} open for entries`} onPress={() => router.push('/tournaments')} />
      </View>
    </ScrollView>
  );
}
