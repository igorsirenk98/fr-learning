import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { preload, stop } from '../audio';
import { ClickableSentence, lemmaFacts } from '../components/Sentence';
import { Coaster, Percent, PlayAll, Sign, Speak } from '../components/ui';
import { exercisesByIds, lexicon, nextLesson } from '../content';
import { sentenceText } from '../content/text';
import type { Exercise, GrammarBlock, Lesson, Sentence } from '../content/types';
import { listAttempts, saveAttempt, type Section } from '../db';
import { ExerciseView } from '../exercises/ExerciseView';
import { fraction, isComplete, percent, type Responses } from '../exercises/score';
import { drawTest } from '../exercises/shuffle';
import { confetti } from '../motion';
import { lessonAudio, saveAudio } from '../offline';
import { go, useLoad, useProfile } from '../state';

const SECTIONS: { id: Section; title: string; hint: string }[] = [
  { id: 'intro', title: 'Введение', hint: 'Текст, слова и грамматика. Без оценок.' },
  { id: 'listening', title: 'Аудирование', hint: 'Послушайте диалог и ответьте на вопросы.' },
  { id: 'practice', title: 'Практика', hint: 'После каждого задания сразу видно объяснение.' },
  { id: 'test', title: 'Итоговый тест', hint: 'Вопросы берутся из банка, пересдавать можно сколько угодно.' },
];

/** Сохраняет попытку. Ошибкой считается любое задание, выполненное не полностью. */
function useSave(lesson: Lesson, section: Section) {
  const profile = useProfile();
  const [error, setError] = useState(false);
  const save = (exercises: Exercise[], responses: Responses, passed = false) => saveAttempt({
    profile_id: profile.id, lesson_id: lesson.id, section,
    percent: exercises.length ? percent(exercises, responses) : null, responses,
    wrong_ids: exercises.filter(e => fraction(e, responses[e.id]) < 1).map(e => e.id),
  }, passed).then(() => setError(false), () => setError(true));
  return { save, notice: error && <p class="error" role="alert">Результат не сохранился: браузер не дал доступ к хранилищу. Проверьте, не включён ли приватный режим.</p> };
}

export function LessonPage({ lesson, section }: { lesson: Lesson; section: string | undefined }) {
  useEffect(() => stop, [section]);
  // Открытый урок целиком работает без интернета.
  useEffect(() => {
    let left = false;
    void saveAudio(lessonAudio(lesson), undefined, () => left);
    return () => { left = true; };
  }, [lesson]);
  const current = SECTIONS.find(s => s.id === section);
  if (!current) return <Overview lesson={lesson} />;
  const View = { intro: Intro, listening: Listening, practice: Practice, test: Test }[current.id];
  return <main>
    <a class="back" href={`#/lesson/${lesson.id}`}>← {lesson.title_ru}</a>
    <h1>{current.title}</h1>
    <View lesson={lesson} />
  </main>;
}

function Overview({ lesson }: { lesson: Lesson }) {
  const profile = useProfile();
  const [attempts] = useLoad(() => listAttempts(profile.id), [profile.id]);
  if (!attempts) return null;
  const has = (s: Section) => attempts.find(a => a.lesson_id === lesson.id && a.section === s);
  const next = SECTIONS.find(s => s.id === 'test' ? !has('test')?.passed_at : !has(s.id));
  const done = SECTIONS.length - SECTIONS.filter(s => s.id === 'test' ? !has('test')?.passed_at : !has(s.id)).length;
  return <main>
    <a class="back" href="#/">← Программа</a>
    <Sign title={lesson.title_ru} sub={lesson.title_fr}><Coaster value={`${done} из ${SECTIONS.length}`} note="пройдено" /></Sign>
    <ol class="steps">{SECTIONS.map(s => {
      const a = attempts.find(x => x.lesson_id === lesson.id && x.section === s.id);
      return <li key={s.id} class={next?.id === s.id ? 'next' : a ? 'done' : ''}><a href={`#/lesson/${lesson.id}/${s.id}`}>
        <span><b>{s.title}</b><span class="muted">{s.hint}</span></span>
        <span class="status">{!a ? '' : a.percent === null ? 'прочитано' : `${a.percent}%${s.id === 'test' ? a.passed_at ? ', сдан' : ', не сдан' : ''}`}</span>
      </a></li>;
    })}</ol>
    {next && <a class="button primary big" href={`#/lesson/${lesson.id}/${next.id}`}>{done ? 'Продолжить' : 'Начать'}: {next.title.toLowerCase()}</a>}
  </main>;
}

