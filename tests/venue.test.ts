import { beforeEach, describe, expect, it } from 'vitest';
import { bookSlot, collected, creditOf, entriesFor, getSlot, hostCancel, quote, slotId, slotsOn, tick, venueCancel, weeklySlots } from '@/domain/engine';
import { welcomeInvite } from '@/data/demo';
import { seed } from '@/data/seed';
import { DAY, HOUR, hourOf, startOfDay, weekday } from '@/domain/time';
import type { Slot, State } from '@/domain/types';
import {
  addPitch, addStaff, addTournament, bookedBetween, cancelTournament, closeDays, closeSlot, endRegular, freeSlot, gameOf, markBooked, monthMoney, postNotice,
  regularSlots, removeClosure, removeStaff, roomFor, savePitch, setKickOffs, setPaid, setRules, setSlotTerms, slotUse, staffOf,
} from '@/domain/venue';
import { addTurfSample } from '@/turf/sample';

const NOW = Date.UTC(2026, 11, 24, 6); // noon in Dhaka
const V = 'jaff';
const P = 'jaff-1';
let s: State;

const free = (st: State, days: number): Slot => {
  for (let d = days; d < days + 20; d++) {
    const x = slotsOn(st, P, NOW + d * DAY, NOW).find((y) => !y.taken && hourOf(y.start) >= 17);
    if (x) return x;
  }
  throw new Error('no slot');
};
const host = (st: State, slot: Slot) =>
  bookSlot(st, { slotId: slot.id, hostId: 'me', method: 'bKash', min: 8, max: 10, visibility: 'public', note: '' }, NOW);
const caller = { name: 'Selim', phone: '', paid: false, weeks: 1 };
const again = (st: State, slot: Slot) => getSlot(st, slot.id)!;

beforeEach(() => {
  s = { ...seed(NOW), bookings: {}, games: {}, participations: [], me: 'me' };
  s = { ...s, users: { ...s.users, me: { id: 'me', name: 'Me', phone: '', area: '', position: 'Anywhere', ratings: [] } } };
});

describe('slots the turf controls', () => {
  it('a phone booking blocks players until it is freed', () => {
    const slot = free(s, 5);
    const booked = markBooked(s, slot.id, caller, NOW).state;
    expect(() => host(booked, slot)).toThrow('Someone just booked');
    expect(slotUse(booked, again(booked, slot)).kind).toBe('phone');
    expect(again(freeSlot(booked, slot.id, NOW), slot).taken).toBe(false);
  });

  it('a phone booking keeps its price when the pitch price changes', () => {
    const slot = free(s, 5);
    const next = savePitch(markBooked(s, slot.id, caller, NOW).state, P, { peakPrice: 9000, basePrice: 9000 });
    expect(again(next, slot).price).toBe(5000);
    expect(again(freeSlot(next, slot.id, NOW), slot).price).toBe(9000);
  });

  it('a repeating phone booking skips taken weeks and can be ended', () => {
    const slot = free(s, 5);
    const r = markBooked(s, slot.id, { ...caller, weeks: 8 }, NOW);
    const id = r.state.slotEdits![slot.id].regularId!;
    expect(regularSlots(r.state, id)).toHaveLength(r.booked);
    expect(r.booked).toBe(weeklySlots(s, slot.id, 8).filter((x) => !x.taken).length);
    expect(regularSlots(endRegular(r.state, id, NOW), id)).toHaveLength(0);
  });

  it('can’t touch a slot a host has booked', () => {
    const slot = free(s, 5);
    const { state } = host(s, slot);
    expect(() => markBooked(state, slot.id, caller, NOW)).toThrow('A host has booked');
    expect(() => closeSlot(state, slot.id, NOW)).toThrow('A host has booked');
    expect(() => setPaid(state, slot.id, true)).toThrow();
  });

  it('a slot’s own price and cutoff reach the player’s quote, and booked games keep theirs', () => {
    const slot = free(s, 5);
    const next = setSlotTerms(s, slot.id, { price: 3500, cutoffHours: 72 }, NOW);
    const q = quote(again(next, slot), next.venues[V], NOW);
    expect(q.price).toBe(3500);
    expect(q.cutoffAt).toBe(slot.start - 72 * HOUR);
    const booked = host(next, again(next, slot));
    const later = setRules(booked.state, V, { deposit: 2000, depositCutPct: 50, cutoffHours: 48 });
    expect(later.bookings[later.games[booked.gameId].bookingId]).toMatchObject({ price: 3500, deposit: 500, depositCut: 125, cutoffAt: slot.start - 72 * HOUR });
  });
});

