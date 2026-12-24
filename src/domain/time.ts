/**
 * Every time in the app is shown in Dhaka time. Bangladesh is UTC+6 all year,
 * so a fixed offset is enough and works on every phone.
 */
const OFFSET = 6 * 3600_000;
export const MINUTE = 60_000;
export const HOUR = 3600_000;
export const DAY = 24 * HOUR;

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const local = (t: number) => new Date(t + OFFSET);

/** Midnight in Dhaka on the day that holds `t`. */
export const startOfDay = (t: number) => Math.floor((t + OFFSET) / DAY) * DAY - OFFSET;
/** Midnight in Dhaka on the first of the month that holds `t`. */
export const monthStart = (t: number) => Date.UTC(local(t).getUTCFullYear(), local(t).getUTCMonth(), 1) - OFFSET;
export const weekday = (t: number) => local(t).getUTCDay();
export const hourOf = (t: number) => local(t).getUTCHours() + local(t).getUTCMinutes() / 60;
export const dayName = (d: number) => DAYS[d];
export const shortDay = (t: number) => DAYS[weekday(t)].slice(0, 3);
export const dayNumber = (t: number) => local(t).getUTCDate();
export const monthName = (t: number) => MONTHS[local(t).getUTCMonth()];

export function clock(t: number) {
  const d = local(t);
  const h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, '0');
  return `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
}

/** An hour after midnight as a clock time: 18.5 is 6:30 PM. */
export const hourClock = (h: number) => clock(h * HOUR - OFFSET);
export const hourLabel = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`;
export const dateLabel = (t: number) => `${shortDay(t)} ${dayNumber(t)} ${monthName(t)}`;

export function relativeDay(t: number, now: number) {
  const diff = Math.round((startOfDay(t) - startOfDay(now)) / DAY);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return dateLabel(t);
}

export const when = (t: number, now: number) => `${relativeDay(t, now)}, ${clock(t)}`;
/** Always names the date, for deadlines that cost money. */
export const deadline = (t: number) => `${dateLabel(t)}, ${clock(t)}`;

export function span(ms: number) {
  if (ms <= 0) return 'now';
  if (ms < HOUR) return `${Math.max(1, Math.round(ms / MINUTE))} min`;
  if (ms < 6 * HOUR) {
    const h = Math.floor(ms / HOUR);
    const m = Math.floor((ms % HOUR) / MINUTE);
    return m ? `${h} h ${m} min` : h === 1 ? '1 hour' : `${h} hours`;
  }
  if (ms < 2 * DAY) {
    const h = Math.floor(ms / HOUR);
    return `${h} hours`;
  }
  return `${Math.floor(ms / DAY)} days`;
}
