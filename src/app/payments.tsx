import { useStore } from '@/data/store';
import { creditOf, paymentSign, taka } from '@/domain/engine';
import { when } from '@/domain/time';
import type { PaymentType } from '@/domain/types';
import { Empty, H, Muted, Row, Screen, T } from '@/ui/kit';
import { color } from '@/ui/theme';

const NAME: Record<PaymentType, string> = { deposit: 'Deposit', full: 'Full turf price', share: 'Your share', cover: 'Covering a gap', entry: 'Tournament entry', refund: 'Refund' };

export default function Payments() {
  const { state, now, me } = useStore();
  const list = state.payments.filter((p) => p.userId === me.id);
  return (
    <Screen title="Payments and refunds">
      <Muted size={17} style={{ marginTop: 18 }}>Credit</Muted>
      <T size={44} weight="slab" color={color.ivory}>{taka(creditOf(state, me.id))}</T>
      <Muted>Refunds land here. You can use credit for any payment.</Muted>
      <H>History</H>
      {list.map((p) => (
        <Row key={p.id} title={NAME[p.type]} sub={`${p.label}. ${p.type === 'refund' ? 'To credit' : p.method}, ${when(p.at, now)}`}
          right={<T weight="bold" color={p.type === 'refund' ? color.ivory : color.text}>{`${paymentSign(p.type) > 0 ? '+' : '−'}${taka(p.amount)}`}</T>} />
      ))}
      {list.length === 0 && <Empty title="No payments yet" body="Deposits, shares and refunds are listed here." />}
    </Screen>
  );
}
