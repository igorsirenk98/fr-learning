import { useMemo, useRef, useState } from 'preact/hooks';
import type { Exercise, MatchingExercise, Option, WordBankExercise } from '../content/types';
import { fraction, gapRight, type Response } from './score';
import { shuffle } from './shuffle';

interface Props<E = Exercise> {
  exercise: E;
  response: Response | undefined;
  onChange: (r: Response) => void;
  /** Показать правильные ответы и объяснение; менять ответ уже нельзя. */
  revealed: boolean;
}
const mark = (revealed: boolean, chosen: boolean, right: boolean) =>
  !revealed ? (chosen ? ' chosen' : '') : right ? ' right' : chosen ? ' wrong' : '';

export function ExerciseView(p: Props) {
  const { exercise: e, response, onChange, revealed } = p;
  const f = fraction(e, response);
  // Проверили сейчас или показали уже проверенное (разбор, «Мои ошибки»): во втором случае ничего не прыгает.
  const before = useRef(revealed).current;
  return <section class={`exercise${!revealed ? ' open' : before ? '' : ' live'}`} data-id={e.id}>
    {e.type === 'choice' && <>
      <h3>{e.prompt_ru}</h3>
      {e.prompt_fr && <p class="prompt fr" lang="fr">{e.prompt_fr.replace(/_+/, '……')}</p>}
      <Choices options={e.options} answer={e.answer} {...p} />
    </>}
    {e.type === 'true_false' && <>
      <h3>Верно или неверно?</h3>
      <p class="prompt">{e.prompt_ru}</p>
      <div class="options two">{[true, false].map(v =>
        <button type="button" aria-pressed={response === v} disabled={revealed}
          class={`option${mark(revealed, response === v, v === e.answer)}`} onClick={() => onChange(v)}>{v ? 'Верно' : 'Неверно'}</button>)}
      </div>
    </>}
    {e.type === 'word_bank' && <WordBank {...p} exercise={e} />}
    {e.type === 'matching' && <Matching {...p} exercise={e} />}
    {revealed && <div class={`feedback ${f === 1 ? 'good' : 'bad'}`} role="status">
      <strong>{f === 1 ? 'Верно' : f > 0 ? 'Есть ошибки' : 'Ошибка'}</strong> {e.explanation_ru.replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»')}
    </div>}
  </section>;
}

function Choices({ options, answer, response, onChange, revealed }: Props<unknown> & { options: Option[]; answer: string }) {
  const order = useMemo(() => shuffle(options), [options]);
  return <div class="options">{order.map(o =>
    <button type="button" key={o.id} aria-pressed={response === o.id} disabled={revealed}
      class={`option${mark(revealed, response === o.id, o.id === answer)}`} onClick={() => onChange(o.id)}>{o.text}</button>)}
  </div>;
}

function WordBank({ exercise: e, response, onChange, revealed }: Props<WordBankExercise>) {
  const filled = (response ?? {}) as Record<string, string>;
  const bank = useMemo(() => shuffle(e.bank), [e]);
  const gaps = Object.keys(e.answer);
  const [active, setActive] = useState<string>();
  const current = active && !filled[active] ? active : gaps.find(g => !filled[g]);
  const word = (id: string | undefined) => e.bank.find(o => o.id === id)?.text;

  const clear = (g: string) => { const { [g]: _, ...rest } = filled; onChange(rest); setActive(g); };
  return <>
    <h3>Вставьте слова из банка</h3>
    <p class="muted">{e.text_ru}</p>
    <p class="prompt fr" lang="fr">{e.text.split(/(\{\w+\})/).map(part => {
      const g = /^\{(\w+)\}$/.exec(part)?.[1];
      if (!g) return part;
      const right = gapRight(e, g, filled[g]);
      return <span key={g}>
        <button type="button" disabled={revealed} aria-label={filled[g] ? `Убрать слово ${word(filled[g])}` : `Пропуск ${g}`}
          class={`gap${filled[g] ? '' : ' blank'}${!revealed && current === g ? ' current' : ''}${revealed ? (right ? ' right' : ' wrong') : ''}`}
          onClick={() => filled[g] ? clear(g) : setActive(g)}>{word(filled[g]) ?? '\u00a0'}</button>
        {revealed && !right && <b class="correction">{word(e.answer[g])}</b>}
      </span>;
    })}</p>
    {!revealed && <div class="bank" lang="fr">{bank.map(o => {
      const used = Object.values(filled).includes(o.id);
      return <button type="button" key={o.id} class="option" disabled={used || !current}
        onClick={() => { onChange({ ...filled, [current!]: o.id }); setActive(undefined); }}>{o.text}</button>;
    })}</div>}
  </>;
}

function Matching({ exercise: e, response, onChange, revealed }: Props<MatchingExercise>) {
  const links = (response ?? {}) as Record<string, string>;
  const left = useMemo(() => shuffle(e.pairs), [e]);
  const right = useMemo(() => shuffle(e.pairs), [e]);
  const [picked, setPicked] = useState<{ side: 'l' | 'r'; id: string }>();
  const leftOf = (r: string) => Object.keys(links).find(l => links[l] === r);
  const number = (l: string | undefined) => l && links[l] ? left.findIndex(p => p.id === l) + 1 : undefined;

  const tap = (side: 'l' | 'r', id: string) => {
    const linked = side === 'l' ? (links[id] ? id : undefined) : leftOf(id);
    if (linked) { const { [linked]: _, ...rest } = links; onChange(rest); setPicked({ side, id }); return; }
    if (picked && picked.side !== side) {
      onChange({ ...links, ...(side === 'l' ? { [id]: picked.id } : { [picked.id]: id }) });
      setPicked(undefined);
    } else setPicked(picked?.id === id && picked.side === side ? undefined : { side, id });
  };
  const cell = (side: 'l' | 'r', id: string, text: string) => {
    const l = side === 'l' ? id : leftOf(id);
    const state = revealed && l ? (links[l] === l ? ' right' : ' wrong') : picked?.side === side && picked.id === id ? ' chosen' : l && links[l] ? ' linked' : '';
    return <button type="button" key={id} disabled={revealed} class={`option${state}`} aria-pressed={picked?.side === side && picked.id === id} onClick={() => tap(side, id)}>
      <span>{text}</span>{number(l) && <span class="badge" aria-label={`пара ${number(l)}`}>{number(l)}</span>}
    </button>;
  };
  const wrong = e.pairs.filter(p => links[p.id] !== p.id);
  return <>
    <h3>{e.prompt_ru}</h3>
    {!revealed && <p class="muted">Нажмите слово слева, затем пару справа. Повторное нажатие разрывает пару.</p>}
    <div class="match"><div>{left.map(p => cell('l', p.id, p.left))}</div><div>{right.map(p => cell('r', p.id, p.right))}</div></div>
    {revealed && wrong.length > 0 && <ul class="corrections">{wrong.map(p => <li><b>{p.left}</b> → {p.right}</li>)}</ul>}
  </>;
}
