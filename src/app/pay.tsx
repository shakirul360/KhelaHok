import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useStore } from '@/data/store';
import {
  bookSlot, bookWeekly, coverGap, coverShare, creditOf, dueFrom, enterTournament, gap, getSlot, payShare, quote, taka, weeklySlots,
} from '@/domain/engine';
import { clock, dateLabel, deadline } from '@/domain/time';
import type { PayMethod } from '@/domain/types';
import { Button, Fact, H, Icon, Muted, Note, Row, Screen, T } from '@/ui/kit';
import { color } from '@/ui/theme';

type Kind = 'book' | 'share' | 'cover' | 'coverAll' | 'entry';

export default function Pay() {
  const { kind, id, team, members } = useLocalSearchParams<{ kind: Kind; id?: string; team?: string; members?: string }>();
  const { state, now, me, act, draft } = useStore();
  const router = useRouter();
  const [method, setMethod] = useState<PayMethod>('bKash');

  const game = id ? state.games[id] : undefined;
  const slot = draft && getSlot(state, draft.slotId);
  const tournament = id ? state.tournaments[id] : undefined;
  if (kind === 'book' ? !slot : kind === 'entry' ? !tournament : !game) return <Redirect href="/" />;

  let amount = 0;
  let title = '';
  const facts: [string, string][] = [];
  let terms = '';
  let warn = false;

  if (kind === 'book' && draft && slot) {
    const venue = state.venues[slot.venueId];
    const q = quote(slot, venue, now);
    // A turf can set its own price or deadline on a single date, so each week is quoted separately.
    const weeks = draft.weeks > 1
      ? weeklySlots(state, slot.id, draft.weeks).filter((w) => !w.taken && !draft.breaks.includes(w.start)).map((w) => ({ start: w.start, ...quote(w, venue, now) }))
      : [{ start: slot.start, ...q }];
    amount = weeks.reduce((n, w) => n + w.dueNow, 0);
    warn = weeks.some((w) => w.mode === 'full');
    const alike = weeks.every((w) => w.mode === q.mode && w.price === q.price && w.deposit === q.deposit && w.depositCut === q.depositCut);
    title = weeks.length === 1 ? (warn ? 'Full price' : 'Deposit') : `${warn ? 'Due now' : 'Deposits'} for ${weeks.length} weeks`;
    facts.push(['Turf', `${venue.name}, ${state.pitches[slot.pitchId].name}`], ['Kick-off', `${dateLabel(slot.start)}, ${clock(slot.start)}`]);
    if (alike) facts.push(['Turf price', taka(slot.price)]);
    else for (const w of weeks) facts.push([dateLabel(w.start), `${taka(w.dueNow)} now of ${taka(w.price)}`]);
    const kept = alike
      ? `${taka(q.depositCut)} of your ${taka(q.deposit)} deposit is kept.`
      : 'part of that week’s deposit is kept.';
    // Weeks the turf gave a different cutoff from the first one.
    const odd = weeks.filter((w) => w.mode === 'deposit' && w.start - w.cutoffAt !== slot.start - q.cutoffAt);
    terms = weeks.every((w) => w.mode === 'full')
      ? 'You can’t cancel this booking. If players join, their shares come back to you after kick-off.'
      : `Cancel before ${weeks.length > 1 ? 'a week’s deadline' : deadline(q.cutoffAt)}: ${kept}${weeks.length > 1 ? ` The first deadline is ${deadline(Math.min(...weeks.filter((w) => w.mode === 'deposit').map((w) => w.cutoffAt)))}.` : ''}${odd.map((w) => ` For ${dateLabel(w.start)} it’s ${deadline(w.cutoffAt)}.`).join('')}${warn ? ' Weeks paid in full can’t be cancelled.' : ''} The deposit counts towards your own share.`;
  } else if (kind === 'entry' && tournament) {
    amount = tournament.fee;
    title = 'Entry fee';
    facts.push(['Tournament', tournament.name], ['Team', team ?? ''], ['Starts', dateLabel(tournament.startsAt)]);
    terms = `Entries close ${deadline(tournament.deadline)}. The venue makes the draw and runs the day.`;
  } else if (game) {
    const b = state.bookings[game.bookingId];
    facts.push(['Turf', state.venues[b.venueId].name], ['Kick-off', `${dateLabel(b.start)}, ${clock(b.start)}`]);
    if (kind === 'share') {
      amount = dueFrom(state, game, me.id);
      title = game.hostId === me.id ? 'Rest of your share' : 'Your share';
      warn = now >= b.cutoffAt;
      terms = warn
        ? 'The refund deadline has passed. If you leave, you only get your money back when someone takes your place.'
        : `Leave before ${deadline(b.cutoffAt)} for a full refund. After that, you’re refunded only if someone takes your place.`;
    } else {
      amount = kind === 'coverAll' ? gap(state, game) : Math.min(gap(state, game), coverShare(state, game));
      title = kind === 'coverAll' ? 'The whole gap' : 'Your part of the gap';
      terms = 'Once the gap is covered the game goes ahead. If it isn’t covered in time, this is refunded.';
    }
  }

  const credit = creditOf(state, me.id);
  const pay = () => {
    let href = '';
    const ok = act((s, t) => {
      if (kind === 'book' && draft) {
        const a = { ...draft, hostId: me.id, method };
        const r = draft.weeks > 1 ? bookWeekly(s, a, t) : bookSlot(s, a, t);
        href = 'weeklyId' in r ? `/weekly/${r.weeklyId}` : `/game/${r.gameId}`;
        return r.state;
      }
      if (kind === 'entry') {
        href = `/tournaments/${id}`;
        return enterTournament(s, { tournamentId: id!, captainId: me.id, teamName: team ?? '', memberIds: members ? members.split(',') : [], method }, t);
      }
      href = `/game/${id}`;
      return kind === 'share' ? payShare(s, id!, me.id, method, t) : coverGap(s, id!, me.id, kind === 'coverAll', method, t);
    }, kind === 'book' ? 'Booked. Now fill your team.' : 'Paid. See you on the pitch.');
    if (!ok) return;
    // Back from the paid game should lead home, not into the payment again.
    if (router.canDismiss()) router.dismissAll();
    router.push(href as '/');
  };

  return (
    <Screen title="Payment" footer={<Button label={`Pay ${taka(amount)}`} onPress={pay} />}>
      <View style={{ paddingVertical: 20 }}>
        <Muted size={17}>{title}</Muted>
        <T size={48} weight="slab" color={color.ivory}>{taka(amount)}</T>
      </View>
      {facts.map(([l, v]) => <Fact key={l} label={l} value={v} />)}
      <Note tone={warn ? 'warn' : 'plain'}>{terms}</Note>
      <H>Pay with</H>
      {(['bKash', 'Nagad', 'Card', 'Credit'] as PayMethod[]).filter((m) => m !== 'Credit' || credit > 0).map((m) => (
        <Row
          key={m} title={m} sub={m === 'Credit' ? `${taka(credit)} available` : undefined} onPress={() => setMethod(m)}
          icon={{ bKash: 'cellphone', Nagad: 'cellphone', Card: 'credit-card-outline', Credit: 'wallet-outline' }[m] as 'cellphone'}
          right={<Icon name={m === method ? 'radiobox-marked' : 'radiobox-blank'} tint={color.ivory} />}
        />
      ))}
      <Muted style={{ marginTop: 14 }}>This is a test version. No money moves.</Muted>
    </Screen>
  );
}
