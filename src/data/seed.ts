/**
 * Sample data. The people, games and tournaments are invented. A server
 * replaces this file later.
 */
import { slotId, shareFor, slotsOn } from '@/domain/engine';
import { DAY, HOUR, startOfDay } from '@/domain/time';
import type { Booking, Game, Participation, Pitch, State, Tournament, User, Venue } from '@/domain/types';

export const AREAS = ['Bashundhara', 'Matikata', 'Uttara', 'Mirpur', 'Banani', 'Dhanmondi', 'Mohammadpur', 'Badda', 'Khilgaon'];

/**
 * The turfs are real. Names, formats and areas come from Leeon, and pins from
 * Google Maps links Leeon sent. PRICES ARE PLACEHOLDERS: change `price` here.
 * Deposits, cutoffs and free times are samples too, until each turf confirms.
 */
const TURFS: { id: string; name: string; side: Pitch['side']; price: number; area: string; address: string; pin?: Venue['pin'] }[] = [
  { id: 'stadium', name: 'The Stadium', side: 6, price: 4000, area: 'Bashundhara', address: 'Block F, Bashundhara' },
  { id: 'jaff', name: 'JAFF', side: 5, price: 5000, area: 'Bashundhara', address: 'Block A, Bashundhara', pin: { lat: 23.8113056, lng: 90.4243255 } },
  { id: 'basundhara', name: 'Basundhara Arena', side: 7, price: 5000, area: 'Bashundhara', address: 'Bashundhara', pin: { lat: 23.8239025, lng: 90.4699552 } },
  { id: 'grill', name: 'Sports Grill', side: 7, price: 5000, area: 'Bashundhara', address: 'Block G, Road 9, Bashundhara', pin: { lat: 23.8252991, lng: 90.4371736 } },
  { id: 'volta', name: 'Club Volta', side: 5, price: 4000, area: 'Matikata', address: 'Matikata Main Road', pin: { lat: 23.8205219, lng: 90.3867209 } },
];

const venues: Venue[] = TURFS.map(({ id, name, area, address, pin }) => ({
  id, name, area, address, pin, sample: true, cutoffHours: 48, deposit: 500, depositCutPct: 25,
}));
const pitches: Pitch[] = TURFS.map(({ id, side, price }) => ({
  id: `${id}-1`, venueId: id, name: `${side}v${side} pitch`, side, surface: '', basePrice: price, peakPrice: price,
}));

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
    version: 2, me: null, clockOffset: 0, nextId: 1000, users,
    venues: Object.fromEntries(venues.map((v) => [v.id, v])), pitches: Object.fromEntries(pitches.map((p) => [p.id, p])),
    bookings: {}, games: {}, participations: [], payments: [], ratings: [], teammates: ['u1', 'u4', 'u8', 'u10'],
    groups: [{ id: 'gr1', name: 'Friday regulars', memberIds: ['u1', 'u4', 'u8', 'u10'] }],
    alerts: [], notices: [], weeklies: [], tournaments: {}, entries: [],
  };

  const today = startOfDay(now);
  // pitch, days ahead, hour, host, paid players including the host, min, max, note
  const games: [string, number, number, number, number, number, number, string][] = [
    ['jaff-1', 1, 20, 1, 9, 8, 10, 'Friendly pace. Two keepers already sorted.'],
    ['volta-1', 2, 18.5, 4, 7, 8, 10, 'We play short passing. Beginners welcome.'],
    ['basundhara-1', 4, 20, 2, 9, 12, 14, 'Need two defenders and a keeper.'],
    ['stadium-1', 5, 17, 5, 6, 10, 12, 'Office side with places to fill.'],
    ['stadium-1', 5, 21.5, 8, 10, 10, 12, 'Bring one light and one dark shirt.'],
    ['jaff-1', 6, 20, 6, 4, 8, 10, 'New group. Come and say hello.'],
    ['grill-1', 8, 18.5, 14, 11, 12, 14, 'Fast game. Bring shin pads.'],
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
    { id: 't1', venueId: 'basundhara', name: 'Sample Sevens Cup', startsAt: today + 16 * DAY + 9 * HOUR, fee: 6000, side: 7, maxTeams: 12, deadline: today + 12 * DAY + 20 * HOUR, about: 'A made-up tournament, so you can try entering a team.' },
    { id: 't2', venueId: 'jaff', name: 'Sample Fives Cup', startsAt: today + 24 * DAY + 15 * HOUR, fee: 4000, side: 5, maxTeams: 16, deadline: today + 20 * DAY + 20 * HOUR, about: 'A made-up tournament, so you can try entering a team.' },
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
