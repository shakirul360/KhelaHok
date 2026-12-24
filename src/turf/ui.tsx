import { usePathname, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DAY, dateLabel, dayNumber, monthName, shortDay, startOfDay } from '@/domain/time';
import type { Slot, State } from '@/domain/types';
import { gameOf, slotUse, type SlotUse } from '@/domain/venue';
import { Backdrop } from '@/ui/backdrop';
import { Icon, Marker, Muted, T, type IconName } from '@/ui/kit';
import { LEAN, color, space } from '@/ui/theme';
import { useOwner } from './store';

/** Laptops and tablets on their side get the menu down the left. */
export const useWide = () => useWindowDimensions().width >= 960;

interface Item { href: string; label: string; icon: IconName; ownerOnly?: boolean }
export const MENU: Item[] = [
  { href: '/turf', label: 'Today', icon: 'whistle' },
  { href: '/turf/calendar', label: 'Calendar', icon: 'calendar-month' },
  { href: '/turf/regulars', label: 'Regulars', icon: 'calendar-sync' },
  { href: '/turf/tournaments', label: 'Tournaments', icon: 'trophy' },
  { href: '/turf/notices', label: 'Notices', icon: 'bullhorn' },
  { href: '/turf/earnings', label: 'Earnings', icon: 'cash-multiple', ownerOnly: true },
  { href: '/turf/settings', label: 'Settings', icon: 'cog', ownerOnly: true },
  { href: '/turf/test-tools', label: 'Test tools', icon: 'flask' },
];
const inBar = ['/turf', '/turf/calendar', '/turf/earnings'];
const MORE: Item = { href: '/turf/more', label: 'More', icon: 'menu' };

const useMenu = () => {
  const { desk } = useOwner();
  return MENU.filter((m) => desk.role === 'owner' || !m.ownerOnly);
};
export const useMoreMenu = () => useMenu().filter((m) => !inBar.includes(m.href));

/** The menu item that holds the open page. */
function useOpen() {
  const path = usePathname();
  if (path.startsWith('/turf/booking') || path.startsWith('/turf/slot')) return '/turf/calendar';
  if (path.startsWith('/turf/pitch')) return '/turf/settings';
  return MENU.find((m) => m.href !== '/turf' && path.startsWith(m.href))?.href ?? path;
}

export function Shell({ children }: { children: ReactNode }) {
  const wide = useWide();
  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: color.night }}>
      {wide && <SideMenu />}
      <View style={{ flex: 1 }}>{children}</View>
      {!wide && <BottomBar />}
    </View>
  );
}

function SideMenu() {
  const { venue, chooseSide } = useOwner();
  const router = useRouter();
  const open = useOpen();
  return (
    <View style={{ width: 272, overflow: 'hidden', borderRightWidth: 1, borderColor: color.line }}>
      <Image source={require('../../assets/neighbourhood.jpg')} resizeMode="cover" style={{ position: 'absolute', width: '100%', height: '100%', opacity: 0.4 }} />
      <View style={{ padding: 24, paddingTop: 28 }}>
        <T size={30} weight="heavy">খেলা হোক</T>
        <T weight="medium" color={color.ivory}>{venue.name}</T>
      </View>
      <View accessibilityRole="menu" style={{ paddingTop: 20 }}>
        {useMenu().map((m) => {
          const on = open === m.href;
          return (
            <Pressable
              key={m.href} accessibilityRole="menuitem" accessibilityState={{ selected: on }} onPress={() => router.navigate(m.href as '/')}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, height: 46, paddingLeft: 14, opacity: pressed ? 0.7 : 1 })}
            >
              <View style={{ width: 16 }}>{on && <Marker height={28} />}</View>
              <T size={on ? 25 : 20} weight={on ? 'slab' : 'caps'} color={on ? color.text : color.ivoryDeep}>{m.label}</T>
            </Pressable>
          );
        })}
      </View>
      <Pressable accessibilityRole="button" onPress={() => chooseSide('play')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 24, marginTop: 'auto', marginBottom: 16 }}>
        <Icon name="soccer" size={20} tint={color.ivory} />
        <T weight="bold" color={color.ivory}>Switch to playing</T>
      </Pressable>
    </View>
  );
}