describe('kick-off times', () => {
  it('keeps booked games on the calendar and never offers a slot that overlaps one', () => {
    const slot = free(s, 5);
    const { state } = host(s, slot);
    const h = hourOf(slot.start);
    const next = setKickOffs(state, P, [weekday(slot.start)], [h + 0.5]);
    expect(slotsOn(next, P, slot.start, 0).map((x) => x.start)).toEqual([slot.start]);
    expect(getSlot(next, slotId(P, slot.start + HOUR / 2))!.taken).toBe(true);
    expect(slotsOn(next, P, slot.start + 7 * DAY, 0).map((x) => hourOf(x.start))).toContain(h + 0.5);
  });

  it('a phone booking blocks overlapping times too', () => {
    const slot = free(s, 5);
    const next = setKickOffs(markBooked(s, slot.id, caller, NOW).state, P, [weekday(slot.start)], [hourOf(slot.start) - 1]);
    expect(getSlot(next, slotId(P, slot.start - HOUR))!.taken).toBe(true);
  });

  it('refuses times closer than a slot, and only suggests times that fit', () => {
    expect(() => setKickOffs(s, P, [1], [17, 18])).toThrow('90 minutes');
    expect(roomFor([17])).not.toContain(18);
    expect(roomFor([17])).toContain(18.5);
  });

  it('weekly slots leave out weeks the turf no longer offers', () => {
    const slot = free(s, 5);
    const { state } = host(s, slot);
    const next = setKickOffs(state, P, [weekday(slot.start)], []);
    expect(weeklySlots(next, slot.id, 4).map((x) => x.start)).toEqual([slot.start]);
  });
});

describe('closing days', () => {
  it('cancels app games with a full refund, leaves phone bookings to call, and reopens', () => {
    const slot = free(s, 5);
    const booked = host(s, slot);
    const other = slotsOn(booked.state, P, slot.start, NOW).find((x) => !x.taken);
    const both = other ? markBooked(booked.state, other.id, caller, NOW).state : booked.state;
    const day = startOfDay(slot.start);
    expect(bookedBetween(both, V, day, day, NOW).app).toHaveLength(1);
    const shut = closeDays(both, { venueId: V, from: day, to: day, reason: 'Closed for Eid' }, NOW);
    expect(shut.games[booked.gameId].status).toBe('cancelled');
    expect(creditOf(shut, 'me')).toBe(500);
    expect(shut.notices.some((n) => n.body.includes('Closed for Eid'))).toBe(true);
    if (other) expect(slotUse(shut, again(shut, other)).kind).toBe('phone');
    // The cancelled slot must not look free while the day is closed.
    expect(slotsOn(shut, P, day, NOW).every((x) => x.taken)).toBe(true);
    expect(again(removeClosure(shut, shut.closures![0].id), slot).taken).toBe(false);
  });

  it('a cancellation on a closed day or a dropped time doesn’t alert players', () => {
    const slot = free(s, 5);
    const booked = host(s, slot);
    const alert = { id: 'a', userId: 'me', venueId: V, weekday: weekday(slot.start), fromHour: 0, toHour: 24 };
    const told = (st: State) => hostCancel({ ...st, alerts: [alert] }, booked.gameId, 'me', NOW).notices.filter((n) => n.kind === 'pitch').length;
    const day = startOfDay(slot.start);
    expect(told(booked.state)).toBe(1);
    expect(told({ ...booked.state, closures: [{ id: 'c', venueId: V, from: day, to: day, reason: '' }] })).toBe(0);
    expect(told(setKickOffs(booked.state, P, [weekday(slot.start)], []))).toBe(0);
  });
});

describe('money', () => {
  it('counts coming, played, kept, desk and owed money apart', () => {
    const slot = free(s, 5);
    const booked = host(s, slot);
    expect(monthMoney(booked.state, V, slot.start, NOW).sum('held')).toBe(500);
    const dropped = hostCancel(booked.state, booked.gameId, 'me', NOW);
    expect(monthMoney(dropped, V, slot.start, NOW).sum('kept')).toBe(125);
    expect(monthMoney(dropped, V, slot.start, NOW).sum('refunded')).toBe(375);
    const phone = markBooked(s, slot.id, caller, NOW).state;
    const after = slot.end + HOUR;
    expect(monthMoney(phone, V, slot.start, after).sum('owed')).toBe(5000);
    expect(monthMoney(setPaid(phone, slot.id, true), V, slot.start, after).sum('desk')).toBe(5000);
  });

  it('refunds every team when a tournament is cancelled', () => {
    const before = entriesFor(s, 't2');
    const next = cancelTournament(s, 't2', NOW);
    expect(next.tournaments.t2).toBeUndefined();
    before.forEach((e) => expect(creditOf(next, e.captainId)).toBe(4000));
  });

  it('checks a new tournament’s dates', () => {
    const t = { venueId: V, name: 'Cup', about: '', fee: 100, side: 5 as const, maxTeams: 8, startsAt: NOW + 5 * DAY, deadline: NOW + 6 * DAY };
    expect(() => addTournament(s, t, NOW)).toThrow('before the tournament');
    expect(addTournament(s, { ...t, deadline: NOW + DAY }, NOW).state.tournaments).toHaveProperty('t1000');
  });
});

