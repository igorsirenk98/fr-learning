import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { playFiles, pronounce, stop, type Position } from '../audio';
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
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState<Position>();
  const [rate, setRate] = useState(1);
  const [error, setError] = useState('');
  const start = (speed: number, from?: Position) => {
    setError(''); setRate(speed); setPlaying(true); setPaused(undefined);
    playFiles(files, {
      rate: speed, ...(from && { from }),
      onStep: i => { if (i < 0) setPlaying(false); onStep?.(i); },
      onInterrupt: at => { setPlaying(false); setPaused(at); },
    }).catch(() => { setPlaying(false); setError('Не удалось включить аудио. Проверьте связь и попробуйте снова.'); });
  };
  return <div class="row">
    {playing
      ? <button key="pause" type="button" class="primary" onClick={stop}><span class="bars" aria-hidden="true"><i /><i /><i /></span>Пауза</button>
      : paused
        ? <><button key="resume" type="button" class="primary" onClick={() => start(rate, paused)}>Продолжить</button>
            <button key="again" type="button" onClick={() => start(rate)}>Сначала</button></>
        : <><button key="play" type="button" class="primary" onClick={() => start(1)}>Слушать</button>
            <button key="slow" type="button" onClick={() => start(0.8)}>Медленнее</button></>}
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
