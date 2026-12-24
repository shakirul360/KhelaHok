import { useRouter } from 'expo-router';
import { Row } from '@/ui/kit';
import { useOwner } from '../store';
import { Page, useMoreMenu } from '../ui';

export default function More() {
  const { venue, signOut } = useOwner();
  const router = useRouter();
  return (
    <Page title={venue.name}>
      {useMoreMenu().map((m) => <Row key={m.href} icon={m.icon} title={m.label} onPress={() => router.push(m.href as '/')} />)}
      <Row icon="logout" title="Sign out or try another turf" onPress={signOut} />
    </Page>
  );
}
