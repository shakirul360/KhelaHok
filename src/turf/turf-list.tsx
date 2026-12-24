import { useStore } from '@/data/store';
import { Muted, Row } from '@/ui/kit';

/** Until staff accounts exist, anyone can open any turf. */
export function TurfList() {
  const { state, openTurf } = useStore();
  return (
    <>
      <Muted size={16} style={{ marginTop: 4, marginBottom: 8 }}>
        For now you can try any of them, with made-up bookings, prices and earnings. Later, only a turf’s own staff will get in.
      </Muted>
      {Object.values(state.venues).map((v) => <Row key={v.id} icon="soccer-field" title={v.name} sub={v.address} onPress={() => openTurf(v.id)} />)}
    </>
  );
}
