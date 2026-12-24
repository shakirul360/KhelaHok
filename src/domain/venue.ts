/**
 * What a turf can do with its own calendar, prices and money. Like the booking
 * rules, every function takes the current state and returns a new one.
 */
import {
  RuleError, SLOT_LENGTH, closureOn, collected, entriesFor, getSlot, isActive, notify, record, slotId, slotsOn, takeId, taka, venueCancel,
} from './engine';
import { DAY, HOUR, monthStart, startOfDay } from './time';
import type { Booking, Closure, CutoffHours, Id, Pitch, Slot, SlotEdit, Staff, State, Tournament, Venue } from './types';

const refuse = (message: string): never => {
  throw new RuleError(message);
};

export type SlotUse =
  | { kind: 'app'; booking: Booking }
  | { kind: 'phone'; edit?: SlotEdit }
  | { kind: 'closed'; closure?: Closure }
  | { kind: 'free' };

export function slotUse(s: State, slot: Slot): SlotUse {
  const booking = Object.values(s.bookings).find((b) => b.slotId === slot.id && isActive(b));
  if (booking) return { kind: 'app', booking };
  const edit = s.slotEdits?.[slot.id];
  if (edit?.status === 'booked') return { kind: 'phone', edit };
  const closure = closureOn(s, slot.venueId, slot.start);
  if (closure || edit?.status === 'closed') return { kind: 'closed', closure };
  return slot.taken ? { kind: 'phone' } : { kind: 'free' };
}

export const pitchesOf = (s: State, venueId: Id) => Object.values(s.pitches).filter((p) => p.venueId === venueId);
export const bookingsOf = (s: State, venueId: Id) =>
  Object.values(s.bookings).filter((b) => b.venueId === venueId).sort((a, b) => a.start - b.start);
export const gameOf = (s: State, bookingId: Id) => Object.values(s.games).find((g) => g.bookingId === bookingId)!;

const putEdit = (s: State, id: Id, change: Partial<SlotEdit>): State => ({
  ...s, slotEdits: { ...s.slotEdits, [id]: { ...s.slotEdits?.[id], ...change, slotId: id } },
});

/** A slot the turf may still change: it exists, hasn't started and nobody holds it. */
function changeable(s: State, id: Id, now: number): Slot {
  const slot = getSlot(s, id) ?? refuse('That slot isn’t on your calendar any more.');
  if (slot.start <= now) refuse('This slot has already started.');
  if (slotUse(s, slot).kind === 'app') refuse('A host has booked this slot in the app. Open the booking to cancel it.');
  return slot;
}

// ---------------------------------------------------------------- slots

export function markBooked(
  s: State, id: Id, a: { name: string; phone: string; paid: boolean; weeks: number }, now: number,
): { state: State; booked: number } {
  const first = changeable(s, id, now);
  if (first.taken) refuse('This slot isn’t free.');
  if (!a.name.trim()) refuse('Add the name of the person who booked.');
  let next = s;
  let regularId: Id | undefined;
  if (a.weeks > 1) [next, regularId] = takeId(next, 'r');
  let booked = 0;
  for (let i = 0; i < a.weeks; i++) {
    const slot = getSlot(next, slotId(first.pitchId, first.start + i * 7 * DAY));
    if (!slot || slot.taken) continue;
    // The price is fixed now, so a later price change doesn't touch it.
    next = putEdit(next, slot.id, {
      status: 'booked', name: a.name.trim(), phone: a.phone.trim(), paid: a.paid && i === 0, price: slot.price, regularId,
    });
    booked++;
  }
  return { state: next, booked };
}

const cleared = { status: 'open', name: undefined, phone: undefined, paid: undefined, regularId: undefined, price: undefined } as const;

export function freeSlot(s: State, id: Id, now: number): State {
  const slot = changeable(s, id, now);
  if (closureOn(s, slot.venueId, slot.start) && s.slotEdits?.[id]?.status !== 'booked') refuse('The turf is closed that day. Remove the closure to reopen it.');
  return putEdit(s, id, cleared);
}

