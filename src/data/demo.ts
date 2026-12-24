/**
 * Test builds only. Sample players answer on their own, so one person can try
 * both sides of a game. Remove this file once a server is connected.
 */
import { answerRequest, askToJoin, invite, notify, payShare, placesLeft, playersOf } from '@/domain/engine';
import type { State } from '@/domain/types';

const REPLY_AFTER = 4000;

export function samplePlayersReply(state: State, now: number): State {
  let s = state;
  const me = s.me;
  if (!me) return s;
  for (const g of Object.values(s.games)) {
    const b = s.bookings[g.bookingId];
    if (b.start <= now || g.status === 'cancelled' || g.status === 'played') continue;
    const mine = s.participations.find((p) => p.gameId === g.id && p.userId === me);

    if (g.hostId !== me) {
      if (mine?.status === 'requested' && now - mine.at > REPLY_AFTER) s = answerRequest(s, g.id, g.hostId, me, true, now);
      continue;
    }
    const waiting = playersOf(s, g.id).find((p) => p.userId !== me && (p.status === 'invited' || p.status === 'accepted') && now - p.at > REPLY_AFTER);
    if (waiting && placesLeft(s, g) > 0) return payShare(s, g.id, waiting.userId, 'bKash', now);

    // Up to three strangers ask to join each public game.
    const asks = playersOf(s, g.id).filter((p) => ['requested', 'accepted', 'confirmed', 'refused'].includes(p.status) && !s.teammates.includes(p.userId) && p.userId !== me);
    const quiet = now - Math.max(...playersOf(s, g.id).map((p) => p.at)) > REPLY_AFTER * 2;
    if (g.visibility === 'public' && quiet && asks.length < 3 && placesLeft(s, g) > 0) {
      const next = Object.keys(s.users).find((id) => id !== me && !s.teammates.includes(id) && !playersOf(s, g.id).some((p) => p.userId === id));
      if (next) return askToJoin(s, g.id, next, now);
    }
  }
  return s;
}

/** A first invitation, so the invite path can be tried straight after signing in. */
export function welcomeInvite(s: State, now: number): State {
  const g = s.games.sg4;
  // The game may be over by the time someone who started on the turf side plays.
  if (!g || !s.me || !['open', 'confirmed'].includes(g.status) || s.bookings[g.bookingId].start <= now) return s;
  return notify(invite(s, g.id, g.hostId, [s.me], now), s.me, {
    kind: 'invite', title: `${s.users[g.hostId].name} invited you to a game`, body: 'Open it to see who is playing.', at: now, href: `/game/${g.id}`,
  });
}