function Block({ block }: { block: GrammarBlock }) {
  if (block.type === 'text') return <p>{block.text_ru}</p>;
  if (block.type === 'note') return <p class="note"><b>Обратите внимание.</b> {block.text_ru}</p>;
  if (block.type === 'table') return <table class={block.rows.some(r => r[0].length > 11 || r[0].length + r[1].length + r[2].length > 38) ? 'stack' : ''}><tbody>{block.rows.map(([p, f, ru]) =>
    <tr key={p}><td lang="fr">{p}</td><td lang="fr"><b>{f}</b></td><td class="muted">{ru}</td></tr>)}</tbody></table>;
  return <ul class="examples">{block.items.map(x => <li key={x.fr}><span lang="fr">{x.fr}</span><span class="muted">{x.ru}</span></li>)}</ul>;
}

/** Номер сноски у предложения; сами пояснения стоят под текстом. */
const noteNumber = (all: Sentence[], s: Sentence) => s.note_ru && all.filter(x => x.note_ru).indexOf(s) + 1;
const NoteMark = ({ all, of }: { all: Sentence[]; of: Sentence }) => {
  const n = noteNumber(all, of);
  return n ? <sup class="mark" aria-label={`сноска ${n}`}>{n}</sup> : null;
};
function Notes({ of }: { of: Sentence[] }) {
  const notes = of.filter(s => s.note_ru);
  return notes.length ? <aside class="notes"><h3>Обратите внимание</h3><ol>{notes.map(s => <li key={s.id}>{s.note_ru}</li>)}</ol></aside> : null;
}

function Intro({ lesson }: { lesson: Lesson }) {
  const { sentences, vocabulary, grammar } = lesson.intro;
  const [playing, setPlaying] = useState(-1);
  const [translated, setTranslated] = useState(false);
  const { save, notice } = useSave(lesson, 'intro');
  useEffect(() => preload(sentences.map(s => s.audio)), [lesson]);
  return <>
    <section>
      <h2>Текст</h2>
      <p class="muted">Нажмите на любое слово, чтобы увидеть перевод.</p>
      <PlayAll files={sentences.map(s => s.audio!)} onStep={setPlaying} />
      <div class="reading">{sentences.map((s, i) => <p key={s.id} class={playing === i ? 'playing' : ''}>
        <ClickableSentence sentence={s} lessonId={lesson.id} /><NoteMark all={sentences} of={s} />
        {translated && <span class="muted">{s.translation_ru}</span>}
      </p>)}</div>
      <button type="button" onClick={() => setTranslated(!translated)}>{translated ? 'Скрыть перевод' : 'Показать перевод'}</button>
      <Notes of={sentences} />
    </section>
    <section>
      <h2>Слова урока</h2>
      <ul class="vocabulary">{vocabulary.map(v => {
        const l = lexicon.get(v.lemma_id)!;
        return <li key={v.lemma_id}>
          <Speak text={l.lemma} />
          <div><p><b lang="fr">{l.lemma}</b>{l.feminine && l.feminine !== l.lemma && <span lang="fr">, {l.feminine}</span>} {l.translations_ru.join(', ')}</p>
            {(l.pos === 'noun' || l.pos === 'verb') && <p class="muted small">{lemmaFacts(l)}</p>}
            {l.note_ru && <p class="small word-note">{l.note_ru}</p>}
            <p class="example"><Speak file={v.example_audio} text={v.example_fr} /><span><span lang="fr">{v.example_fr}</span><br /><span class="muted">{v.example_ru}</span></span></p></div>
        </li>;
      })}</ul>
    </section>
    <section>
      <h2>Грамматика</h2>
      {grammar.map(g => <details key={g.id} open><summary>{g.title_ru}</summary>{g.blocks.map((b, i) => <Block key={i} block={b} />)}</details>)}
    </section>
    {notice}
    <button type="button" class="primary big" onClick={() => void save([], {}).then(() => go(`/lesson/${lesson.id}/listening`))}>Дальше: аудирование</button>
  </>;
}