describe('the welcome invitation', () => {
  const fresh = (): State => ({ ...seed(NOW), me: 'me', users: s.users });
  const invited = (st: State, now: number) => welcomeInvite(st, now).participations.some((p) => p.userId === 'me');

  it('is sent with a notice while the game is ahead', () => {
    expect(invited(fresh(), NOW)).toBe(true);
    expect(welcomeInvite(fresh(), NOW).notices).toHaveLength(1);
  });

  it('is skipped quietly once the game is played, cancelled or under way', () => {
    const start = fresh().bookings[fresh().games.sg4.bookingId].start;
    const played = tick(fresh(), NOW + 9 * DAY);
    const cancelled = venueCancel(fresh(), 'sg4', NOW);
    expect(welcomeInvite(played, NOW + 9 * DAY)).toBe(played);
    expect(welcomeInvite(cancelled, NOW)).toBe(cancelled);
    expect(invited(fresh(), start)).toBe(false);
  });
});

describe('pitches, staff and the sample turf', () => {
  it('fills a turf around what a player already booked, and only once', () => {
    const slot = free(s, 5);
    const booked = host(s, slot);
    const next = addTurfSample(booked.state, V, NOW);
    expect(slotUse(next, again(next, slot))).toMatchObject({ kind: 'app', booking: { hostId: 'me' } });
    expect(next.me).toBe('me');
    expect(next.notices).toEqual(booked.state.notices);
    expect(addTurfSample(next, V, NOW)).toBe(next);
  });

  it('a pitch added by a turf starts empty', () => {
    const next = addPitch(addTurfSample(s, V, NOW), V, { name: 'Second', side: 5, basePrice: 100, peakPrice: 200 });
    const added = Object.values(next.pitches).find((p) => p.name === 'Second')!;
    for (let d = 0; d < 14; d++) expect(slotsOn(next, added.id, NOW + d * DAY, NOW).every((x) => !x.taken)).toBe(true);
  });

  it('tells players here about a notice, and nobody else', () => {
    const told = (st: State) => postNotice(st, V, 'New lights', '', NOW).notices.filter((n) => n.kind === 'venue').length;
    expect(told(s)).toBe(0);
    expect(told(host(s, free(s, 5)).state)).toBe(1);
  });

  it('adds a pitch with its own slots', () => {
    const next = addPitch(s, V, { name: 'Second', side: 5, basePrice: 100, peakPrice: 200 });
    expect(slotsOn(next, 'jaff-1000', NOW + DAY, NOW)[0].venueId).toBe(V);
  });

  it('always keeps an owner', () => {
    const next = addStaff(s, { venueId: V, name: 'A', phone: '01712345678', role: 'owner' });
    expect(() => removeStaff(next, staffOf(next, V)[0].id)).toThrow('at least one owner');
    expect(() => addStaff(s, { venueId: V, name: 'A', phone: '123', role: 'desk' })).toThrow('mobile number');
  });

  it.each(['stadium', 'jaff', 'basundhara', 'grill', 'volta'])('%s opens with a sound calendar at any hour', (venueId) => {
    for (const hour of [0, 6, 13, 19, 23]) {
      const now = startOfDay(NOW) + hour * HOUR + 60_000;
      const st = tick(addTurfSample(seed(now), venueId, now), now);
      const active = Object.values(st.bookings).filter((b) => b.venueId === venueId && b.status !== 'cancelled');
      expect(active.length).toBeGreaterThan(10);
      expect(new Set(active.map((b) => b.slotId)).size).toBe(active.length);
      active.forEach((b) => {
        expect(st.slotEdits![b.slotId]?.status).not.toBe('booked');
        expect(st.payments.filter((p) => p.bookingId === b.id).every((p) => p.at <= now)).toBe(true);
        if (b.status === 'played') expect(collected(st, gameOf(st, b.id).id)).toBeGreaterThanOrEqual(b.price - b.deposit);
      });
      const { sum } = monthMoney(st, venueId, now, now);
      expect(sum('played', 'desk', 'kept', 'entries')).toBeGreaterThan(0);
    }
  });
});
