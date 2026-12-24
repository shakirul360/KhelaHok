/**
 * Sample bookings, so a turf can try the site with a full calendar. Everything
 * here is invented, and a server replaces it later.
 */
import { bookSlot, bookWeekly, hostCancel, isActive, payShare, slotTaken, slotsOn, tick } from '@/domain/engine';
import { DAY, HOUR, hourOf, startOfDay } from '@/domain/time';
import type { Id, Slot, State } from '@/domain/types';
import { pitchesOf } from '@/domain/venue';

const CALLERS = ['Mr Selim', 'Kamrul bhai', 'Office group', 'Rezaul', 'School old boys', 'Shafiq', 'Bank side', 'Mizan', 'Apon’s group', 'Jahid'];

const slotsAround = (s: State, venueId: Id, now: number, from: number, to: number) =>
  pitchesOf(s, venueId).flatMap((p) => Array.from({ length: to - from + 1 }, (_, i) => slotsOn(s, p.id, startOfDay(now) + (from + i) * DAY, 0)).flat());

const open = (s: State, id: Id): State => ({ ...s, slotEdits: { ...s.slotEdits, [id]: { slotId: id, status: 'open' } } });
const inUse = (s: State, id: Id) => Object.values(s.bookings).some((b) => b.slotId === id && isActive(b));

/** A sample host books a slot at `at`, and `paid` players in all have paid. */
export function sampleBooking(s: State, slot: Slot, host: number, paid: number, at: number, visibility: 'public' | 'invite' = 'public'): { state: State; gameId: Id } {
  const side = s.pitches[slot.pitchId].side;
  const ids = Array.from({ length: 16 }, (_, i) => `u${((host - 1 + i) % 16) + 1}`);
  const r = bookSlot(open(s, slot.id), {
    slotId: slot.id, hostId: ids[0], method: 'bKash', min: side * 2 - 2, max: side * 2, visibility, note: '', inviteIds: ids.slice(1, paid),
  }, at);
  let state = r.state;
  ids.slice(0, paid).forEach((id, i) => {
    const p = state.participations.find((x) => x.gameId === r.gameId && x.userId === id);
    if (p && p.status !== 'confirmed') state = payShare(state, r.gameId, id, 'bKash', at + i * HOUR / 4);
  });
  return { state, gameId: r.gameId };
}

/**
 * Fill one turf's calendar around whatever is already booked there. The games
 * are invite-only, so they don't crowd the list players choose from.
 */
export function addTurfSample(state: State, venueId: Id, now: number): State {
  if (state.staff?.some((x) => x.venueId === venueId)) return state;
  // Nobody on this device takes part, so none of this lands in their notifications.
  let s: State = { ...state, me: null };
  const evening = (day: number, hour: number) =>
    slotsAround(s, venueId, now, day, day).find((x) => hourOf(x.start) >= hour && !inUse(s, x.id));
  const side = pitchesOf(s, venueId)[0].side;
  const full = side * 2;

  // days from today, earliest hour, host, players paid
  const bookings: [number, number, number, number][] = [
    [-13, 18, 3, full], [-10, 20, 6, full - 1], [-8, 17, 9, full - 2], [-6, 20, 11, full], [-5, 18, 2, full - 1], [-3, 20, 7, full], [-2, 18, 13, full - 2], [-1, 20, 10, full],
    [0, 15.5, 5, full], [0, 20, 12, full - 1], [1, 18, 15, full - 2], [2, 20, 3, 4], [3, 18, 16, 5], [4, 17, 7, 3], [6, 18, 9, full - 3], [9, 20, 11, 2],
  ];
  bookings.forEach(([day, hour, host, paid], i) => {
    const slot = evening(day, hour);
    if (slot) s = sampleBooking(s, slot, host, paid, Math.min(slot.start - 4 * DAY, now - (i + 2) * 7 * HOUR), 'invite').state;
  });

  // One host who cancelled in time, so the kept part of a deposit shows.
  const dropped = evening(-4, 18);
  if (dropped) {
    const r = sampleBooking(s, dropped, 14, 3, dropped.start - 6 * DAY, 'invite');
    s = hostCancel(r.state, r.gameId, 'u14', dropped.start - 4 * DAY);
  }

  // A weekly host in the app.
  const weekly = evening(-9, 21);
  if (weekly) {
    const weeks = Array.from({ length: 6 }, (_, i) => weekly.id.replace(String(weekly.start), String(weekly.start + i * 7 * DAY)));
    s = weeks.filter((id) => !inUse(s, id) && !s.slotEdits?.[id]).reduce(open, s);
    s = bookWeekly(s, {
      slotId: weekly.id, hostId: 'u8', method: 'Nagad', min: full - 2, max: full, visibility: 'invite', note: '', weeks: 6, breaks: [],
      inviteIds: Array.from({ length: full }, (_, i) => `u${i + 1}`).filter((id) => id !== 'u8'),
    }, weekly.start - 5 * DAY).state;
    for (const g of Object.values(s.games).filter((x) => x.hostId === 'u8' && s.bookings[x.bookingId].weeklyId && s.bookings[x.bookingId].venueId === venueId)) {
      const b = s.bookings[g.bookingId];
      if (b.start > now + 5 * DAY) continue;
      for (const p of s.participations.filter((x) => x.gameId === g.id && x.status !== 'confirmed').slice(0, full - 1)) {
        s = payShare(s, g.id, p.userId, 'bKash', Math.min(b.start - 3 * DAY, now - HOUR));
      }
    }
  }

  // The rest of the busy slots were booked by phone.
  let n = 0;
  const edits = { ...s.slotEdits };
  for (const slot of slotsAround(s, venueId, now, -31, 60)) {
    if (edits[slot.id] || inUse(s, slot.id)) continue;
    const taken = slotTaken(s, slot.id);
    if (taken) {
      edits[slot.id] = {
        slotId: slot.id, status: 'booked', name: CALLERS[n % CALLERS.length], phone: `+8801900000${String(100 + (n % 10))}`,
        paid: slot.start < now && n % 7 !== 0, price: slot.price,
      };
      n++;
    } else edits[slot.id] = { slotId: slot.id, status: 'open' };
  }
  s = {
    ...s, slotEdits: edits,
    staff: [
      ...(s.staff ?? []),
      { id: `${venueId}-owner`, venueId, name: 'Sample owner', phone: '+8801800000001', role: 'owner' },
      { id: `${venueId}-desk`, venueId, name: 'Sample front desk', phone: '+8801800000002', role: 'desk' },
    ],
  };
  return { ...tick(s, now), me: state.me };
}
