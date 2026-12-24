import { useRouter } from 'expo-router';
import { Row } from '@/ui/kit';
import { useOwner } from '@/turf/store';
import { Page, useMoreMenu } from '@/turf/ui';

export default function More() {
  const { venue, chooseSide } = useOwner();
  const router = useRouter();
  return (
    <Page title={venue.name}>
      {useMoreMenu().map((m) => <Row key={m.href} icon={m.icon} title={m.label} onPress={() => router.push(m.href as '/')} />)}
      <Row icon="soccer" title="Switch to playing" sub="Book and join games as a player" onPress={() => chooseSide('play')} />
    </Page>
  );
}