function Listening({ lesson }: { lesson: Lesson }) {
  const { lines, exercise_ids, title_ru } = lesson.listening;
  const [round, setRound] = useState(0);
  const exercises = useMemo(() => exercisesByIds(lesson, exercise_ids), [lesson]);
  const [responses, setResponses] = useState<Responses>({});
  const [done, setDone] = useState(false);
  const [playing, setPlaying] = useState(-1);
  const { save, notice } = useSave(lesson, 'listening');
  const result = useRef<HTMLHeadingElement>(null);
  useEffect(() => preload(lines.map(l => l.audio)), [lesson]);
  useEffect(() => { if (done) { result.current?.focus({ preventScroll: true }); result.current?.scrollIntoView({ block: 'start' }); } }, [done]);
  const left = exercises.filter(e => !isComplete(e, responses[e.id])).length;
  return <>
    <section>
      <h2>{title_ru}</h2>
      {!done && <p class="muted">Текст диалога откроется после ответов.</p>}
      <PlayAll key={round} files={lines.map(l => l.audio!)} onStep={setPlaying} />
      {!done && <p class="muted" aria-live="polite">{playing >= 0 ? `Реплика ${playing + 1} из ${lines.length}: ${lines[playing]!.speaker}` : `Реплик: ${lines.length}`}</p>}
      {done && <>
        <h2 ref={result} tabIndex={-1}>Результат: {percent(exercises, responses)}%</h2>
        <div class="reading dialogue">{lines.map((l, i) => <p key={l.id} class={playing === i ? 'playing' : ''}>
          <b class="speaker">{l.speaker}</b><Speak file={l.audio} text={sentenceText(l)} />
          <span><ClickableSentence sentence={l} lessonId={lesson.id} /><NoteMark all={lines} of={l} /><span class="muted">{l.translation_ru}</span></span>
        </p>)}</div>
        <Notes of={lines} /></>}
    </section>
    {exercises.map(e => <ExerciseView key={`${round}${e.id}`} exercise={e} response={responses[e.id]} revealed={done}
      onChange={r => setResponses(x => ({ ...x, [e.id]: r }))} />)}
    {notice}
    {!done
      ? <><button type="button" class="primary big" disabled={left > 0} onClick={() => { stop(); setDone(true); void save(exercises, responses); }}>Проверить</button>
          {left > 0 && <p class="muted">Осталось ответить: {left}</p>}</>
      : <div class="row"><a class="button primary big" href={`#/lesson/${lesson.id}/practice`}>Дальше: практика</a>
          <button type="button" class="big" onClick={() => { stop(); setPlaying(-1); setDone(false); setResponses({}); setRound(round + 1); scrollTo(0, 0); }}>Пройти ещё раз</button></div>}
  </>;
}

const Progress = ({ at, of }: { at: number; of: number }) =>
  <div class="progress"><div class="bar" role="progressbar" aria-label="Пройдено" aria-valuemin={0} aria-valuemax={of} aria-valuenow={at}><span style={{ transform: `scaleX(${at / of})` }} /></div><span>{Math.min(at + 1, of)} из {of}</span></div>;

