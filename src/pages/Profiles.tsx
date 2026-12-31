import { useRef, useState } from 'preact/hooks';
import { createProfile, importBackup, listProfiles, parseBackup, type Backup, type Profile } from '../db';
import { Sign } from '../components/ui';
import { useLoad } from '../state';

/** Импорт файла прогресса. Если такой профиль уже есть, сначала спрашивает подтверждение. */
export function ImportButton({ onDone }: { onDone: (p: Profile) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<Backup>();
  const apply = async (b: Backup) => {
    try { await importBackup(b); setPending(undefined); onDone(b.profile); }
    catch { setError('Не удалось сохранить прогресс. Прежние данные не изменились.'); }
  };
  const read = async (file: File | undefined) => {
    setError(''); setPending(undefined);
    if (!file) return;
    try {
      const b = parseBackup(await file.text());
      if ((await listProfiles()).some(p => p.id === b.profile.id)) setPending(b);
      else await apply(b);
    } catch (e) { setError((e as Error).message); }
    if (input.current) input.current.value = '';
  };
  return <>
    <input ref={input} type="file" accept=".json,application/json" hidden onChange={e => void read(e.currentTarget.files?.[0])} />
    <button type="button" onClick={() => input.current!.click()}>Импорт из файла</button>
    {error && <p class="error" role="alert">{error}</p>}
    {pending && <div class="confirm" role="alertdialog" aria-label="Замена прогресса">
      <p>Профиль «{pending.profile.name}» уже есть на этом устройстве. Заменить его прогресс данными из файла от {new Date(pending.exported_at).toLocaleString('ru')}?</p>
      <div class="row"><button type="button" class="danger" onClick={() => void apply(pending)}>Заменить</button>
        <button type="button" onClick={() => setPending(undefined)}>Отмена</button></div>
    </div>}
  </>;
}

export function ProfilesPage({ onSelect }: { onSelect: (p: Profile) => void }) {
  const [profiles] = useLoad(listProfiles, []);
  const [name, setName] = useState('');
  if (!profiles) return null;
  return <main class="narrow">
    <Sign title="Bonjour !" /><h2>Кто занимается?</h2>
    {profiles.length > 0 && <div class="profiles">{profiles.map(p =>
      <button type="button" class="profile" key={p.id} onClick={() => onSelect(p)}>{p.name}</button>)}</div>}
    <form onSubmit={e => { e.preventDefault(); if (name.trim()) void createProfile(name).then(onSelect); }}>
      <label>Новый профиль<input value={name} maxLength={30} placeholder="Имя" autocomplete="off" onInput={e => setName(e.currentTarget.value)} /></label>
      <button class="primary" disabled={!name.trim()}>Создать</button>
    </form>
    <section><p class="muted">Занимались на другом устройстве? Перенесите прогресс.</p><ImportButton onDone={onSelect} /></section>
  </main>;
}
