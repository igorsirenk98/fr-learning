import { useState } from 'preact/hooks';
import { ImportButton } from './Profiles';
import { Empty, Speak } from '../components/ui';
import { findExercise, lessons, lexicon, sources, wordAudio } from '../content';
import { deleteProfile, exportProfile, listMistakes, listWords, removeWord, type Profile } from '../db';
import { ExerciseView } from '../exercises/ExerciseView';
import { play } from '../motion';
import { useLoad, useProfile } from '../state';
import { ThemeSwitch } from '../components/ThemeSwitch';

export function WordsPage() {
  const profile = useProfile();
  const [words, reload] = useLoad(() => listWords(profile.id), [profile.id]);
  if (!words) return null;
  // Строка схлопывается, и только потом исчезает из списка.
  const remove = async (row: HTMLElement, id: string) => {
    await removeWord(profile.id, id);
    row.style.overflow = 'hidden';
    await play(row, [{ height: `${row.offsetHeight}px` }, { opacity: 0, offset: .4 }, { height: 0, paddingBlock: 0, opacity: 0 }], 280, 'ease-in-out');
    reload();
  };
  return <main><h1>Мой словарь</h1>
    {!words.length && <Empty>Здесь появятся слова, которые вы добавите. Откройте введение к уроку и нажмите на слово в тексте.</Empty>}
    <ul class="vocabulary">{words.map(w => <li key={w.word_id}>
      <Speak lemmaId={w.lemma_ids.length === 1 ? w.lemma_ids[0] : undefined} text={w.word} />
      <div><p><b lang="fr">{w.word}</b> {w.translation_ru}</p>
        <p class="example"><span><span lang="fr">{w.context}</span><br /><span class="muted">{w.context_ru}</span></span></p>
        <p class="muted small"><a href={`#/lesson/${w.lesson_id}`}>{lessons.get(w.lesson_id)?.title_ru ?? w.lesson_id}</a></p></div>
      <button type="button" class="icon" aria-label={`Убрать ${w.word} из словаря`} onClick={e => void remove(e.currentTarget.closest('li')!, w.word_id)}>×</button>
    </li>)}</ul>
  </main>;
}

export function MistakesPage() {
  const profile = useProfile();
  const [mistakes] = useLoad(() => listMistakes(profile.id), [profile.id]);
  if (!mistakes) return null;
  // Задание могли убрать из урока при обновлении: запись остаётся, но показать её нельзя.
  const known = mistakes.flatMap(m => { const f = findExercise(m.exercise_id); return f ? [{ m, ...f }] : []; })
    .sort((a, b) => b.m.last_failed_at.localeCompare(a.m.last_failed_at));
  return <main><h1>Мои ошибки</h1>
    {known.length ? <p class="muted">Ошибка уйдёт из списка, когда вы ответите на это задание правильно.</p>
      : <Empty>Ошибок нет. Они появятся здесь после аудирования, практики или теста.</Empty>}
    {known.map(({ m, exercise, lesson }) => <div key={m.exercise_id}>
      <ExerciseView exercise={exercise} response={m.last_response} revealed onChange={() => undefined} />
      <p class="muted small"><a href={`#/lesson/${lesson.id}`}>{lesson.title_ru}</a>, ошибок: {m.fail_count}, последняя {new Date(m.last_failed_at).toLocaleDateString('ru')}</p>
    </div>)}
  </main>;
}

export function SourcesPage() {
  return <main><h1>Источники</h1>
    <ul class="sources">{sources.map(s => <li key={s.id}>
      <h3><a href={s.url} target="_blank" rel="noreferrer">{s.name}</a></h3><p>{s.author}</p><p>{s.use_ru}</p>
      <p class="muted">Лицензия: <a href={s.license_url} target="_blank" rel="noreferrer">{s.license}</a></p></li>)}</ul>
    <p>Словарные данные и озвучка на этом сайте распространяются на условиях CC BY-SA 4.0.</p>
    <h2>Записи слов Lingua Libre</h2>
    <table><thead><tr><th>Слово</th><th>Диктор</th><th>Лицензия</th></tr></thead><tbody>{Object.entries(wordAudio).map(([id, a]) =>
      <tr key={id}><td lang="fr"><a href={a.source_url} target="_blank" rel="noreferrer">{lexicon.get(id)?.lemma ?? id}</a></td><td>{a.speaker}</td>
        <td>{a.license_url ? <a href={a.license_url} target="_blank" rel="noreferrer">{a.license}</a> : a.license}</td></tr>)}</tbody></table>
  </main>;
}

export function ProfilePage({ onSwitch, onSelect }: { onSwitch: () => void; onSelect: (p: Profile) => void }) {
  const profile = useProfile();
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState('');
  const save = async () => {
    const backup = await exportProfile(profile.id);
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `fr-learning-${profile.name.replace(/[^\p{L}\p{N}]+/gu, '-')}-${backup.exported_at.slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMessage('Файл с прогрессом сохранён в загрузки.');
  };
  return <main class="narrow"><h1>{profile.name}</h1>
    <div class="theme-row"><h2>Тёмная тема</h2><ThemeSwitch /></div>
    <section><h2>Перенос прогресса</h2>
      <p>Прогресс хранится только в этом браузере. Сохраняйте файл время от времени: с ним можно продолжить на другом устройстве.</p>
      <div class="row"><button type="button" class="primary" onClick={() => void save()}>Экспорт в файл</button>
        <ImportButton onDone={p => { setMessage(`Прогресс профиля «${p.name}» загружен.`); onSelect(p); }} /></div>
      {message && <p role="status">{message}</p>}
    </section>
    <section><h2>Профиль</h2>
      <div class="row"><button type="button" onClick={onSwitch}>Сменить профиль</button>
        <button type="button" class="danger" onClick={() => setAsking(true)}>Удалить профиль</button></div>
      {asking && <div class="confirm" role="alertdialog" aria-label="Удаление профиля">
        <p>Удалить «{profile.name}» вместе с прогрессом и словарём? Восстановить их можно будет только из файла экспорта.</p>
        <div class="row"><button type="button" class="danger" onClick={() => void deleteProfile(profile.id).then(onSwitch)}>Удалить</button>
          <button type="button" onClick={() => setAsking(false)}>Отмена</button></div></div>}
    </section>
    <p><a href="#/sources">Источники и лицензии</a></p>
  </main>;
}