function Practice({ lesson }: { lesson: Lesson }) {
  const exercises = useMemo(() => exercisesByIds(lesson, lesson.practice.exercise_ids), [lesson]);
  const [step, setStep] = useState(0);
  const [responses, setResponses] = useState<Responses>({});
  const [checked, setChecked] = useState(false);
  const { save, notice } = useSave(lesson, 'practice');
  const e = exercises[step];
  if (!e) return <Result exercises={exercises} responses={responses} notice={notice}>
    <a class="button primary big" href={`#/lesson/${lesson.id}/test`}>Дальше: итоговый тест</a>
    <button type="button" class="big" onClick={() => { setStep(0); setResponses({}); }}>Пройти ещё раз</button>
  </Result>;
  const next = () => {
    setChecked(false); setStep(step + 1); scrollTo(0, 0);
    if (step + 1 === exercises.length) void save(exercises, responses);
  };
  return <>
    <Progress at={step} of={exercises.length} />
    <ExerciseView key={e.id} exercise={e} response={responses[e.id]} revealed={checked} onChange={r => setResponses(x => ({ ...x, [e.id]: r }))} />
    {checked
      ? <button key="next" type="button" class="primary big" onClick={next}>{step + 1 === exercises.length ? 'Показать результат' : 'Дальше'}</button>
      : <button key="check" type="button" class="primary big" disabled={!isComplete(e, responses[e.id])} onClick={() => setChecked(true)}>Проверить</button>}
  </>;
}

function Test({ lesson }: { lesson: Lesson }) {
  const { pools, pass_percent } = lesson.final_test;
  const draw = () => exercisesByIds(lesson, drawTest(pools));
  const [exercises, setExercises] = useState(draw);
  const [step, setStep] = useState(-1);
  const [responses, setResponses] = useState<Responses>({});
  const { save, notice } = useSave(lesson, 'test');
  const e = exercises[step];
  const restart = () => { setExercises(draw()); setResponses({}); setStep(0); scrollTo(0, 0); };
  if (step < 0) return <section>
    <p>Вопросов: {exercises.length}. Чтобы сдать, нужно набрать {pass_percent}%. Ответы и объяснения появятся в конце.</p>
    <p class="muted">Задания «Верно или неверно» дают вдвое меньше баллов.</p>
    <button type="button" class="primary big" onClick={() => setStep(0)}>Начать тест</button>
  </section>;
  if (!e) {
    const passed = percent(exercises, responses) >= pass_percent;
    const following = nextLesson(lesson.id);
    return <Result exercises={exercises} responses={responses} notice={notice} party={passed}
      verdict={passed ? 'Тест сдан.' : `Пока не сдан: нужно ${pass_percent}%. Посмотрите объяснения и попробуйте ещё раз.`}>
      {passed && following && <a class="button primary big" href={`#/lesson/${following.id}`}>Следующий урок: {following.title_ru}</a>}
      <button type="button" class={passed ? 'big' : 'primary big'} onClick={restart}>Пересдать</button>
      <a class="button big" href={`#/lesson/${lesson.id}`}>К уроку</a>
    </Result>;
  }
  const next = () => {
    setStep(step + 1); scrollTo(0, 0);
    if (step + 1 === exercises.length) void save(exercises, responses, percent(exercises, responses) >= pass_percent);
  };
  return <>
    <Progress at={step} of={exercises.length} />
    <ExerciseView key={e.id} exercise={e} response={responses[e.id]} revealed={false} onChange={r => setResponses(x => ({ ...x, [e.id]: r }))} />
    <button type="button" class="primary big" disabled={!isComplete(e, responses[e.id])} onClick={next}>{step + 1 === exercises.length ? 'Завершить тест' : 'Дальше'}</button>
  </>;
}

function Result({ exercises, responses, verdict, notice, party, children }: {
  exercises: Exercise[]; responses: Responses; verdict?: string; party?: boolean; notice: preact.ComponentChildren; children: preact.ComponentChildren;
}) {
  const wrong = exercises.filter(e => fraction(e, responses[e.id]) < 1);
  const score = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!party && wrong.length) return;
    // Конфетти вылетает, когда процент досчитался.
    const t = setTimeout(() => confetti(score.current?.querySelector('.coaster'), 48), 900);
    return () => clearTimeout(t);
  }, []);
  return <>
    <section ref={score} class="score" role="status"><Percent value={percent(exercises, responses)} />
      <div>{verdict && <p>{verdict}</p>}
      <p class="muted">Без ошибок: {exercises.length - wrong.length} из {exercises.length}</p></div></section>
    {notice}
    <div class="row">{children}</div>
    {wrong.length > 0 && <><h2>Разбор ошибок</h2>
      {wrong.map(e => <ExerciseView key={e.id} exercise={e} response={responses[e.id]} revealed onChange={() => undefined} />)}</>}
  </>;
}