function BottomBar() {
  const inset = useSafeAreaInsets();
  const router = useRouter();
  const open = useOpen();
  const items = [...useMenu().filter((m) => inBar.includes(m.href)), MORE];
  return (
    <View style={{ paddingTop: 8, paddingBottom: inset.bottom + 8, paddingHorizontal: 18 }}>
      <View style={{ flexDirection: 'row' }} accessibilityRole="tablist">
        <View style={{ position: 'absolute', inset: 0, backgroundColor: color.ivory, transform: [{ skewX: LEAN }] }} />
        {items.map((m) => {
          const on = open === m.href || (m === MORE && !inBar.includes(open));
          return (
            <Pressable
              key={m.href} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={m.label}
              onPress={() => router.navigate(m.href as '/')} style={{ flex: 1, height: 56, alignItems: 'center', justifyContent: 'center' }}
            >
              {on && <View style={{ position: 'absolute', inset: 0, backgroundColor: color.red, transform: [{ skewX: LEAN }] }} />}
              <Icon name={m.icon} size={23} tint={on ? color.text : color.onIvory} />
              <T size={13} weight="bold" color={on ? color.text : color.onIvory} style={{ lineHeight: 17 }}>{m.label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** One page of the site. `back` names where a detail page returns to. */
export function Page({ title, back, width = 720, right, children }: {
  title: string; back?: string; width?: number; right?: ReactNode; children: ReactNode;
}) {
  const inset = useSafeAreaInsets();
  const router = useRouter();
  const wide = useWide();
  const side = wide ? 36 : space;
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, width: '100%', maxWidth: 620, opacity: 0.55 }}><Backdrop quiet /></View>
      <ScrollView key={title} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: inset.top + (wide ? 22 : 12), paddingHorizontal: side, paddingBottom: 48 }}>
        <View style={{ width: '100%', maxWidth: width }}>
          <Muted size={14}>Sample data. Prices, bookings and earnings are made up.</Muted>
          {back && (
            <Pressable
              accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace(back as '/'))}
              style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, marginLeft: -6, alignSelf: 'flex-start' }}
            >
              <Icon name="chevron-left" size={26} tint={color.ivory} />
              <T weight="bold" color={color.ivory}>Back</T>
            </Pressable>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: back ? 0 : 10, marginBottom: 14 }}>
            <Marker />
            <T size={32} weight="slab" color={color.ivory} accessibilityRole="header" style={{ flexShrink: 1, flexGrow: 1 }}>{title}</T>
            {right}
          </View>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

/** Two columns on a laptop, one on a phone. */
export function Columns({ main, side }: { main: ReactNode; side: ReactNode }) {
  const wide = useWide();
  return (
    <View style={{ flexDirection: wide ? 'row' : 'column', columnGap: 48 }}>
      <View style={{ flex: wide ? 3 : undefined }}>{main}</View>
      <View style={{ flex: wide ? 2 : undefined }}>{side}</View>
    </View>
  );
}

export function Figure({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: 150, backgroundColor: color.surface, padding: 14 }}>
      <Muted>{label}</Muted>
      <T size={28} weight="slab" color={color.ivory}>{value}</T>
      {!!sub && <Muted size={14}>{sub}</Muted>}
    </View>
  );
}
export const Figures = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;

/** Seven days with arrows to the weeks around them. */
export function WeekBar({ from, day, onDay, onWeek }: { from: number; day?: number; onDay?: (d: number) => void; onWeek: (from: number) => void }) {
  const { now } = useOwner();
  const today = startOfDay(now);
  const arrow = (by: number, icon: IconName, label: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onWeek(from + by * 7 * DAY)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={28} tint={color.ivory} />
    </Pressable>
  );
  const last = from + 6 * DAY;
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {arrow(-1, 'chevron-left', 'Previous week')}
        <T weight="bold" style={{ flex: 1, textAlign: 'center' }}>
          {`${dayNumber(from)} ${monthName(from) === monthName(last) ? '' : `${monthName(from)} `}to ${dayNumber(last)} ${monthName(last)}`}
        </T>
        {arrow(1, 'chevron-right', 'Next week')}
      </View>
      {onDay && (
        <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
          {Array.from({ length: 7 }, (_, i) => from + i * DAY).map((d) => {
            const on = d === day;
            return (
              <Pressable
                key={d} accessibilityRole="button" accessibilityLabel={dateLabel(d)} accessibilityState={{ selected: on }} onPress={() => onDay(d)}
                style={{ flex: 1, paddingVertical: 8, alignItems: 'center', backgroundColor: on ? color.red : color.surface }}
              >
                <T size={13} weight="medium" color={on ? color.text : color.muted}>{shortDay(d)}</T>
                <T size={19} weight="slab" color={d === today && !on ? color.redText : color.text}>{dayNumber(d)}</T>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** Each kind of slot has one colour everywhere on the site. */
export const useColour: Record<SlotUse['kind'], { bg: string; fg: string; sub: string; label: string }> = {
  app: { bg: color.green, fg: color.text, sub: color.ivory, label: 'Booked in the app' },
  phone: { bg: color.ivory, fg: color.onIvory, sub: '#3E5649', label: 'Booked by phone' },
  free: { bg: 'transparent', fg: color.text, sub: color.muted, label: 'Free' },
  closed: { bg: color.surface, fg: color.muted, sub: color.muted, label: 'Closed' },
};

/** Who holds a slot, and the one thing the turf wants to know about it. */
export function describe(s: State, slot: Slot, price: string, now: number) {
  const use = slotUse(s, slot);
  if (use.kind === 'app') {
    const g = gameOf(s, use.booking.id);
    const paid = s.participations.filter((p) => p.gameId === g.id && p.status === 'confirmed').length;
    return { use, who: s.users[use.booking.hostId].name, detail: g.status === 'open' || g.status === 'covering' ? `${paid} paid, needs ${g.min}` : `${paid} players`, href: `/turf/booking/${use.booking.id}` };
  }
  const href = `/turf/slot/${encodeURIComponent(slot.id)}`;
  if (use.kind === 'phone') return { use, who: use.edit?.name ?? 'Phone booking', detail: use.edit?.paid ? 'Paid' : slot.start > now ? 'Not paid yet' : `Owes ${price}`, href };
  if (use.kind === 'closed') return { use, who: 'Closed', detail: use.closure?.reason ?? '', href };
  return { use, who: 'Free', detail: price, href };
}
