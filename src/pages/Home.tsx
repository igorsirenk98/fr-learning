import { Sign } from '../components/ui';
import { course, lessons } from '../content';
import { listAttempts } from '../db';
import { useLoad, useProfile } from '../state';

export function HomePage() {
  const profile = useProfile();
  const [attempts] = useLoad(() => listAttempts(profile.id), [profile.id]);
  if (!attempts) return null;
  let n = 0;
  return <main>
    <Sign title="Французский" sub="De A1 à B1" />
    {course.levels.map(level => <section key={level.id}>
      <h2>{level.title}</h2>
      <ol class="modules">{level.modules.map(m => {
        n++;
        const ready = m.lesson_ids.length > 0;
        return <li key={m.id} class={ready ? 'module' : 'module soon'}>
          <span class="number">{n}</span>
          <div><h3>{m.title_ru}</h3><p class="muted">{m.topic_ru}</p>
            {m.lesson_ids.map(id => {
              const own = attempts.filter(a => a.lesson_id === id);
              const test = own.find(a => a.section === 'test');
              return <a class="button primary" href={`#/lesson/${id}`} key={id}>
                {test?.passed_at ? `Урок пройден, ${test.percent}%` : own.length ? 'Продолжить урок' : 'Начать урок'}
                <span class="sr">: {lessons.get(id)!.title_ru}</span></a>;
            })}
          </div>
          {!ready && <span class="muted small">позже</span>}
        </li>;
      })}</ol>
    </section>)}
  </main>;
}
