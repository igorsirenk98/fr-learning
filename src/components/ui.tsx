import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { playFiles, pronounce, stop } from '../audio';
import { play as animate, useCountUp } from '../motion';

export function SpeakerIcon() {
  return <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />
  </svg>;
}

/** Кнопка произношения: файл предложения или отдельное слово. */
export function Speak({ file, lemmaId, text }: { file?: string | undefined; lemmaId?: string | undefined; text: string }) {
  const play = (e: MouseEvent) => {
    e.stopPropagation();
    // Волны у динамика расходятся.
    const waves = (e.currentTarget as Element).querySelector('path:last-child');
    void animate(waves, [{ opacity: 1 }, { opacity: .1, offset: .3 }, { opacity: 1, offset: .5 }, { opacity: .1, offset: .7 }, { opacity: 1 }], 900);
    if (file) playFiles([file]).catch(() => pronounce(undefined, text));
    else void pronounce(lemmaId, text);
  };
  return <button type="button" class="icon" aria-label={`Послушать: ${text}`} onClick={play}><SpeakerIcon /></button>;
}

export function PlayAll({ files, onStep }: { files: string[]; onStep?: (i: number) => void }) {
  const [step, setStep] = useState(-1);
  const [error, setError] = useState('');
  const start = (rate: number) => {
    setError('');
    playFiles(files, i => { setStep(i); onStep?.(i); }, rate).catch(() => setError('Не удалось включить аудио. Проверьте связь и попробуйте снова.'));
  };
  const halt = () => { stop(); setStep(-1); onStep?.(-1); };
  return <div class="row">
    {step >= 0
      ? <button type="button" class="primary" onClick={halt}><span class="bars" aria-hidden="true"><i /><i /><i /></span>Остановить</button>
      : <><button type="button" class="primary" onClick={() => start(1)}>Слушать</button>
          <button type="button" onClick={() => start(0.8)}>Медленнее</button></>}
    {error && <span class="error" role="alert">{error}</span>}
  </div>;
}

/** Кружок с прогрессом или результатом, как подставка под чашку. */
export function Coaster({ value, note }: { value: string; note?: string }) {
  return <div class="coaster"><b>{value}</b>{note && <span>{note}</span>}</div>;
}

/** Подставка с процентом, который набегает от нуля. Программа чтения с экрана слышит сразу итог. */
export function Percent({ value }: { value: number }) {
  const shown = useCountUp(value);
  return <div class="coaster"><b><span class="sr">{value}%</span><span aria-hidden="true">{shown}%</span></b></div>;
}

/** Вывеска кафе под полосатым навесом. */
export function Sign({ title, sub, children }: { title: string; sub?: string; children?: ComponentChildren }) {
  return <header class="sign"><div class="awning" aria-hidden="true" />
    <div class="sign-text"><div><h1>{title}</h1>{sub && <p lang="fr">{sub}</p>}</div>{children}</div></header>;
}

export const Empty = ({ children }: { children: ComponentChildren }) => <p class="empty">{children}</p>;