export const regularSlots = (s: State, regularId: Id) =>
  Object.values(s.slotEdits ?? {}).filter((e) => e.regularId === regularId && e.status === 'booked')
    .map((e) => getSlot(s, e.slotId)!).sort((a, b) => a.start - b.start);

export const endRegular = (s: State, regularId: Id, now: number): State =>
  regularSlots(s, regularId).filter((x) => x.start > now).reduce((next, x) => freeSlot(next, x.id, now), s);

export function closeSlot(s: State, id: Id, now: number): State {
  if (changeable(s, id, now).taken) refuse('This slot isn’t free.');
  return putEdit(s, id, { status: 'closed' });
}

export function setSlotTerms(s: State, id: Id, a: { price?: number; cutoffHours?: CutoffHours }, now: number): State {
  if (changeable(s, id, now).taken) refuse('This slot isn’t free.');
  if (a.price !== undefined && a.price <= 0) refuse('Enter a price.');
  return putEdit(s, id, a);
}

export function setPaid(s: State, id: Id, paid: boolean): State {
  if (s.slotEdits?.[id]?.status !== 'booked') refuse('Only phone bookings are paid at the turf.');
  return putEdit(s, id, { paid });
}

// ---------------------------------------------------------------- closures and notices

const inside = (start: number, from: number, to: number) => start >= from && start < to + DAY;

/** Who is already booked on days the turf wants to close. */
export function bookedBetween(s: State, venueId: Id, from: number, to: number, now: number) {
  const app = bookingsOf(s, venueId).filter((b) => isActive(b) && b.start > now && inside(b.start, from, to));
  const phone: Slot[] = [];
  for (const p of pitchesOf(s, venueId)) {
    for (let d = from; d <= to; d += DAY) phone.push(...slotsOn(s, p.id, d, now).filter((x) => slotUse(s, x).kind === 'phone'));
  }
  return { app, phone };
}

export function postNotice(s: State, venueId: Id, title: string, body: string, now: number): State {
  if (!title.trim()) refuse('Give the notice a title.');
  const [next, id] = takeId(s, 'vn');
  const notice = { title: title.trim(), body: body.trim(), at: now };
  const posted: State = { ...next, venueNotices: [{ ...notice, id, venueId }, ...(next.venueNotices ?? [])] };
  const games = new Set(bookingsOf(s, venueId).map((b) => gameOf(s, b.id).id));
  const players = new Set(s.participations.filter((p) => games.has(p.gameId) && p.status === 'confirmed').map((p) => p.userId));
  bookingsOf(s, venueId).forEach((b) => players.add(b.hostId));
  return [...players].reduce((st, userId) => notify(st, userId, {
    ...notice, kind: 'venue', title: `${s.venues[venueId].name}: ${notice.title}`, href: `/venue/${venueId}`,
  }), posted);
}

/** Close whole days. App bookings are cancelled with a full refund; phone bookings stay for the turf to call. */
export function closeDays(s: State, a: { venueId: Id; from: number; to: number; reason: string }, now: number): State {
  const from = startOfDay(a.from);
  const to = startOfDay(a.to);
  if (to < from) refuse('The last day must be on or after the first day.');
  if (to < startOfDay(now)) refuse('Those days have passed.');
  let next = s;
  for (const b of bookedBetween(s, a.venueId, from, to, now).app) next = venueCancel(next, gameOf(next, b.id).id, now, a.reason.trim());
  const [withId, id] = takeId(next, 'c');
  return { ...withId, closures: [...(withId.closures ?? []), { id, venueId: a.venueId, from, to, reason: a.reason.trim() }] };
}

export const removeClosure = (s: State, id: Id): State => ({ ...s, closures: s.closures?.filter((c) => c.id !== id) });
export const removeNotice = (s: State, id: Id): State => ({ ...s, venueNotices: s.venueNotices?.filter((n) => n.id !== id) });

