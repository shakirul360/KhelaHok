import { useStore } from '@/data/store';
import type { Staff } from '@/domain/types';

/** The shared store, seen from the turf this person works for. */
export function useOwner() {
  const store = useStore();
  const { state, act } = store;
  const desk = state.desk!;
  return {
    ...store, desk, venue: state.venues[desk.venueId],
    setRole: (role: Staff['role']) => act((s) => ({ ...s, desk: { ...desk, role } })),
  };
}
