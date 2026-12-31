import '@fontsource-variable/rubik';
import '@fontsource/yeseva-one';
import './styles.css';
import './motion.css';
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import { lessons } from './content';
import { listProfiles, type Profile } from './db';
import { HomePage } from './pages/Home';
import { LessonPage } from './pages/Lesson';
import { MistakesPage, ProfilePage, SourcesPage, WordsPage } from './pages/Other';
import { ProfilesPage } from './pages/Profiles';
import { watchTheme } from './theme';
import { go, ProfileContext, useRoute } from './state';

const KEY = 'fr-learning-profile';

function App() {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [update, setUpdate] = useState<() => void>();
  const [failed, setFailed] = useState(false);
  const route = useRoute();

  // Профиль помнится до закрытия вкладки: при следующем входе приложение спросит снова.
  useEffect(() => {
    listProfiles().then(ps => { setProfile(ps.find(p => p.id === sessionStorage.getItem(KEY)) ?? null); setReady(true); }, () => setFailed(true));
    let sw: ServiceWorkerRegistration | undefined;
    const apply = registerSW({
      onNeedRefresh: () => setUpdate(() => () => {
        // Плагин сам не перезагружает страницу, открытую до установки Service Worker, поэтому делаем это здесь.
        const next = sw?.waiting;
        if (!next) { location.reload(); return; }
        next.addEventListener('statechange', () => { if (next.state === 'activated') location.reload(); });
        void apply();
      }),
      // Свёрнутое приложение не перезагружается, поэтому ищем обновление каждый раз, когда его открыли снова.
      onRegisteredSW: (_, r) => {
        sw = r;
        document.addEventListener('visibilitychange', () => { if (!document.hidden) r?.update().catch(() => undefined); });
      },
    });
  }, []);
  // Ставим обновление сами, но не посреди раздела урока: там пропали бы ответы. В разделе видна кнопка.
  const busy = route[0] === 'lesson' && !!route[2];
  useEffect(() => { if (!busy) update?.(); }, [busy, update]);
  const select = (p: Profile) => {
    sessionStorage.setItem(KEY, p.id); setProfile(p);
    void navigator.storage?.persist?.();
  };
  const leave = () => { sessionStorage.removeItem(KEY); setProfile(null); go('/'); };

  if (failed) return <main class="narrow"><h1>Не удалось открыть хранилище</h1><p>Приложению нужен доступ к IndexedDB, чтобы сохранять прогресс. Откройте его в обычном, не приватном окне.</p></main>;
  if (!ready) return null;
  const banner = update && <div class="update" role="status">Есть обновление. <button type="button" onClick={update}>Обновить</button></div>;
  const [page, id, section] = route;
  if (page === 'sources' && !profile) return <><p class="narrow"><a class="back" href="#/">← Назад</a></p><SourcesPage /></>;
  if (!profile) return <>{banner}<ProfilesPage onSelect={select} /><p class="foot"><a href="#/sources">Источники и лицензии</a></p></>;

  const lesson = page === 'lesson' && id ? lessons.get(id) : undefined;
  const link = (to: string, text: string, on: boolean) => <a href={`#/${to}`} aria-current={on ? 'page' : undefined}>{text}</a>;
  return <ProfileContext.Provider value={profile}>
    {banner}
    <nav aria-label="Разделы">
      {link('', 'Уроки', !page || page === 'lesson')}{link('words', 'Словарь', page === 'words')}
      {link('mistakes', 'Ошибки', page === 'mistakes')}{link('profile', profile.name, page === 'profile' || page === 'sources')}
    </nav>
    {lesson ? <LessonPage key={`${lesson.id}/${section}`} lesson={lesson} section={section} />
      : page === 'words' ? <WordsPage /> : page === 'mistakes' ? <MistakesPage /> : page === 'sources' ? <SourcesPage />
      : page === 'profile' ? <ProfilePage onSwitch={leave} onSelect={select} /> : <HomePage key={profile.id} />}
  </ProfileContext.Provider>;
}

watchTheme();
render(<App />, document.getElementById('app')!);