// ---------------------------------------------------------------- settings

/** New rules apply to new bookings only: each booking keeps the terms it was made with. */
export function setRules(s: State, venueId: Id, a: Partial<Pick<Venue, 'cutoffHours' | 'deposit' | 'depositCutPct'>>): State {
  if (a.deposit !== undefined && a.deposit <= 0) refuse('Enter a deposit.');
  return { ...s, venues: { ...s.venues, [venueId]: { ...s.venues[venueId], ...a } } };
}

export function savePitch(s: State, id: Id, a: Partial<Pick<Pitch, 'name' | 'side' | 'surface' | 'basePrice' | 'peakPrice'>>): State {
  const p = { ...s.pitches[id], ...a };
  if (!p.name.trim()) refuse('Give the pitch a name.');
  if (p.basePrice <= 0 || p.peakPrice <= 0) refuse('Enter both prices.');
  return { ...s, pitches: { ...s.pitches, [id]: { ...p, name: p.name.trim() } } };
}

export function addPitch(s: State, venueId: Id, a: Pick<Pitch, 'name' | 'side' | 'basePrice' | 'peakPrice'>): State {
  const [next, id] = takeId(s, `${venueId}-`);
  return savePitch({ ...next, pitches: { ...next.pitches, [id]: { ...a, id, venueId, surface: '' } } }, id, {});
}

const LENGTH = SLOT_LENGTH / HOUR;
/** Half hours that still fit a full slot between the day's other kick-offs. */
export function roomFor(starts: number[]) {
  const all = Array.from({ length: 36 }, (_, i) => 5 + i / 2);
  return all.filter((h) => starts.every((x) => Math.abs(x - h) >= LENGTH));
}

export function setKickOffs(s: State, pitchId: Id, days: number[], starts: number[]): State {
  const sorted = [...starts].sort((a, b) => a - b);
  if (sorted.some((h, i) => i > 0 && h - sorted[i - 1] < LENGTH)) refuse('Kick-offs must be at least 90 minutes apart.');
  const p = s.pitches[pitchId];
  const week = { ...p.week };
  days.forEach((d) => { week[d] = sorted; });
  return { ...s, pitches: { ...s.pitches, [pitchId]: { ...p, week } } };
}

export const staffOf = (s: State, venueId: Id) => (s.staff ?? []).filter((x) => x.venueId === venueId);

export function addStaff(s: State, a: Omit<Staff, 'id'>): State {
  if (!a.name.trim()) refuse('Add their name.');
  if (!/^(\+?880|0)?1[3-9]\d{8}$/.test(a.phone.replace(/[\s-]/g, ''))) refuse('Enter a Bangladeshi mobile number.');
  const [next, id] = takeId(s, 'st');
  return { ...next, staff: [...(next.staff ?? []), { ...a, name: a.name.trim(), id }] };
}

export function removeStaff(s: State, id: Id): State {
  const who = s.staff?.find((x) => x.id === id);
  if (who?.role === 'owner' && staffOf(s, who.venueId).filter((x) => x.role === 'owner').length === 1) refuse('A turf needs at least one owner.');
  return { ...s, staff: s.staff?.filter((x) => x.id !== id) };
}

// ---------------------------------------------------------------- tournaments

export function addTournament(s: State, t: Omit<Tournament, 'id'>, now: number): { state: State; id: Id } {
  if (!t.name.trim()) refuse('Give the tournament a name.');
  if (t.fee <= 0) refuse('Enter an entry fee.');
  if (t.maxTeams < 2) refuse('A tournament needs at least two teams.');
  if (t.deadline <= now) refuse('Entries must close in the future.');
  if (t.deadline > t.startsAt) refuse('Entries must close before the tournament starts.');
  const [next, id] = takeId(s, 't');
  return { state: { ...next, tournaments: { ...next.tournaments, [id]: { ...t, id, name: t.name.trim(), about: t.about.trim() } } }, id };
}

