/**
 * The booking rules. Every function takes the current state and returns a new
 * one, so the same rules can later run on a server and be tested on their own.
 */
import { DAY, HOUR, MINUTE, clock, dateLabel, deadline, hourOf, startOfDay, weekday } from './time';
import type {
  Booking, CancelledBy, Game, Group, Id, Notice, Participation, PayMethod, Payment, PaymentType,
  Pitch, PitchAlert, Slot, State, Venue,
} from './types';

/** Time paid players have to cover a shortfall after the cutoff. Proposed, not confirmed. */
export const COVER_WINDOW = 2 * HOUR;
export const BOOKING_WINDOW_DAYS = 60;

/** A rule said no. The message is written for the player. */
export class RuleError extends Error {}
const refuse = (message: string): never => {
  throw new RuleError(message);
};

export const taka = (n: number) => `৳${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

// ---------------------------------------------------------------- slots

/** Kick-off times on offer, as hours after midnight. Each slot is 90 minutes. */
export const USUAL_STARTS = [6.5, 8, 15.5, 17, 18.5, 20, 21.5];
export const SLOT_LENGTH = 1.5 * HOUR;

const isPeak = (start: number) => {
  const d = weekday(start);
  const h = hourOf(start);
  // Friday and Saturday are the weekend, and Thursday night starts it.
  return h >= 17 && h < 23 ? true : d === 5 || d === 6;
};

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}

export const slotId = (pitchId: Id, start: number) => `${pitchId}@${start}`;

export const isActive = (b: Booking) => b.status !== 'cancelled';

export const kickOffs = (pitch: Pitch, day: number) => pitch.week?.[day] ?? USUAL_STARTS;

export function parseSlotId(id: Id): { pitchId: Id; start: number } {
  const at = id.lastIndexOf('@');
  return { pitchId: id.slice(0, at), start: Number(id.slice(at + 1)) };
}

export const closureOn = (s: State, venueId: Id, start: number) =>
  s.closures?.find((c) => c.venueId === venueId && start >= c.from && start < c.to + DAY);

/** Someone holds this exact slot, in the app or by phone. */
const isHeld = (s: State, id: Id) =>
  s.slotEdits?.[id]?.status === 'booked' || Object.values(s.bookings).some((b) => b.slotId === id && isActive(b));

/** Another held slot on the pitch runs into this one. It can happen after a turf moves its kick-off times. */
function overlapsHeld(s: State, pitchId: Id, start: number) {
  const near = (other: number) => other !== start && Math.abs(other - start) < SLOT_LENGTH;
  if (Object.values(s.bookings).some((b) => b.pitchId === pitchId && isActive(b) && near(b.start))) return true;
  if (!s.slotEdits) return false;
  // Kick-offs fall on the hour or the half hour.
  for (let t = start - SLOT_LENGTH + 30 * MINUTE; t < start + SLOT_LENGTH; t += 30 * MINUTE) {
    if (t !== start && s.slotEdits[slotId(pitchId, t)]?.status === 'booked') return true;
  }
  return false;
}

export function slotTaken(s: State, id: Id) {
  if (isHeld(s, id)) return true;
  const { pitchId, start } = parseSlotId(id);
  if (overlapsHeld(s, pitchId, start) || closureOn(s, s.pitches[pitchId].venueId, start)) return true;
  const edit = s.slotEdits?.[id]?.status;
  if (edit) return edit !== 'open';
  // A slot freed by a cancellation in the app is genuinely open again.
  if (Object.values(s.bookings).some((b) => b.slotId === id)) return false;
  // Once a turf runs its own calendar, only what it marked is taken.
  if (s.staff?.some((x) => x.venueId === s.pitches[pitchId].venueId)) return false;
  // Sample data: stands in for phone and walk-in bookings the venue marked.
  return hash(id) % 100 < 38;
}

function makeSlot(s: State, pitch: Pitch, start: number): Slot {
  const id = slotId(pitch.id, start);
  const edit = s.slotEdits?.[id];
  return {
    id, pitchId: pitch.id, venueId: pitch.venueId, start, end: start + SLOT_LENGTH,
    price: edit?.price ?? (isPeak(start) ? pitch.peakPrice : pitch.basePrice), taken: slotTaken(s, id),
    cutoffHours: edit?.cutoffHours,
  };
}

export function slotsOn(s: State, pitchId: Id, day: number, now: number): Slot[] {
  const midnight = startOfDay(day);
  const pitch = s.pitches[pitchId];
  const starts = new Set(kickOffs(pitch, weekday(midnight)).map((h) => midnight + h * HOUR).filter((t) => !overlapsHeld(s, pitchId, t)));
  // A booking stays on the calendar after the turf stops offering its time.
  for (let t = midnight; t < midnight + DAY; t += 30 * MINUTE) if (isHeld(s, slotId(pitchId, t))) starts.add(t);
  return [...starts].sort((a, b) => a - b).filter((t) => t > now).map((t) => makeSlot(s, pitch, t));
}

export function getSlot(s: State, id: Id): Slot | undefined {
  const { pitchId, start: at } = parseSlotId(id);
  const pitch = s.pitches[pitchId];
  if (!pitch || !Number.isFinite(at)) return undefined;
  if (!kickOffs(pitch, weekday(at)).includes(hourOf(at)) && !isHeld(s, id)) return undefined;
  return makeSlot(s, pitch, at);
}

// ---------------------------------------------------------------- reading state

export const playersOf = (s: State, gameId: Id) => s.participations.filter((p) => p.gameId === gameId);
export const participation = (s: State, gameId: Id, userId: Id) =>
  s.participations.find((p) => p.gameId === gameId && p.userId === userId);
export const paidPlayers = (s: State, gameId: Id) => playersOf(s, gameId).filter((p) => p.status === 'confirmed');
export const collected = (s: State, gameId: Id) => playersOf(s, gameId).reduce((n, p) => n + p.paid, 0);
export const placesLeft = (s: State, g: Game) => Math.max(0, g.max - heldPlaces(s, g));

/** The host always keeps a place, even before their share is fully paid. */
function heldPlaces(s: State, g: Game) {
  return playersOf(s, g.id).filter((p) => p.status === 'confirmed' || (p.userId === g.hostId && p.status === 'accepted')).length;
}

export const gap = (s: State, g: Game) => Math.max(0, s.bookings[g.bookingId].price - collected(s, g.id));
export const shareFor = (price: number, min: number) => Math.ceil(price / min);

export function dueFrom(s: State, g: Game, userId: Id) {
  const p = participation(s, g.id, userId);
  return Math.max(0, g.share - (p?.paid ?? 0));
}

/** What each paid player adds if they all split the gap. */
export const coverShare = (s: State, g: Game) => Math.ceil(gap(s, g) / Math.max(1, paidPlayers(s, g.id).length));

export const averageRating = (ratings: number[]) =>
  ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;

export function creditOf(s: State, userId: Id) {
  return s.payments.reduce((n, p) => {
    if (p.userId !== userId || p.method !== 'Credit') return n;
    return n + (p.type === 'refund' ? p.amount : -p.amount);
  }, 0);
}

export interface Quote {
  mode: 'deposit' | 'full';
  price: number;
  cutoffAt: number;
  deposit: number;
  depositCut: number;
  dueNow: number;
}

export function quote(slot: Slot, venue: Venue, now: number): Quote {
  const cutoffAt = slot.start - (slot.cutoffHours ?? venue.cutoffHours) * HOUR;
  const mode = now >= cutoffAt ? 'full' : 'deposit';
  const deposit = Math.min(venue.deposit, slot.price);
  return {
    mode, price: slot.price, cutoffAt, deposit,
    depositCut: Math.round((deposit * venue.depositCutPct) / 100),
    dueNow: mode === 'full' ? slot.price : deposit,
  };
}

// ---------------------------------------------------------------- small writers

export const takeId = (s: State, prefix: string): [State, Id] => [{ ...s, nextId: s.nextId + 1 }, `${prefix}${s.nextId}`];
const putGame = (s: State, g: Game): State => ({ ...s, games: { ...s.games, [g.id]: g } });
const putBooking = (s: State, b: Booking): State => ({ ...s, bookings: { ...s.bookings, [b.id]: b } });

function putPlayer(s: State, p: Participation): State {
  const i = s.participations.findIndex((x) => x.gameId === p.gameId && x.userId === p.userId);
  if (i < 0) return { ...s, participations: [...s.participations, p] };
  const participations = s.participations.slice();
  participations[i] = p;
  return { ...s, participations };
}

export function notify(s: State, userId: Id, n: Omit<Notice, 'id' | 'userId' | 'read'>): State {
  // Only the signed-in player reads notices on this phone.
  if (userId !== s.me) return s;
  const [next, id] = takeId(s, 'n');
  return { ...next, notices: [{ ...n, id, userId, read: false }, ...next.notices] };
}

export function record(s: State, p: Omit<Payment, 'id'>): State {
  if (p.amount <= 0) return s;
  if (p.method === 'Credit' && p.type !== 'refund' && creditOf(s, p.userId) < p.amount) {
    refuse('You don’t have enough credit for this. Choose another way to pay.');
  }
  const [next, id] = takeId(s, 'p');
  return { ...next, payments: [{ ...p, id }, ...next.payments] };
}

function gameLabel(s: State, b: Booking) {
  return `${s.venues[b.venueId].name}, ${dateLabel(b.start)}`;
}

/** Give held money back as app credit. */
function refund(s: State, g: Game, userId: Id, amount: number, now: number, title: string): State {
  const p = participation(s, g.id, userId);
  if (!p || amount <= 0) return s;
  const b = s.bookings[g.bookingId];
  let next = putPlayer(s, { ...p, paid: p.paid - amount });
  next = record(next, { userId, type: 'refund', amount, method: 'Credit', at: now, bookingId: b.id, label: gameLabel(s, b) });
  return notify(next, userId, {
    kind: 'money', title, body: `${taka(amount)} was added to your credit.`, at: now, href: `/game/${g.id}`,
  });
}

// ---------------------------------------------------------------- booking and hosting

export interface HostGame {
  min: number;
  max: number;
  visibility: 'public' | 'invite';
  note: string;
}

export function bookSlot(
  s: State,
  a: HostGame & { slotId: Id; hostId: Id; method: PayMethod; weeklyId?: Id; inviteIds?: Id[] },
  now: number,
): { state: State; gameId: Id } {
  const slot = getSlot(s, a.slotId) ?? refuse('That slot doesn’t exist any more.');
  if (slot.start <= now) refuse('That slot has already started.');
  if (slot.taken) refuse('Someone just booked this slot. Pick another time.');
  if (a.min < 2 || a.max < a.min) refuse('The maximum must be at least the minimum number of players.');
  const venue = s.venues[slot.venueId];
  const q = quote(slot, venue, now);

  let next = s;
  let bookingId: Id;
  let gameId: Id;
  [next, bookingId] = takeId(next, 'b');
  [next, gameId] = takeId(next, 'g');
  const booking: Booking = {
    id: bookingId, slotId: slot.id, pitchId: slot.pitchId, venueId: slot.venueId, start: slot.start, end: slot.end,
    hostId: a.hostId, price: q.price, cutoffAt: q.cutoffAt, deposit: q.deposit, depositCut: q.depositCut,
    mode: q.mode, status: q.mode === 'full' ? 'confirmed' : 'held', weeklyId: a.weeklyId,
  };
  const share = shareFor(q.price, a.min);
  next = putBooking(next, booking);
  next = putGame(next, {
    id: gameId, bookingId, hostId: a.hostId, min: a.min, max: a.max, share, visibility: a.visibility,
    note: a.note.trim(), status: q.mode === 'full' ? 'confirmed' : 'open',
  });
  next = putPlayer(next, {
    gameId, userId: a.hostId, status: q.dueNow >= share ? 'confirmed' : 'accepted', paid: q.dueNow, at: now,
  });
  next = record(next, {
    userId: a.hostId, type: q.mode === 'full' ? 'full' : 'deposit', amount: q.dueNow, method: a.method, at: now,
    bookingId, label: gameLabel(next, booking),
  });
  if (a.inviteIds?.length) next = invite(next, gameId, a.hostId, a.inviteIds, now);
  return { state: next, gameId };
}

/** The same slot in each of the next `weeks` weeks, starting with `slotId`. */
export function weeklySlots(s: State, id: Id, weeks: number): Slot[] {
  const first = getSlot(s, id);
  if (!first) return [];
  return Array.from({ length: weeks }, (_, i) => getSlot(s, slotId(first.pitchId, first.start + i * 7 * DAY)))
    .filter((x) => x !== undefined);
}

export function bookWeekly(
  s: State,
  a: HostGame & { slotId: Id; hostId: Id; method: PayMethod; weeks: number; breaks: number[]; inviteIds?: Id[] },
  now: number,
): { state: State; gameId: Id; weeklyId: Id } {
  const wanted = weeklySlots(s, a.slotId, a.weeks).filter((x) => !x.taken && !a.breaks.includes(x.start));
  if (wanted.length < 2) refuse('A weekly booking needs at least two free weeks.');
  let [next, weeklyId] = takeId(s, 'w');
  const bookingIds: Id[] = [];
  let firstGame = '';
  for (const slot of wanted) {
    const r = bookSlot(next, { ...a, slotId: slot.id, weeklyId }, now);
    next = r.state;
    firstGame ||= r.gameId;
    bookingIds.push(next.games[r.gameId].bookingId);
  }
  const start = wanted[0].start;
  next = {
    ...next,
    weeklies: [...next.weeklies, {
      id: weeklyId, pitchId: wanted[0].pitchId, hostId: a.hostId, weekday: weekday(start), start, bookingIds, breaks: a.breaks,
    }],
  };
  return { state: next, gameId: firstGame, weeklyId };
}

export function invite(s: State, gameId: Id, byId: Id, userIds: Id[], now: number): State {
  const g = s.games[gameId];
  if (g.hostId !== byId) refuse('Only the host can invite players.');
  if (g.status === 'cancelled' || g.status === 'played') refuse('This game is over.');
  return userIds.reduce((next, userId) => {
    const p = participation(next, gameId, userId);
    if (p && ['invited', 'accepted', 'confirmed'].includes(p.status)) return next;
    // Inviting someone who already asked to join is the same as accepting them.
    const status = p?.status === 'requested' ? 'accepted' : 'invited';
    return putPlayer(next, { gameId, userId, status, paid: p?.paid ?? 0, awaitingReplacement: p?.awaitingReplacement, at: now });
  }, s);
}

const acceptsPlayers = (g: Game) => g.status === 'open' || g.status === 'covering' || g.status === 'confirmed';

export function askToJoin(s: State, gameId: Id, userId: Id, now: number): State {
  const g = s.games[gameId];
  const b = s.bookings[g.bookingId];
  if (!acceptsPlayers(g) || b.start <= now) refuse('This game is no longer taking players.');
  if (g.visibility === 'invite') refuse('This game is invite-only.');
  if (placesLeft(s, g) === 0) refuse('This game is full.');
  const p = participation(s, gameId, userId);
  if (p && ['requested', 'accepted', 'confirmed', 'invited'].includes(p.status)) refuse('You’re already on this game’s list.');
  if (p?.status === 'refused') refuse('The host has already answered your request.');
  const next = putPlayer(s, {
    gameId, userId, status: 'requested', paid: p?.paid ?? 0, awaitingReplacement: p?.awaitingReplacement, at: now,
  });
  return notify(next, g.hostId, {
    kind: 'request', title: `${s.users[userId].name} wants to join`, body: `${gameLabel(s, b)} at ${clock(b.start)}`, at: now,
    href: `/players/${g.id}`,
  });
}

export function answerRequest(s: State, gameId: Id, byId: Id, userId: Id, accept: boolean, now: number): State {
  const g = s.games[gameId];
  if (g.hostId !== byId) refuse('Only the host can answer requests.');
  const p = participation(s, gameId, userId);
  if (p?.status !== 'requested') return refuse('This request has already been answered.');
  const next = putPlayer(s, { ...p, status: accept ? 'accepted' : 'refused', at: now });
  const b = s.bookings[g.bookingId];
  return notify(next, userId, {
    kind: 'request',
    title: accept ? 'You’re in. Pay your share to keep your place' : 'The host refused your request',
    body: `${gameLabel(s, b)} at ${clock(b.start)}`, at: now, href: `/game/${g.id}`,
  });
}

/** Pay a share, or the rest of the host's share. Paying is what takes a place. */
export function payShare(s: State, gameId: Id, userId: Id, method: PayMethod, now: number): State {
  const g = s.games[gameId];
  const b = s.bookings[g.bookingId];
  const p = participation(s, gameId, userId);
  if (!acceptsPlayers(g) || b.start <= now) refuse('This game is no longer taking players.');
  if (!p || (p.status !== 'accepted' && p.status !== 'invited')) return refuse('The host needs to accept you first.');
  if (userId !== g.hostId && placesLeft(s, g) === 0) refuse('The last place has just gone.');
  const due = dueFrom(s, g, userId);
  let next = record(s, { userId, type: 'share', amount: due, method, at: now, bookingId: b.id, label: gameLabel(s, b) });
  next = putPlayer(next, { ...p, status: 'confirmed', paid: p.paid + due, awaitingReplacement: false, at: now });

  // A new player frees the money of whoever has waited longest for a replacement.
  if (userId !== g.hostId) {
    const waiting = playersOf(next, gameId)
      .filter((x) => x.awaitingReplacement && x.userId !== userId)
      .sort((x, y) => x.at - y.at)[0];
    if (waiting) {
      next = refund(next, g, waiting.userId, waiting.paid, now, 'Someone took your place');
      next = putPlayer(next, { ...participation(next, gameId, waiting.userId)!, awaitingReplacement: false });
    }
    next = notify(next, g.hostId, {
      kind: 'game', title: `${s.users[userId].name} paid their share`,
      body: `${paidPlayers(next, gameId).length} of ${g.max} places filled`, at: now, href: `/players/${g.id}`,
    });
  }
  return confirmIfFunded(next, gameId, now);
}

export function coverGap(s: State, gameId: Id, userId: Id, all: boolean, method: PayMethod, now: number): State {
  const g = s.games[gameId];
  const b = s.bookings[g.bookingId];
  const p = participation(s, gameId, userId);
  if (g.status !== 'covering' || now >= (g.coverUntil ?? 0)) refuse('The time to cover this game has passed.');
  if (p?.status !== 'confirmed') return refuse('Only players who have paid can cover the gap.');
  const amount = all ? gap(s, g) : Math.min(gap(s, g), coverShare(s, g));
  let next = record(s, { userId, type: 'cover', amount, method, at: now, bookingId: b.id, label: gameLabel(s, b) });
  next = putPlayer(next, { ...p, paid: p.paid + amount });
  return confirmIfFunded(next, gameId, now);
}

function confirmIfFunded(s: State, gameId: Id, now: number): State {
  const g = s.games[gameId];
  if (g.status !== 'covering' || gap(s, g) > 0) return s;
  return confirm(s, g, now);
}

function confirm(s: State, g: Game, now: number): State {
  const b = s.bookings[g.bookingId];
  let next = putBooking(s, { ...b, status: 'confirmed' });
  next = putGame(next, { ...g, status: 'confirmed', coverUntil: undefined });
  return tellPlayers(next, g, {
    kind: 'cutoff', title: 'Game on', body: `${gameLabel(s, b)} at ${clock(b.start)} is confirmed.`, at: now, href: `/game/${g.id}`,
  });
}

function tellPlayers(s: State, g: Game, n: Omit<Notice, 'id' | 'userId' | 'read'>): State {
  return playersOf(s, g.id)
    .filter((p) => p.status === 'confirmed' || p.status === 'accepted' || p.status === 'invited')
    .reduce((next, p) => notify(next, p.userId, n), s);
}

// ---------------------------------------------------------------- leaving and cancelling

export function leaveGame(s: State, gameId: Id, userId: Id, now: number): State {
  const g = s.games[gameId];
  const b = s.bookings[g.bookingId];
  const p = participation(s, gameId, userId);
  if (!p || !acceptsPlayers(g) || b.start <= now) return refuse('You can’t leave this game now.');
  if (g.hostId === userId) refuse('Hosts can’t leave their own game. Cancel it instead.');
  if (p.status !== 'confirmed') return putPlayer(s, { ...p, status: 'withdrawn', at: now });
  if (now < b.cutoffAt) {
    const next = refund(s, g, userId, p.paid, now, 'Your share is refunded');
    return putPlayer(next, { ...participation(next, gameId, userId)!, status: 'withdrawn', at: now });
  }
  // After the cutoff the money stays until someone takes the place.
  return putPlayer(s, { ...p, status: 'withdrawn', awaitingReplacement: true, at: now });
}

export function hostCancel(s: State, gameId: Id, byId: Id, now: number): State {
  const g = s.games[gameId];
  const b = s.bookings[g.bookingId];
  if (g.hostId !== byId) refuse('Only the host can cancel this game.');
  if (g.status !== 'open' || now >= b.cutoffAt) refuse('The cancellation deadline has passed.');
  return cancel(s, g, 'host', now);
}

export function venueCancel(s: State, gameId: Id, now: number, reason = ''): State {
  const g = s.games[gameId];
  if (!acceptsPlayers(g)) refuse('This game is already over.');
  return cancel(s, g, 'venue', now, reason);
}

function cancel(s: State, g: Game, by: CancelledBy, now: number, reason = ''): State {
  const b = s.bookings[g.bookingId];
  const why = { host: 'The host cancelled', venue: 'The venue cancelled', system: 'Too few players paid in time' }[by];
  let next = tellPlayers(s, g, {
    kind: 'cutoff', title: 'Game cancelled', body: `${why}: ${gameLabel(s, b)} at ${clock(b.start)}.${reason && ` ${reason}`}`, at: now, href: `/game/${g.id}`,
  });
  next = putBooking(next, { ...b, status: 'cancelled', cancelledBy: by });
  next = putGame(next, { ...g, status: 'cancelled', coverUntil: undefined });
  for (const p of playersOf(next, g.id)) {
    const kept = by !== 'venue' && p.userId === g.hostId ? Math.min(b.depositCut, p.paid) : 0;
    next = refund(next, g, p.userId, p.paid - kept, now, 'Refund for a cancelled game');
    const after = participation(next, g.id, p.userId)!;
    const status = after.status === 'refused' || after.status === 'withdrawn' ? after.status : 'cancelled';
    next = putPlayer(next, { ...after, paid: 0, status, awaitingReplacement: false });
  }
  return by === 'venue' ? next : announceOpenSlot(next, b, now);
}

function matches(a: PitchAlert, b: Booking) {
  const h = hourOf(b.start);
  return (!a.venueId || a.venueId === b.venueId) && a.weekday === weekday(b.start) && h >= a.fromHour && h < a.toHour;
}

function announceOpenSlot(s: State, b: Booking, now: number): State {
  // The turf may have closed the day or dropped the time since it was booked.
  const slot = getSlot(s, b.slotId);
  if (b.start <= now || !slot || slot.taken) return s;
  return s.alerts.filter((a) => matches(a, b)).reduce(
    (next, a) => notify(next, a.userId, {
      kind: 'pitch', title: 'A pitch you wanted is free', body: `${gameLabel(s, b)} at ${clock(b.start)}`, at: now,
      href: `/venue/${b.venueId}?day=${startOfDay(b.start)}`,
    }), s);
}

// ---------------------------------------------------------------- the clock

/**
 * At kick-off, hand back everything above the price so paid players end up as
 * close to equal as possible. The people who paid most get money back first,
 * which also repays a host who booked late and paid for the whole pitch.
 */
export function settlement(price: number, players: { userId: Id; paid: number }[], forfeited = 0): Record<Id, number> {
  const target = Math.max(0, price - forfeited);
  const total = players.reduce((n, p) => n + p.paid, 0);
  if (total <= target) return {};
  let low = 0;
  let high = Math.max(...players.map((p) => p.paid));
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (players.reduce((n, p) => n + Math.min(p.paid, mid), 0) >= target) high = mid;
    else low = mid + 1;
  }
  return Object.fromEntries(players.filter((p) => p.paid > low).map((p) => [p.userId, p.paid - low]));
}

function kickOff(s: State, g: Game, at: number): State {
  const b = s.bookings[g.bookingId];
  const forfeited = playersOf(s, g.id).filter((p) => p.awaitingReplacement).reduce((n, p) => n + p.paid, 0);
  const back = settlement(b.price, paidPlayers(s, g.id), forfeited);
  let next = putGame(s, { ...g, settled: true });
  for (const [userId, amount] of Object.entries(back)) {
    next = refund(next, g, userId, amount, at, 'More players joined, so your share went down');
  }
  return next;
}

/** Apply everything that should have happened by `now`, in the order it falls due. */
export function tick(state: State, now: number): State {
  let s = state;
  for (const { id } of Object.values(state.games)) {
    const get = () => s.games[id];
    const b = s.bookings[get().bookingId];
    if (get().status === 'cancelled' || get().status === 'played') continue;

    if (get().status === 'open' && now >= b.cutoffAt) {
      const g = get();
      if (paidPlayers(s, id).length >= g.min || gap(s, g) === 0) s = confirm(s, g, b.cutoffAt);
      else {
        s = putGame(s, { ...g, status: 'covering', coverUntil: b.cutoffAt + COVER_WINDOW });
        s = tellPlayers(s, g, {
          kind: 'cutoff', title: `${taka(gap(s, g))} short. Cover it to keep the game`,
          body: `${gameLabel(s, b)}. Decide by ${deadline(b.cutoffAt + COVER_WINDOW)}.`, at: b.cutoffAt, href: `/game/${id}`,
        });
      }
    }
    if (get().status === 'covering' && now >= get().coverUntil!) s = cancel(s, get(), 'system', get().coverUntil!);
    if (get().status !== 'confirmed') continue;

    if (!get().reminded && now >= b.start - DAY && now < b.start) {
      s = putGame(s, { ...get(), reminded: true });
      s = tellPlayers(s, get(), {
        kind: 'reminder', title: `Kick-off ${clock(b.start)}`, body: `${gameLabel(s, b)}. Bring boots and water.`,
        at: Math.max(b.start - DAY, 0), href: `/game/${id}`,
      });
    }
    if (!get().settled && now >= b.start) s = kickOff(s, get(), b.start);
    if (now >= b.end) {
      s = putBooking(s, { ...s.bookings[b.id], status: 'played' });
      s = putGame(s, { ...get(), status: 'played' });
      s = paidPlayers(s, id).reduce((next, p) => notify(next, p.userId, {
        kind: 'game', title: 'How was the game?', body: `Rate who you played with at ${s.venues[b.venueId].name}.`, at: b.end, href: `/rate/${id}`,
      }), s);
    }
  }
  return s;
}

// ---------------------------------------------------------------- after the game, teammates, alerts, tournaments

/** The host rates everyone who joined, and everyone who joined rates the host. */
export function rateable(s: State, gameId: Id, userId: Id): Id[] {
  const g = s.games[gameId];
  if (g.status !== 'played') return [];
  const played = paidPlayers(s, gameId).map((p) => p.userId);
  if (!played.includes(userId)) return [];
  const others = userId === g.hostId ? played.filter((id) => id !== userId) : [g.hostId];
  return others.filter((to) => !s.ratings.some((r) => r.gameId === gameId && r.from === userId && r.to === to));
}

export function rate(s: State, gameId: Id, from: Id, to: Id, score: number): State {
  if (!rateable(s, gameId, from).includes(to)) refuse('You can’t rate this player for this game.');
  if (!Number.isInteger(score) || score < 1 || score > 5) refuse('Choose between one and five stars.');
  const u = s.users[to];
  return {
    ...s, ratings: [...s.ratings, { gameId, from, to, score }],
    users: { ...s.users, [to]: { ...u, ratings: [...u.ratings, score] } },
  };
}

export const toggleTeammate = (s: State, userId: Id): State => ({
  ...s,
  teammates: s.teammates.includes(userId) ? s.teammates.filter((x) => x !== userId) : [...s.teammates, userId],
  groups: s.teammates.includes(userId)
    ? s.groups.map((g) => ({ ...g, memberIds: g.memberIds.filter((x) => x !== userId) })) : s.groups,
});

export function saveGroup(s: State, name: string, memberIds: Id[]): State {
  if (!name.trim()) refuse('Give the group a name.');
  if (!memberIds.length) refuse('Pick at least one teammate.');
  const [next, id] = takeId(s, 'gr');
  const group: Group = { id, name: name.trim(), memberIds };
  return { ...next, groups: [...next.groups, group] };
}

export function addAlert(s: State, a: Omit<PitchAlert, 'id'>): State {
  if (a.toHour <= a.fromHour) refuse('The end time must be after the start time.');
  const [next, id] = takeId(s, 'a');
  return { ...next, alerts: [...next.alerts, { ...a, id }] };
}

export const entriesFor = (s: State, tournamentId: Id) => s.entries.filter((e) => e.tournamentId === tournamentId);

export function enterTournament(
  s: State, a: { tournamentId: Id; captainId: Id; teamName: string; memberIds: Id[]; method: PayMethod }, now: number,
): State {
  const t = s.tournaments[a.tournamentId];
  if (now >= t.deadline) refuse('Entries have closed.');
  if (entriesFor(s, t.id).length >= t.maxTeams) refuse('All the team places have gone.');
  if (!a.teamName.trim()) refuse('Give your team a name.');
  if (entriesFor(s, t.id).some((e) => e.captainId === a.captainId)) refuse('You’ve already entered a team.');
  if (new Set([a.captainId, ...a.memberIds]).size < t.side) refuse(`You need at least ${t.side} players, including you.`);
  let [next, id] = takeId(s, 'e');
  next = record(next, { userId: a.captainId, type: 'entry', amount: t.fee, method: a.method, at: now, entryId: id, label: t.name });
  return {
    ...next, entries: [...next.entries, {
      id, tournamentId: t.id, teamName: a.teamName.trim(), captainId: a.captainId, memberIds: a.memberIds, at: now,
    }],
  };
}

export const paymentSign = (t: PaymentType) => (t === 'refund' ? 1 : -1);
