/**
 * Sample data. The venues, prices and people are invented; only the areas of
 * Dhaka are real. A server replaces this file later.
 */
import { slotId, shareFor, slotsOn } from '@/domain/engine';
import { DAY, HOUR, startOfDay } from '@/domain/time';
import type { Booking, Game, Participation, Pitch, State, Tournament, User, Venue } from '@/domain/types';

export const AREAS = ['Bashundhara', 'Uttara', 'Mirpur', 'Banani', 'Dhanmondi', 'Mohammadpur', 'Badda', 'Khilgaon'];

const venues: Venue[] = [
  { id: 'v1', name: 'Shapla Turf', area: 'Bashundhara', address: 'Block J, Bashundhara R/A', about: 'Two covered pitches with changing rooms and parking.', cutoffHours: 48, deposit: 800, depositCutPct: 25 },
  { id: 'v2', name: 'Gallery Seven', area: 'Uttara', address: 'Sector 13, Uttara', about: 'Full seven-a-side pitch with a small stand along one side.', cutoffHours: 72, deposit: 1000, depositCutPct: 50 },
  { id: 'v3', name: 'Mirpur Goal Ghor', area: 'Mirpur', address: 'Section 11, Mirpur', about: 'Rooftop five-a-side. Bibs and a match ball are included.', cutoffHours: 48, deposit: 500, depositCutPct: 25 },
  { id: 'v4', name: 'Lakeside Football', area: 'Dhanmondi', address: 'Road 8A, Dhanmondi', about: 'Outdoor pitch beside the lake. Floodlit until midnight.', cutoffHours: 48, deposit: 600, depositCutPct: 50 },
  { id: 'v5', name: 'Nodi Arena', area: 'Badda', address: 'United City, Badda', about: 'Three pitches, showers and a tea stall that stays open late.', cutoffHours: 72, deposit: 800, depositCutPct: 25 },
];

const pitches: Pitch[] = [
  { id: 'p1', venueId: 'v1', name: 'Pitch 1', side: 6, surface: 'Covered turf', basePrice: 2800, peakPrice: 3800 },
  { id: 'p2', venueId: 'v1', name: 'Pitch 2', side: 5, surface: 'Covered turf', basePrice: 2200, peakPrice: 3000 },
  { id: 'p3', venueId: 'v2', name: 'Main pitch', side: 7, surface: 'Outdoor turf', basePrice: 3500, peakPrice: 4800 },
  { id: 'p4', venueId: 'v3', name: 'Rooftop', side: 5, surface: 'Rooftop turf', basePrice: 1800, peakPrice: 2600 },
  { id: 'p5', venueId: 'v4', name: 'Lake pitch', side: 6, surface: 'Outdoor turf', basePrice: 2600, peakPrice: 3600 },
  { id: 'p6', venueId: 'v5', name: 'Padma', side: 7, surface: 'Outdoor turf', basePrice: 3200, peakPrice: 4400 },
  { id: 'p7', venueId: 'v5', name: 'Meghna', side: 5, surface: 'Outdoor turf', basePrice: 2000, peakPrice: 2800 },
  { id: 'p8', venueId: 'v5', name: 'Jamuna', side: 5, surface: 'Outdoor turf', basePrice: 2000, peakPrice: 2800 },
];

const people: [string, User['position'], string][] = [
  ['Tanvir Hasan', 'Midfielder', 'Bashundhara'], ['Rakib Chowdhury', 'Forward', 'Uttara'], ['Nabila Karim', 'Defender', 'Banani'],
  ['Sajid Rahman', 'Goalkeeper', 'Mirpur'], ['Imran Kabir', 'Midfielder', 'Dhanmondi'], ['Farhan Ahmed', 'Forward', 'Badda'],
  ['Shuvo Das', 'Defender', 'Mohammadpur'], ['Mahin Islam', 'Anywhere', 'Bashundhara'], ['Arafat Hossain', 'Forward', 'Mirpur'],
  ['Joy Barua', 'Midfielder', 'Khilgaon'], ['Tahmid Alam', 'Goalkeeper', 'Uttara'], ['Ritu Akter', 'Forward', 'Dhanmondi'],
  ['Zubair Khan', 'Defender', 'Banani'], ['Nafis Sadik', 'Midfielder', 'Badda'], ['Emon Mia', 'Anywhere', 'Khilgaon'],
  ['Pritom Saha', 'Defender', 'Dhanmondi'],
];

