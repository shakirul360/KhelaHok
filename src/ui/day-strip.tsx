import { Pressable, ScrollView } from 'react-native';
import { useStore } from '@/data/store';
import { DAY, dateLabel, dayNumber, monthName, shortDay, startOfDay } from '@/domain/time';
import { T } from './kit';
import { color, radius, space } from './theme';

export function DayStrip({ value, onChange, days = 21 }: { value: number; onChange: (day: number) => void; days?: number }) {
  const { now } = useStore();
  const today = startOfDay(now);
  const list = Array.from({ length: days }, (_, i) => today + i * DAY);
  // A day opened from an alert can lie beyond the strip.
  if (!list.includes(value) && value > today) list.push(value);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space, flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingHorizontal: space }}>
      {list.map((d) => {
        const on = d === value;
        return (
          <Pressable
            key={d} accessibilityRole="button" accessibilityLabel={dateLabel(d)} accessibilityState={{ selected: on }} onPress={() => onChange(d)}
            style={{ width: 58, paddingVertical: 8, borderRadius: radius, alignItems: 'center', backgroundColor: on ? color.green : color.mist }}
          >
            <T size={14} weight="medium" color={on ? color.white : color.muted}>{d === today ? 'Today' : shortDay(d)}</T>
            <T size={22} weight="heavy" color={on ? color.white : color.ink}>{dayNumber(d)}</T>
            <T size={13} color={on ? color.white : color.muted}>{monthName(d)}</T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
