export type Id = string;

export interface User {
  id: Id;
  name: string;
  phone: string;
  area: string;
  position: Position;
  ratings: number[];
}
export type Position = 'Goalkeeper' | 'Defender' | 'Midfielder' | 'Forward' | 'Anywhere';

export type CutoffHours = 48 | 72;

export interface Venue {
  id: Id;
  name: string;
  /** Empty until the venue confirms it. */
  area: string;
  address: string;
  /** Only set from a published position, never estimated. */
  pin?: { lat: number; lng: number };
  /** True while prices and rules are placeholders the venue hasn't given us. */
  sample: boolean;
  cutoffHours: CutoffHours;
  /** Taka the host pays to hold a slot. */
  deposit: number;
  /** Part of the deposit the venue keeps when a game is cancelled. */
  depositCutPct: 25 | 50;
}

export interface Pitch {
  id: Id;
  venueId: Id;
  name: string;
  /** Players on each side. */
  side: 5 | 6 | 7;
  surface: string;
  basePrice: number;
  peakPrice: number;
  /** Kick-off hours the turf offers, by weekday from Sunday. Missing days use the usual times. */
  week?: Record<number, number[]>;
}

/** Pitch time for sale. A slot belongs to one pitch and never combines with another. */
export interface Slot {
  id: Id;
  pitchId: Id;
  venueId: Id;
  start: number;
  end: number;
  price: number;
  taken: boolean;
  /** Set when the turf gives this slot its own cutoff. */
  cutoffHours?: CutoffHours;
}

/** What the turf changed by hand on one slot. */
export interface SlotEdit {
  slotId: Id;
  /** 'booked' is a phone or walk-in booking, taken outside the app. */
  status?: 'open' | 'booked' | 'closed';
  price?: number;
  cutoffHours?: CutoffHours;
  name?: string;
  phone?: string;
  /** Phone and walk-in bookings pay at the turf. */
  paid?: boolean;
  /** Shared by the weeks of one repeating phone booking. */
  regularId?: Id;
}

/** Whole days off, from the start of `from` to the end of `to`. */
export interface Closure {
  id: Id;
  venueId: Id;
  from: number;
  to: number;
  reason: string;
}

export interface VenueNotice {
  id: Id;
  venueId: Id;
  title: string;
  body: string;
  at: number;
}

export interface Staff {
  id: Id;
  venueId: Id;
  name: string;
  phone: string;
  /** The front desk works the calendar but doesn't see earnings or settings. */
  role: 'owner' | 'desk';
}

export type BookingMode = 'deposit' | 'full';
export type CancelledBy = 'host' | 'venue' | 'system';

export interface Booking {
  id: Id;
  slotId: Id;
  pitchId: Id;
  venueId: Id;
  start: number;
  end: number;
  hostId: Id;
  /** Copied from the slot and venue when booked. Later venue changes never touch these. */
  price: number;
  cutoffAt: number;
  deposit: number;
  depositCut: number;
  /** 'full' when booked after the cutoff: paid in full and cannot be cancelled. */
  mode: BookingMode;
  status: 'held' | 'confirmed' | 'cancelled' | 'played';
  cancelledBy?: CancelledBy;
  weeklyId?: Id;
}

export type GameStatus = 'open' | 'covering' | 'confirmed' | 'cancelled' | 'played';

export interface Game {
  id: Id;
  bookingId: Id;
  hostId: Id;
  min: number;
  max: number;
  share: number;
  visibility: 'public' | 'invite';
  note: string;
  status: GameStatus;
  coverUntil?: number;
  settled?: boolean;
  reminded?: boolean;
}

export type PlayerStatus =
  | 'invited'
  | 'requested'
  | 'accepted' // may pay for a place
  | 'confirmed' // has paid
  | 'refused'
  | 'withdrawn'
  | 'cancelled';

export interface Participation {
  gameId: Id;
  userId: Id;
  status: PlayerStatus;
  /** Money the app currently holds from this player for this game. */
  paid: number;
  /** Left after the cutoff, so their money stays until someone takes the place. */
  awaitingReplacement?: boolean;
  at: number;
}

export type PayMethod = 'bKash' | 'Nagad' | 'Card' | 'Credit';
export type PaymentType = 'deposit' | 'full' | 'share' | 'cover' | 'entry' | 'refund';

export interface Payment {
  id: Id;
  userId: Id;
  type: PaymentType;
  /** Always positive. Refunds go to the player, everything else comes from them. */
  amount: number;
  method: PayMethod;
  at: number;
  bookingId?: Id;
  entryId?: Id;
  label: string;
}

export interface Rating {
  gameId: Id;
  from: Id;
  to: Id;
  score: number;
}

export interface Group {
  id: Id;
  name: string;
  memberIds: Id[];
}

export interface PitchAlert {
  id: Id;
  userId: Id;
  venueId: Id | null;
  weekday: number;
  fromHour: number;
  toHour: number;
}

export interface Notice {
  id: Id;
  userId: Id;
  kind: 'reminder' | 'request' | 'cutoff' | 'venue' | 'pitch' | 'money' | 'invite' | 'game';
  title: string;
  body: string;
  at: number;
  read: boolean;
  href?: string;
}

export interface Weekly {
  id: Id;
  pitchId: Id;
  hostId: Id;
  weekday: number;
  start: number;
  bookingIds: Id[];
  /** Weeks the host chose to skip when booking. */
  breaks: number[];
}

export interface Tournament {
  id: Id;
  venueId: Id;
  name: string;
  startsAt: number;
  fee: number;
  side: 5 | 6 | 7;
  maxTeams: number;
  deadline: number;
  about: string;
}

export interface TournamentEntry {
  id: Id;
  tournamentId: Id;
  teamName: string;
  captainId: Id;
  memberIds: Id[];
  at: number;
}

export interface State {
  version: 2;
  me: Id | null;
  /** Test builds can move time forward to try the cutoff rules. */
  clockOffset: number;
  nextId: number;
  users: Record<Id, User>;
  venues: Record<Id, Venue>;
  pitches: Record<Id, Pitch>;
  bookings: Record<Id, Booking>;
  games: Record<Id, Game>;
  participations: Participation[];
  payments: Payment[];
  ratings: Rating[];
  teammates: Id[];
  groups: Group[];
  alerts: PitchAlert[];
  notices: Notice[];
  weeklies: Weekly[];
  tournaments: Record<Id, Tournament>;
  entries: TournamentEntry[];
  /** Kept by the turf side. Player data saved before it existed has none of these. */
  slotEdits?: Record<Id, SlotEdit>;
  closures?: Closure[];
  venueNotices?: VenueNotice[];
  staff?: Staff[];
  /** The number signed in on this device. */
  phone?: string;
  /** What the person came to do. They can switch at any time. */
  side?: Side;
  /** The turf they work for, and what they may see there. */
  desk?: { venueId: Id; role: Staff['role'] };
}

export type Side = 'play' | 'turf';
