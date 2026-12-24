import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { taka } from '@/domain/engine';
import { DAY, clock, dateLabel, monthName, monthStart } from '@/domain/time';
import { monthMoney, type MoneyLine } from '@/domain/venue';
import { Chip, Chips, H, Icon, Muted, Row, T } from '@/ui/kit';
import { color } from '@/ui/theme';
import { useOwner } from '@/turf/store';
import { Columns, Figure, Figures, Page } from '@/turf/ui';

const WHAT: Record<MoneyLine['what'], string> = {
  played: 'Paid in the app', desk: 'Paid at the turf', kept: 'Kept from a cancelled deposit', entries: 'Tournament entries',
  held: 'Paid so far for a coming game', owed: 'Still owed at the turf', refunded: 'Given back to players',
};
const FILTERS: { label: string; what: MoneyLine['what'][] }[] = [
  { label: 'Earned', what: ['played', 'desk', 'kept', 'entries'] },
  { label: 'Coming up', what: ['held'] },
  { label: 'Still owed', what: ['owed'] },
  { label: 'Refunded', what: ['refunded'] },
];

export default function Earnings() {
  const { state, now, venue, desk } = useOwner();
  const router = useRouter();
  const [month, setMonth] = useState(monthStart(now));
  const [filter, setFilter] = useState(0);
  if (desk.role !== 'owner') return <Redirect href="/turf" />;
  const { lines, sum } = monthMoney(state, venue.id, month, now);
  const shown = lines.filter((x) => FILTERS[filter].what.includes(x.what));
  const step = (to: number, icon: 'chevron-left' | 'chevron-right', label: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => setMonth(monthStart(to))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={28} tint={color.ivory} />
    </Pressable>
  );
  const open = (x: MoneyLine) => (x.bookingId ? `/turf/booking/${x.bookingId}` : x.slotId ? `/turf/slot/${encodeURIComponent(x.slotId)}` : `/turf/tournaments/${x.key}`);

  return (
    <Page
      title="Earnings" width={1120}
      right={(
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {step(month - DAY, 'chevron-left', 'Previous month')}
          <T weight="bold" style={{ minWidth: 40, textAlign: 'center' }}>{monthName(month)}</T>
          {step(month + 32 * DAY, 'chevron-right', 'Next month')}
        </View>
      )}
    >
      <Figures>
        <Figure label="Earned" value={taka(sum(...FILTERS[0].what))} sub="Games played and deposits kept" />
        <Figure label="Coming up" value={taka(sum('held'))} sub="Held until each game is played" />
        <Figure label="Still owed" value={taka(sum('owed'))} sub="Phone bookings not marked paid" />
      </Figures>
      <Columns
        main={(
          <>
            <H>Every payment</H>
            <Chips scroll>{FILTERS.map((f, i) => <Chip key={f.label} label={f.label} on={i === filter} onPress={() => setFilter(i)} />)}</Chips>
            <View style={{ marginTop: 6 }}>
              {shown.map((x) => (
                <Row
                  key={x.key} title={x.who} sub={`${WHAT[x.what]}. ${dateLabel(x.at)}, ${clock(x.at)}`}
                  right={<T weight="bold" color={x.what === 'refunded' || x.what === 'owed' ? color.redText : color.ivory}>{taka(x.amount)}</T>}
                  onPress={() => router.push(open(x) as '/')}
                />
              ))}
              {!shown.length && <Muted style={{ marginTop: 14 }}>Nothing here this month.</Muted>}
            </View>
          </>
        )}
        side={(
          <>
            <H>Where it came from</H>
            {FILTERS[0].what.map((w) => <Row key={w} title={WHAT[w]} right={<T weight="bold">{taka(sum(w))}</T>} />)}
            <Muted style={{ marginTop: 14 }}>KhelaHok’s own fee and how often turfs are paid out aren’t decided yet, so neither is taken off here.</Muted>
          </>
        )}
      />
    </Page>
  );
}
