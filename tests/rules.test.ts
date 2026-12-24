import { beforeEach, describe, expect, it } from 'vitest';
import {
  addAlert, answerRequest, askToJoin, bookSlot, bookWeekly, collected, coverGap, creditOf, enterTournament, gap, getSlot,
  hostCancel, invite, leaveGame, paidPlayers, participation, payShare, placesLeft, quote, rate, rateable, settlement,
  slotId, slotsOn, tick, venueCancel, weeklySlots,
} from '@/domain/engine';
import { seed } from '@/data/seed';
import { DAY, HOUR, hourOf, startOfDay, weekday } from '@/domain/time';
import type { Pitch, State, Venue } from '@/domain/types';

const NOW = Date.UTC(2026, 11, 24, 6); // noon in Dhaka
let s: State;

// The rules are tested on their own turfs, so changing real ones can't break them.
const venue = (id: string, v: Partial<Venue>): Venue => ({ id, name: id, area: '', address: '', sample: true, cutoffHours: 48, deposit: 800, depositCutPct: 25, ...v });
const pitch = (id: string, venueId: string, side: Pitch['side'], peakPrice: number): Pitch => ({ id, venueId, name: id, side, surface: '', basePrice: 2200, peakPrice });
const VENUES = { v1: venue('v1', {}), v2: venue('v2', { cutoffHours: 72, deposit: 1000, depositCutPct: 50 }) };
const PITCHES = { p2: pitch('p2', 'v1', 5, 3000), p3: pitch('p3', 'v2', 7, 4800) };

/** First free evening slot on a pitch, `days` or more ahead. */
function free(state: State, pitch: string, days: number) {
  for (let d = days; d < days + 20; d++) {
    const x = slotsOn(state, pitch, NOW + d * DAY, NOW).find((y) => !y.taken && hourOf(y.start) >= 17);
    if (x) return x;
  }
  throw new Error('no slot');
}
const host = (days = 6, min = 8, max = 10, pitch = 'p2') =>
  bookSlot(s, { slotId: free(s, pitch, days).id, hostId: 'me', method: 'bKash', min, max, visibility: 'public', note: '' }, NOW);
const join = (st: State, g: string, u: string, now = NOW) =>
  payShare(answerRequest(askToJoin(st, g, u, now), g, 'me', u, true, now), g, u, 'bKash', now);
const joinMany = (st: State, g: string, n: number, now = NOW) =>
  Array.from({ length: n }, (_, i) => `u${i + 1}`).reduce((x, u) => join(x, g, u, now), st);

beforeEach(() => {
  s = seed(NOW);
  // An empty calendar, so sample games don't mix with the players under test.
  s = { ...s, venues: VENUES, pitches: PITCHES, bookings: {}, games: {}, participations: [], me: 'me', users: { ...s.users, me: { id: 'me', name: 'Me', phone: '', area: 'Mirpur', position: 'Anywhere', ratings: [] } } };
});

describe('booking', () => {
  it('allows one booking per slot', () => {
    const slot = free(s, 'p2', 6);
    const a = { slotId: slot.id, hostId: 'me', method: 'bKash' as const, min: 8, max: 10, visibility: 'public' as const, note: '' };
    const r = bookSlot(s, a, NOW);
    expect(() => bookSlot(r.state, { ...a, hostId: 'u1' }, NOW)).toThrow(/just booked/);
  });
  it('fixes the price, cutoff and deposit cut at booking', () => {
    const { state, gameId } = host();
    const before = state.bookings[state.games[gameId].bookingId];
    const changed = {
      ...state, venues: { ...state.venues, v1: { ...state.venues.v1, cutoffHours: 72 as const, deposit: 5 } },
      pitches: { ...state.pitches, p2: { ...state.pitches.p2, peakPrice: 9999 } },
    };
    expect(tick(changed, NOW).bookings[before.id]).toEqual(before);
    expect(before.price).toBe(3000);
    expect(before.depositCut).toBe(200);
  });
  it('uses the venue cutoff, 48 or 72 hours', () => {
    const a = free(s, 'p2', 6);
    const b = free(s, 'p3', 6);
    expect(quote(a, s.venues.v1, NOW).cutoffAt).toBe(a.start - 48 * HOUR);
    expect(quote(b, s.venues.v2, NOW).cutoffAt).toBe(b.start - 72 * HOUR);
  });
  it('rejects slot ids that were never on offer', () => {
    expect(getSlot(s, slotId('p2', startOfDay(NOW) + 3 * HOUR))).toBeUndefined();
  });
});

