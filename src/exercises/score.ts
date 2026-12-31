import type { Exercise, WordBankExercise } from '../content/types';

/** Ответ ученика: вариант, true/false или соответствие «пропуск → слово», «левая часть → правая». */
export type Response = string | boolean | Record<string, string>;

/** Сравнивает сами слова: в банке бывает два одинаковых, и подходит любое. */
export function gapRight(e: WordBankExercise, gap: string, id: string | undefined): boolean {
  const text = (x: string | undefined) => e.bank.find(o => o.id === x)?.text;
  return id !== undefined && text(id) === text(e.answer[gap]);
}

/** Доля правильного от 0 до 1. В заданиях с несколькими частями засчитывается каждая часть. */
export function fraction(e: Exercise, r: Response | undefined): number {
  if (r === undefined) return 0;
  switch (e.type) {
    case 'choice':
    case 'true_false':
      return r === e.answer ? 1 : 0;
    case 'word_bank': {
      const gaps = Object.keys(e.answer);
      return gaps.filter(g => gapRight(e, g, (r as Record<string, string>)[g])).length / gaps.length;
    }
    case 'matching':
      return e.pairs.filter(p => (r as Record<string, string>)[p.id] === p.id).length / e.pairs.length;
  }
}

export function isComplete(e: Exercise, r: Response | undefined): boolean {
  if (r === undefined) return false;
  if (e.type === 'word_bank') return Object.keys(e.answer).every(g => (r as Record<string, string>)[g]);
  if (e.type === 'matching') return e.pairs.every(p => (r as Record<string, string>)[p.id]);
  return true;
}

export type Responses = Record<string, Response>;

/** Взвешенный процент. Вниз, чтобы 79,9 % не превращались в сдачу при пороге 80 %. */
export function percent(exercises: Exercise[], responses: Responses): number {
  const total = exercises.reduce((s, e) => s + e.weight, 0);
  const got = exercises.reduce((s, e) => s + e.weight * fraction(e, responses[e.id]), 0);
  return total ? Math.floor((got / total) * 100 + 1e-9) : 0;
}
