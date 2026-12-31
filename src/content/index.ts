import courseJson from '../../content/course.json';
import formAudioJson from '../../content/form-audio.json';
import lexiconJson from '../../content/lexicon.json';
import sourcesJson from '../../content/sources.json';
import wordAudioJson from '../../content/word-audio.json';
import type { Course, Exercise, Lemma, Lesson, Source, WordAudio } from './types';

// Данные проверяет scripts/validate.ts перед каждой сборкой, поэтому здесь достаточно приведения типов.
export const course = courseJson as Course;
export const sources = sourcesJson as Source[];
export const wordAudio = wordAudioJson as Record<string, WordAudio>;
/** Озвучка Piper для форм и слов без записи Lingua Libre: текст строчными буквами → файл. */
export const formAudio = formAudioJson as Record<string, string>;
export const lexicon = new Map((lexiconJson as Lemma[]).map(l => [l.id, l]));

const files = import.meta.glob<Lesson>('../../content/lessons/*.json', { eager: true, import: 'default' });
export const lessons = new Map(Object.values(files).map(l => [l.id, l]));

const exerciseIndex = new Map<string, { lesson: Lesson; exercise: Exercise }>();
for (const lesson of lessons.values())
  for (const exercise of lesson.exercises) exerciseIndex.set(exercise.id, { lesson, exercise });
export const findExercise = (id: string) => exerciseIndex.get(id);

export function exercisesByIds(lesson: Lesson, ids: string[]): Exercise[] {
  return ids.map(id => {
    const e = lesson.exercises.find(x => x.id === id);
    if (!e) throw new Error(`Нет задания ${id}`);
    return e;
  });
}