describe('joining', () => {
  it('needs the host to accept before paying', () => {
    const { state, gameId } = host();
    const asked = askToJoin(state, gameId, 'u1', NOW);
    expect(() => payShare(asked, gameId, 'u1', 'bKash', NOW)).toThrow(/accept/);
    expect(paidPlayers(join(state, gameId, 'u1'), gameId)).toHaveLength(2);
  });
  it('sets the share from the minimum and never oversells places', () => {
    const { state, gameId } = host();
    expect(state.games[gameId].share).toBe(375);
    const full = joinMany(state, gameId, 9);
    expect(placesLeft(full, full.games[gameId])).toBe(0);
    expect(() => askToJoin(full, gameId, 'u12', NOW)).toThrow(/full/);
    const invited = invite(full, gameId, 'me', ['u12'], NOW);
    expect(() => payShare(invited, gameId, 'u12', 'bKash', NOW)).toThrow(/last place/);
  });
  it('keeps the host’s place when the deposit is less than a share', () => {
    const { state, gameId } = host(6, 2, 2);
    expect(participation(state, gameId, 'me')!.status).toBe('accepted');
    expect(placesLeft(state, state.games[gameId])).toBe(1);
    expect(participation(payShare(state, gameId, 'me', 'bKash', NOW), gameId, 'me')!.paid).toBe(1500);
  });
});

describe('the cutoff', () => {
  it('confirms when enough players have paid', () => {
    const { state, gameId } = host();
    const st = joinMany(state, gameId, 7);
    const b = st.bookings[st.games[gameId].bookingId];
    expect(tick(st, b.cutoffAt - 1).games[gameId].status).toBe('open');
    expect(tick(st, b.cutoffAt).games[gameId].status).toBe('confirmed');
  });
  it('gives two hours to cover a gap, then cancels and refunds', () => {
    const { state, gameId } = host();
    let st = joinMany(state, gameId, 3);
    const b = st.bookings[st.games[gameId].bookingId];
    st = tick(st, b.cutoffAt);
    expect(st.games[gameId].status).toBe('covering');
    const out = tick(st, b.cutoffAt + 2 * HOUR);
    expect(out.bookings[b.id]).toMatchObject({ status: 'cancelled', cancelledBy: 'system' });
    expect(creditOf(out, 'u1')).toBe(375);
    expect(creditOf(out, 'me')).toBe(600); // 800 deposit less the 25% cut
    expect(collected(out, gameId)).toBe(0);
    expect(getSlot(out, b.slotId)!.taken).toBe(false);
  });
  it('confirms once paid players cover the gap', () => {
    const { state, gameId } = host();
    let st = joinMany(state, gameId, 3);
    const b = st.bookings[st.games[gameId].bookingId];
    st = tick(st, b.cutoffAt);
    const need = gap(st, st.games[gameId]);
    expect(need).toBe(3000 - 800 - 3 * 375);
    st = coverGap(st, gameId, 'me', false, 'bKash', b.cutoffAt + 1);
    expect(st.games[gameId].status).toBe('covering');
    expect(() => coverGap(st, gameId, 'u9', true, 'bKash', b.cutoffAt + 1)).toThrow(/Only players/);
    st = coverGap(st, gameId, 'u1', true, 'bKash', b.cutoffAt + 2);
    expect(st.games[gameId].status).toBe('confirmed');
  });
  it('gives the same result however late the app is opened', () => {
    const { state, gameId } = host();
    const st = joinMany(state, gameId, 3);
    const b = st.bookings[st.games[gameId].bookingId];
    const jump = tick(st, b.end + DAY);
    expect(jump.games[gameId].status).toBe('cancelled');
    expect(tick(jump, b.end + 2 * DAY).payments).toEqual(jump.payments);
  });
});

describe('cancelling and leaving', () => {
  it('lets the venue keep its cut when the host cancels in time, and not after', () => {
    const { state, gameId } = host();
    const st = join(state, gameId, 'u1');
    const b = st.bookings[st.games[gameId].bookingId];
    const out = hostCancel(st, gameId, 'me', NOW);
    expect([creditOf(out, 'me'), creditOf(out, 'u1')]).toEqual([600, 375]);
    expect(() => hostCancel(st, gameId, 'me', b.cutoffAt)).toThrow(/deadline/);
    expect(() => hostCancel(st, gameId, 'u1', NOW)).toThrow(/Only the host/);
  });
  it('refunds everyone in full when the venue cancels', () => {
    const { state, gameId } = host();
    const out = venueCancel(join(state, gameId, 'u1'), gameId, NOW);
    expect([creditOf(out, 'me'), creditOf(out, 'u1')]).toEqual([800, 375]);
  });
  it('refunds a leaver before the cutoff, and after it only when replaced', () => {
    const { state, gameId } = host();
    const st = joinMany(state, gameId, 8);
    expect(creditOf(leaveGame(st, gameId, 'u1', NOW), 'u1')).toBe(375);
    const b = st.bookings[st.games[gameId].bookingId];
    let late = leaveGame(tick(st, b.cutoffAt), gameId, 'u1', b.cutoffAt + 1);
    expect(creditOf(late, 'u1')).toBe(0);
    late = join(late, gameId, 'u12', b.cutoffAt + 2);
    expect(creditOf(late, 'u1')).toBe(375);
  });
  it('sends a pitch alert when a matching slot reopens', () => {
    const { state, gameId } = host();
    const b = state.bookings[state.games[gameId].bookingId];
    const st = addAlert(state, { userId: 'me', venueId: 'v1', weekday: weekday(b.start), fromHour: 17, toHour: 24 });
    expect(hostCancel(st, gameId, 'me', NOW).notices.some((n) => n.kind === 'pitch')).toBe(true);
  });
});

