import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/data/store';
import { participation, placesLeft } from '@/domain/engine';
import { DAY, startOfDay, weekday, when } from '@/domain/time';
import { Backdrop } from '@/ui/backdrop';
import { GameRow } from '@/ui/game-row';
import { Button, Chip, Chips, Empty, H, Icon, Marker, Muted, T } from '@/ui/kit';
import { color, space } from '@/ui/theme';

type Day = 'any' | 'today' | 'tomorrow' | 'weekend';

export default function Play() {
  const { state, now, me } = useStore();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const [listTop, setListTop] = useState(0);
  const [active, setActive] = useState(0);
  const [day, setDay] = useState<Day>('any');
  const [venue, setVenue] = useState<string | null>(null);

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
    if (venue && b.venueId !== venue) return false;
    if (day === 'today') return days(g.id) === 0;
    if (day === 'tomorrow') return days(g.id) === 1;
    return day === 'any' || [5, 6].includes(weekday(b.start)); // Friday and Saturday
  });
  const unread = state.notices.filter((n) => !n.read).length;
  const cups = Object.values(state.tournaments).filter((t) => t.deadline > now).length;

  const menu = [
    {
      label: 'Kick-off',
      sub: next ? `${when(start(next.id), now)} at ${state.venues[state.bookings[next.bookingId].venueId].name}` : `${open.length} games need players`,
      go: () => (next ? router.push(`/game/${next.id}`) : scroll.current?.scrollTo({ y: listTop, animated: true })),
    },
    { label: 'Book a turf', sub: 'Pick a time and host your own game', go: () => router.push('/book') },
    { label: 'Tournaments', sub: `${cups} open for entries`, go: () => router.push('/tournaments') },
    { label: 'Teammates', sub: `${state.teammates.length} saved players`, go: () => router.push('/teammates') },
    { label: 'Pitch alerts', sub: 'Hear when a booked slot opens up', go: () => router.push('/alerts') },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: color.night }}>
      <Backdrop />
      <ScrollView ref={scroll}>
        <View style={{ paddingTop: inset.top + 8, minHeight: 452 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: space, paddingRight: 12 }}>
            <T size={27} weight="heavy" color={color.ivory}>খেলা হোক</T>
            <Pressable
              accessibilityRole="button" accessibilityLabel={unread ? `Notifications, ${unread} new` : 'Notifications'}
              onPress={() => router.push('/notifications')}
              style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: color.night, borderRadius: 24 }}
            >
              <Icon name="bell-outline" size={25} tint={color.ivory} />
              {unread > 0 && (
                <View style={{ position: 'absolute', top: 3, right: 2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: color.red, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={13} weight="bold" style={{ lineHeight: 18 }}>{unread}</T>
                </View>
              )}
            </Pressable>
          </View>
          <View style={{ marginTop: 'auto', paddingBottom: 22, paddingLeft: 14 }}>
            {menu.map((m, i) => {
              const on = i === active;
              return (
                <Pressable
                  key={m.label} accessibilityRole="button" accessibilityLabel={`${m.label}. ${m.sub}`}
                  onHoverIn={() => setActive(i)} onFocus={() => setActive(i)} onPressIn={() => setActive(i)} onPress={m.go}
                  style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44, alignSelf: 'flex-start' }}
                >
                  <View style={{ width: 18, paddingTop: on ? 7 : 0 }}>{on && <Marker height={32} />}</View>
                  <View style={{ justifyContent: 'center', minHeight: 44 }}>
                    <T
                      size={on ? 38 : 21} weight={on ? 'slab' : 'caps'} color={on ? color.text : '#D8D3C0'}
                      style={{ textTransform: 'uppercase', textShadowColor: color.night, textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } }}
                    >
                      {m.label}
                    </T>
                    {on && (
                      <View style={{ backgroundColor: color.night, paddingHorizontal: 8, marginLeft: -4, marginBottom: 6, alignSelf: 'flex-start' }}>
                        <T size={15} weight="medium">{m.sub}</T>
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View onLayout={(e) => setListTop(e.nativeEvent.layout.y)} style={{ backgroundColor: color.night, paddingHorizontal: space, paddingBottom: 32 }}>
          {invites.length > 0 && <><H style={{ marginTop: 18, marginBottom: 0 }}>You’re invited</H>{invites.map((g) => <GameRow key={g.id} game={g} mine />)}</>}
          <H style={{ marginTop: invites.length ? 30 : 18 }}>Games with places left</H>
          <View style={{ gap: 8 }}>
            <Chips scroll>
              {([['any', 'Any day'], ['today', 'Today'], ['tomorrow', 'Tomorrow'], ['weekend', 'Fri and Sat']] as const).map(([k, l]) => <Chip key={k} label={l} on={day === k} onPress={() => setDay(k)} />)}
            </Chips>
            <Chips scroll>
              <Chip label="All turfs" on={!venue} onPress={() => setVenue(null)} />
              {Object.values(state.venues).map((v) => <Chip key={v.id} label={v.name} on={venue === v.id} onPress={() => setVenue(v.id)} />)}
            </Chips>
          </View>
          {shown.map((g) => <GameRow key={g.id} game={g} />)}
          {shown.length === 0 && (
            <Empty title="No games match" body="Try another day or turf, or host one yourself." action={<Button label="Book a turf" onPress={() => router.push('/book')} />} />
          )}
          <Muted style={{ marginTop: 16 }}>Games, players and prices are samples for now.</Muted>
        </View>
      </ScrollView>
    </View>
  );
}
