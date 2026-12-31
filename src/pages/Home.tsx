import { Sign } from '../components/ui';
import { course, lessonOrder, lessons } from '../content';
import type { CourseModule } from '../content/types';
import { listAttempts } from '../db';
import { useLoad, useProfile } from '../state';

const plural = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'урок' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'урока' : 'уроков'}`;

export function HomePage() {
  const profile = useProfile();
  const [attempts] = useLoad(() => listAttempts(profile.id), [profile.id]);
  if (!attempts) return null;
  const test = (id: string) => attempts.find(a => a.lesson_id === id && a.section === 'test');
  const started = (id: string) => attempts.some(a => a.lesson_id === id);
  const next = lessonOrder.find(id => !test(id)?.passed_at);
  let n = 0;

  const module = (m: CourseModule, number: number) => {
    const ready = m.lessons.filter(l => l.id);
    const done = ready.filter(l => test(l.id!)?.passed_at).length;
    return <li key={m.id}><details class={ready.length ? 'module' : 'module soon'} open={m.lessons.some(l => l.id && l.id === next)}>
      <summary><span class="number">{number}</span><span class="about"><b>{m.title_ru}</b><span class="muted">{m.topic_ru}</span></span>
        <span class="status small">{ready.length ? `${done} из ${m.lessons.length}` : plural(m.lessons.length)}</span></summary>
      <ol class="lessons">{m.lessons.map(l => {
        const about = <span class="about"><b>{l.title_ru}</b><span class="muted small">{l.topic_ru}</span></span>;
        if (!l.id) return <li key={l.title_ru}><span class="lesson">{about}<span class="muted small">скоро</span></span></li>;
        const t = test(l.id);
        return <li key={l.id} class={l.id === next ? 'next' : ''}><a class="lesson" href={`#/lesson/${l.id}`}>{about}
          <span class="status small">{t?.passed_at ? `пройден, ${t.percent}%` : started(l.id) ? 'начат' : 'открыть'}</span></a></li>;
      })}</ol></details></li>;
  };

  return <main>
    <Sign title="Французский" sub="De A1 à B1" />
    {next && <a class="button primary big" href={`#/lesson/${next}`}>{started(next) ? 'Продолжить' : 'Начать'}: {lessons.get(next)!.title_ru}</a>}
    {course.levels.map(level => <section key={level.id}>
      <h2>{level.title} <span class="muted small">{plural(level.modules.reduce((sum, m) => sum + m.lessons.length, 0))}</span></h2>
      <ol class="modules">{level.modules.map(m => module(m, ++n))}</ol>
    </section>)}
  </main>;
}
