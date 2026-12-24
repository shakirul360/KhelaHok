import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useStore } from '@/data/store';
import { addAlert } from '@/domain/engine';
import { dayName, hourLabel } from '@/domain/time';
import { Button, Chip, Chips, H, LinkText, Muted, Row, Screen } from '@/ui/kit';
import { color } from '@/ui/theme';

const TIMES = [['Morning', 6, 12], ['Afternoon', 12, 17], ['Evening', 17, 21], ['Late night', 21, 24]] as const;

export default function Alerts() {
  const { venue } = useLocalSearchParams<{ venue?: string }>();
  const { state, me, act } = useStore();
  const [venueId, setVenueId] = useState<string | null>(venue ?? null);
  const [day, setDay] = useState(5);
  const [time, setTime] = useState<(typeof TIMES)[number]>(TIMES[2]);

  return (
    <Screen
      title="Pitch alerts"
      footer={<Button label="Set alert" onPress={() => act((s) => addAlert(s, { userId: me.id, venueId, weekday: day, fromHour: time[1], toHour: time[2] }), 'Alert set.')} />}
    >
      <Muted style={{ marginTop: 16 }}>When a booked slot opens up again, you hear about it first.</Muted>
      {state.alerts.length > 0 && <H>Active alerts</H>}
      {state.alerts.map((a) => (
        <Row key={a.id} icon="bell-outline" title={a.venueId ? state.venues[a.venueId].name : 'Any turf'} sub={`${dayName(a.weekday)}s, ${hourLabel(a.fromHour)} to ${a.toHour === 24 ? 'midnight' : hourLabel(a.toHour)}`}
          right={<LinkText label="Remove" tint={color.muted} onPress={() => act((s) => ({ ...s, alerts: s.alerts.filter((x) => x.id !== a.id) }))} />} />
      ))}
      <H>Turf</H>
      <Chips>
        <Chip label="Any turf" on={!venueId} onPress={() => setVenueId(null)} />
        {Object.values(state.venues).map((v) => <Chip key={v.id} label={v.name} on={venueId === v.id} onPress={() => setVenueId(v.id)} />)}
      </Chips>
      <H>Day</H>
      <Chips>{[6, 0, 1, 2, 3, 4, 5].map((d) => <Chip key={d} label={dayName(d)} on={day === d} onPress={() => setDay(d)} />)}</Chips>
      <H>Time</H>
      <Chips>{TIMES.map((t) => <Chip key={t[0]} label={t[0]} on={time === t} onPress={() => setTime(t)} />)}</Chips>
    </Screen>
  );
}
