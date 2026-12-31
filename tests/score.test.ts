import { describe, expect, it } from 'vitest';
import type { Exercise } from '../src/content/types';
import { fraction, isComplete, percent } from '../src/exercises/score';
import { drawTest, shuffle } from '../src/exercises/shuffle';

const base = { weight: 1, explanation_ru: '' };
const choice: Exercise = { ...base, id: 'c', type: 'choice', prompt_ru: '', options: [{ id: 'a', text: '1' }, { id: 'b', text: '2' }], answer: 'a' };
const tf: Exercise = { ...base, weight: 0.5, id: 't', type: 'true_false', prompt_ru: '', answer: false };
const bank: Exercise = { ...base, id: 'w', type: 'word_bank', text: '{1} {2}', text_ru: '', bank: [{ id: 'a', text: 'x' }, { id: 'b', text: 'y' }], answer: { 1: 'a', 2: 'b' } };
const match: Exercise = { ...base, id: 'm', type: 'matching', prompt_ru: '', pairs: [{ id: 'p1', left: '1', right: 'a' }, { id: 'p2', left: '2', right: 'b' }] };

describe('оценка', () => {
  it('ответ false засчитывается как ответ', () => {
    expect(fraction(tf, false)).toBe(1);
    expect(isComplete(tf, false)).toBe(true);
    expect(fraction(tf, undefined)).toBe(0);
  });
  it('одинаковые слова в банке взаимозаменяемы', () => {
    const twins: Exercise = { ...base, id: 'w2', type: 'word_bank', text: '{1} {2}', text_ru: '', bank: [{ id: 'a', text: 'x' }, { id: 'b', text: 'x' }, { id: 'c', text: 'y' }], answer: { 1: 'a', 2: 'b' } };
    expect(fraction(twins, { 1: 'b', 2: 'a' })).toBe(1);
    expect(fraction(twins, { 1: 'b', 2: 'c' })).toBe(0.5);
  });
  it('части задания засчитываются отдельно', () => {
    expect(fraction(bank, { 1: 'a', 2: 'a' })).toBe(0.5);
    expect(fraction(match, { p1: 'p1', p2: 'p2' })).toBe(1);
    expect(isComplete(match, { p1: 'p1' })).toBe(false);
  });
  it('True/False весит меньше', () => {
    expect(percent([choice, tf], { c: 'a', t: true })).toBe(66);
    expect(percent([choice, tf], { c: 'b', t: false })).toBe(33);
    expect(percent([choice, tf, bank, match], { c: 'a', t: false, w: { 1: 'a', 2: 'b' }, m: { p1: 'p1', p2: 'p2' } })).toBe(100);
  });
});
describe('перемешивание', () => {
  it('ничего не теряет', () => expect(shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]));
  it('берёт из каждого банка нужное число', () => {
    const ids = drawTest([{ exercise_ids: ['a', 'b', 'c'], pick: 2 }, { exercise_ids: ['x', 'y'], pick: 1 }]);
    expect(new Set(ids).size).toBe(3);
    expect(ids.filter(i => 'abc'.includes(i))).toHaveLength(2);
  });
});