describe('late bookings', () => {
  it('takes the full price, blocks cancelling and repays the host from new shares', () => {
    const slot = free(s, 'p2', 1);
    const near = slot.start - 30 * HOUR;
    const r = bookSlot(s, { slotId: slot.id, hostId: 'me', method: 'bKash', min: 8, max: 10, visibility: 'public', note: '' }, near);
    expect(r.state.payments[0]).toMatchObject({ type: 'full', amount: 3000 });
    expect(() => hostCancel(r.state, r.gameId, 'me', near)).toThrow();
    const st = tick(joinMany(r.state, r.gameId, 9, near), slot.start);
    expect(creditOf(st, 'me')).toBe(2700);
    expect(creditOf(st, 'u1')).toBe(75);
    expect(collected(st, r.gameId)).toBe(3000);
  });
});

describe('settling at kick-off', () => {
  it('levels what players paid and never drops below the price', () => {
    const ten = Array.from({ length: 10 }, (_, i) => ({ userId: `${i}`, paid: 375 }));
    expect(settlement(3000, ten)['0']).toBe(75);
    expect(settlement(3000, ten.slice(0, 8))).toEqual({});
    for (let price = 100; price < 4000; price += 37) {
      const players = [900, 375, 375, 375, 1200, 10].map((paid, i) => ({ userId: `${i}`, paid }));
      const total = 3235;
      const back = Object.values(settlement(price, players)).reduce((a, b) => a + b, 0);
      const kept = total - back;
      if (total >= price) { expect(kept).toBeGreaterThanOrEqual(price); expect(kept - price).toBeLessThan(players.length); }
      else expect(back).toBe(0);
    }
  });
});

describe('weekly, ratings and tournaments', () => {
  it('books each free week except breaks', () => {
    const slot = free(s, 'p2', 6);
    const weeks = weeklySlots(s, slot.id, 8);
    const open = weeks.filter((w) => !w.taken);
    const r = bookWeekly(s, { slotId: slot.id, hostId: 'me', method: 'bKash', min: 8, max: 10, visibility: 'invite', note: '', weeks: 8, breaks: [open[1].start] }, NOW);
    expect(r.state.weeklies[0].bookingIds).toHaveLength(open.length - 1);
  });
  it('lets host and players rate each other once', () => {
    const { state, gameId } = host();
    let st = joinMany(state, gameId, 7);
    const b = st.bookings[st.games[gameId].bookingId];
    expect(rateable(st, gameId, 'me')).toEqual([]);
    st = tick(st, b.end);
    expect(rateable(st, gameId, 'me')).toHaveLength(7);
    expect(rateable(st, gameId, 'u1')).toEqual(['me']);
    st = rate(st, gameId, 'me', 'u1', 5);
    expect(() => rate(st, gameId, 'me', 'u1', 5)).toThrow();
  });
  it('checks tournament entries', () => {
    const a = { tournamentId: 't2', captainId: 'me', teamName: 'XI', memberIds: ['u1', 'u2', 'u3', 'u4'], method: 'bKash' as const };
    expect(() => enterTournament(s, { ...a, memberIds: ['u1'] }, NOW)).toThrow(/at least 5/);
    const st = enterTournament(s, a, NOW);
    expect(() => enterTournament(st, a, NOW)).toThrow(/already/);
    expect(() => enterTournament(s, a, s.tournaments.t2.deadline)).toThrow(/closed/);
  });
  it('refuses to spend credit the player doesn’t have', () => {
    expect(() => enterTournament(s, { tournamentId: 't2', captainId: 'me', teamName: 'X', memberIds: ['u1', 'u2', 'u3', 'u4'], method: 'Credit' }, NOW)).toThrow(/credit/);
  });
});
