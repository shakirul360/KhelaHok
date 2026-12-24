import { useState } from 'react';
import { useStore } from '@/data/store';
import { saveGroup, toggleTeammate } from '@/domain/engine';
import { Button, Chip, Chips, Empty, Field, H, Initials, LinkText, Muted, Row, Screen } from '@/ui/kit';
import { color } from '@/ui/theme';

export default function Teammates() {
  const { state, me, act, confirm } = useStore();
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, '').replace(/^(880|0)/, '');
  const found = q.length < 2 ? [] : Object.values(state.users).filter((u) => u.id !== me.id && !state.teammates.includes(u.id)
    && (u.name.toLowerCase().includes(q) || (digits.length >= 4 && u.phone.includes(digits)))).slice(0, 6);

  return (
    <Screen title="Teammates and groups">
      <Field label="Add a teammate" value={query} onChangeText={setQuery} placeholder="Name or mobile number" autoCorrect={false} />
      {found.map((u) => (
        <Row key={u.id} left={<Initials name={u.name} />} title={u.name} sub={`${u.position}, ${u.area}`}
          right={<LinkText label="Add" onPress={() => { act((s) => toggleTeammate(s, u.id), `${u.name} is now a teammate.`); setQuery(''); }} />} />
      ))}
      {q.length >= 2 && found.length === 0 && <Muted style={{ marginTop: 10 }}>Nobody found. Try their mobile number.</Muted>}

      <H>Groups</H>
      {state.groups.map((g) => (
        <Row key={g.id} icon="account-group-outline" title={g.name} sub={g.memberIds.map((m) => state.users[m].name.split(' ')[0]).join(', ') || 'No members left'}
          right={<LinkText label="Delete" tint={color.muted} onPress={() => confirm({ title: `Delete ${g.name}?`, body: 'Your teammates stay saved.', yes: 'Delete group', onYes: () => { act((s) => ({ ...s, groups: s.groups.filter((x) => x.id !== g.id) })); } })} />} />
      ))}
      {state.groups.length === 0 && <Muted>A group lets you invite everyone in one tap, or enter a tournament as a team.</Muted>}

      <H>Your teammates</H>
      {state.teammates.map((id) => {
        const u = state.users[id];
        return <Row key={id} left={<Initials name={u.name} />} title={u.name} sub={`${u.position}, ${u.area}`} right={<LinkText label="Remove" tint={color.muted} onPress={() => { act((s) => toggleTeammate(s, id)); setPicked(picked.filter((x) => x !== id)); }} />} />;
      })}
      {state.teammates.length === 0 && <Empty title="No teammates yet" body="Search above, or add players from a game you’re in." />}

      {state.teammates.length > 0 && (
        <>
          <H>New group</H>
          <Chips>{state.teammates.map((id) => <Chip key={id} label={state.users[id].name} on={picked.includes(id)} onPress={() => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])} />)}</Chips>
          <Field label="Group name" value={name} onChangeText={setName} placeholder="Office team" />
          <Button style={{ marginTop: 16 }} label="Save group" disabled={!name.trim() || !picked.length}
            onPress={() => { if (act((s) => saveGroup(s, name, picked), 'Group saved.')) { setName(''); setPicked([]); } }} />
        </>
      )}
    </Screen>
  );
}