/** Every team gets its entry fee back as credit. */
export function cancelTournament(s: State, id: Id, now: number): State {
  const t = s.tournaments[id];
  if (t.startsAt <= now) refuse('This tournament has already started.');
  let next = s;
  for (const e of entriesFor(s, id)) {
    next = record(next, { userId: e.captainId, type: 'refund', amount: t.fee, method: 'Credit', at: now, entryId: e.id, label: t.name });
    next = notify(next, e.captainId, {
      kind: 'venue', title: `${t.name} is cancelled`, body: `${taka(t.fee)} was added to your credit.`, at: now, href: '/payments',
    });
  }
  const { [id]: _gone, ...tournaments } = next.tournaments;
  return { ...next, tournaments, entries: next.entries.filter((e) => e.tournamentId !== id) };
}

// ---------------------------------------------------------------- money

export interface MoneyLine {
  key: Id;
  at: number;
  who: string;
  what: 'played' | 'kept' | 'refunded' | 'held' | 'desk' | 'owed' | 'entries';
  amount: number;
  bookingId?: Id;
  slotId?: Id;
}

/** The turf's money for the Dhaka month that holds `month`, by the day of the game. */
export function monthMoney(s: State, venueId: Id, month: number, now: number) {
  const from = monthStart(month);
  const to = monthStart(from + 32 * DAY);
  const lines: MoneyLine[] = [];
  const within = (t: number) => t >= from && t < to;

  for (const b of bookingsOf(s, venueId).filter((x) => within(x.start))) {
    const line = { key: b.id, at: b.start, who: s.users[b.hostId]?.name ?? 'Host', bookingId: b.id };
    if (b.status === 'cancelled') {
      const kept = b.cancelledBy === 'venue' ? 0 : b.depositCut;
      const back = s.payments.filter((p) => p.bookingId === b.id && p.type === 'refund').reduce((n, p) => n + p.amount, 0);
      if (kept) lines.push({ ...line, what: 'kept', amount: kept });
      if (back) lines.push({ ...line, key: `${b.id}-back`, what: 'refunded', amount: back });
    } else if (b.start <= now) lines.push({ ...line, what: 'played', amount: b.price });
    // Players can add up to more than the price. The rest goes back to them at kick-off.
    else lines.push({ ...line, what: 'held', amount: Math.min(b.price, collected(s, gameOf(s, b.id).id)) });
  }
  for (const e of Object.values(s.slotEdits ?? {})) {
    const slot = e.status === 'booked' ? getSlot(s, e.slotId) : undefined;
    if (!slot || slot.venueId !== venueId || !within(slot.start)) continue;
    const line = { key: slot.id, at: slot.start, who: e.name ?? 'Phone booking', slotId: slot.id, amount: slot.price };
    if (e.paid) lines.push({ ...line, what: 'desk' });
    else if (slot.start <= now) lines.push({ ...line, what: 'owed' });
  }
  for (const t of Object.values(s.tournaments).filter((x) => x.venueId === venueId && within(x.startsAt))) {
    const amount = entriesFor(s, t.id).length * t.fee;
    if (amount) lines.push({ key: t.id, at: t.startsAt, who: t.name, what: 'entries', amount });
  }
  const sum = (...what: MoneyLine['what'][]) => lines.filter((x) => what.includes(x.what)).reduce((n, x) => n + x.amount, 0);
  return { from, lines: lines.sort((a, b) => b.at - a.at), sum };
}

/** Share of the week's offered slots that are booked. */
export function weekFill(s: State, venueId: Id, from: number) {
  let all = 0;
  let booked = 0;
  for (const p of pitchesOf(s, venueId)) {
    for (let i = 0; i < 7; i++) {
      for (const slot of slotsOn(s, p.id, from + i * DAY, 0)) {
        const { kind } = slotUse(s, slot);
        if (kind === 'closed') continue;
        all++;
        if (kind !== 'free') booked++;
      }
    }
  }
  return { all, booked };
}