export function seed(now: number): State {
  const users: Record<string, User> = {};
  people.forEach(([name, position, area], i) => {
    users[`u${i + 1}`] = {
      id: `u${i + 1}`, name, position, area, phone: `+88017000000${String(i + 1).padStart(2, '0')}`,
      ratings: [5, 4, 4, 5, 3, 5].slice(0, 2 + (i % 5)),
    };
  });

  const s: State = {
    version: 1, me: null, clockOffset: 0, nextId: 1000, users,
    venues: Object.fromEntries(venues.map((v) => [v.id, v])), pitches: Object.fromEntries(pitches.map((p) => [p.id, p])),
    bookings: {}, games: {}, participations: [], payments: [], ratings: [], teammates: ['u1', 'u4', 'u8', 'u10'],
    groups: [{ id: 'gr1', name: 'Friday regulars', memberIds: ['u1', 'u4', 'u8', 'u10'] }],
    alerts: [], notices: [], weeklies: [], tournaments: {}, entries: [],
  };

  const today = startOfDay(now);
  // pitch, days ahead, hour, host, paid players including the host, min, max, note
  const games: [string, number, number, number, number, number, number, string][] = [
    ['p2', 1, 20, 1, 9, 8, 10, 'Friendly pace. Two keepers already sorted.'],
    ['p4', 2, 18.5, 4, 7, 8, 10, 'We play short passing. Beginners welcome.'],
    ['p3', 4, 20, 2, 9, 12, 14, 'Need two defenders and a keeper.'],
    ['p5', 5, 17, 5, 6, 10, 12, 'Office side with places to fill.'],
    ['p1', 5, 21.5, 8, 10, 10, 12, 'Bring one light and one dark shirt.'],
    ['p7', 6, 20, 6, 4, 8, 10, 'New group in Badda. Come and say hello.'],
    ['p6', 8, 18.5, 14, 11, 12, 14, 'Fast game. Boots with studs are not allowed.'],
  ];
  games.forEach(([pitchId, ahead, hour, host, paid, min, max, note], i) => {
    const pitch = s.pitches[pitchId];
    const venue = s.venues[pitch.venueId];
    const start = today + ahead * DAY + hour * HOUR;
    const slot = slotsOn(s, pitchId, start, 0).find((x) => x.start === start)!;
    const cutoffAt = start - venue.cutoffHours * HOUR;
    const share = shareFor(slot.price, min);
    const late = now >= cutoffAt;
    const booking: Booking = {
      id: `sb${i}`, slotId: slotId(pitchId, start), pitchId, venueId: venue.id, start, end: slot.end, hostId: `u${host}`,
      price: slot.price, cutoffAt, deposit: venue.deposit, depositCut: (venue.deposit * venue.depositCutPct) / 100,
      mode: late ? 'full' : 'deposit', status: late ? 'confirmed' : 'held',
    };
    const game: Game = {
      id: `sg${i}`, bookingId: booking.id, hostId: `u${host}`, min, max, share, visibility: 'public', note,
      status: late ? 'confirmed' : 'open',
    };
    s.bookings[booking.id] = booking;
    s.games[game.id] = game;
    const ids = [host, ...Array.from({ length: 16 }, (_, n) => ((host + n * 3) % 16) + 1).filter((n) => n !== host)];
    [...new Set(ids)].slice(0, paid).forEach((n, k) => {
      const p: Participation = {
        gameId: game.id, userId: `u${n}`, status: 'confirmed', at: now - DAY,
        paid: k === 0 ? (late ? slot.price : Math.max(venue.deposit, share)) : share,
      };
      s.participations.push(p);
    });
  });

  const tournaments: Tournament[] = [
    { id: 't1', venueId: 'v2', name: 'Uttara Winter Sevens', startsAt: today + 16 * DAY + 9 * HOUR, fee: 6000, side: 7, maxTeams: 12, deadline: today + 12 * DAY + 20 * HOUR, about: 'One-day knockout. The venue makes the draw the evening before.' },
    { id: 't2', venueId: 'v5', name: 'Nodi Cup Fives', startsAt: today + 24 * DAY + 15 * HOUR, fee: 4000, side: 5, maxTeams: 16, deadline: today + 20 * DAY + 20 * HOUR, about: 'Group games first, then knockouts, all in one afternoon.' },
  ];
  tournaments.forEach((t) => { s.tournaments[t.id] = t; });
  ['Sector 13 FC', 'Agargaon Athletic', 'Boro Bari Boys', 'Tongi Town', 'Hatirjheel Rovers', 'Kawran United', 'Nikunja XI', 'Old Dhaka Stars'].forEach((teamName, i) => {
    s.entries.push({
      id: `se${i}`, tournamentId: i < 5 ? 't1' : 't2', teamName, captainId: `u${i + 1}`,
      memberIds: Array.from({ length: 7 }, (_, n) => `u${((i + n + 1) % 16) + 1}`), at: now - DAY,
    });
  });
  return s;
}
