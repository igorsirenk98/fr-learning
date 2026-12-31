import { wordFile } from './audio';
import { lexicon } from './content';
import { spokenText } from './content/text';
import type { Lesson } from './content/types';

/** Вся озвучка урока: фразы, примеры и отдельные слова. */
export function lessonAudio(lesson: Lesson): string[] {
  const { sentences, vocabulary } = lesson.intro;
  const all = [...sentences, ...lesson.listening.lines];
  const files = [
    ...all.map(s => s.audio), ...vocabulary.map(v => v.example_audio),
    ...vocabulary.map(v => wordFile(lexicon.get(v.lemma_id)!.lemma)),
    ...all.flatMap(s => s.tokens.filter(t => t.gloss_ru).map(t => wordFile(spokenText(s, t)))),
  ];
  return [...new Set(files.filter(f => f !== undefined))];
}

/** Загружает файлы, которых ещё нет в кэше; сохраняет их Service Worker. Возвращает число неудач. */
export async function saveAudio(files: string[], onProgress?: (done: number) => void, stopped = () => false): Promise<number> {
  let done = 0, failed = 0, at = 0;
  const worker = async () => {
    while (at < files.length && !stopped()) {
      const url = import.meta.env.BASE_URL + files[at++]!;
      try {
        if (!('caches' in window && await caches.match(url)) && !(await fetch(url)).ok) failed++;
      } catch { failed++; }
      onProgress?.(++done);
    }
  };
  await Promise.all([1, 2, 3, 4].map(worker));
  return failed;
}
