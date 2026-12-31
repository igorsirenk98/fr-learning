import { spokenText } from '../src/content/text';
import { describe, expect, it } from 'vitest';
import { checkContent } from '../scripts/check';
import { loadContent } from '../scripts/content';
import { sentenceText } from '../src/content/text';

const fresh = () => structuredClone({ ...loadContent(), fileExists: undefined }) as unknown as ReturnType<typeof loadContent>;
const check = (change: (c: ReturnType<typeof loadContent>) => void) => {
  const c = fresh();
  c.fileExists = () => true;
  change(c);
  return checkContent(c).join('\n');
};

describe('учебные данные', () => {
  it('проходят проверку', () => expect(checkContent(loadContent())).toEqual([]));
  it('повтор ID задания замечен', () =>
    expect(check(c => { c.lessons[0]!.lesson.exercises[1]!.id = c.lessons[0]!.lesson.exercises[0]!.id; })).toContain('повтор ID'));
  it('ссылка на неизвестное слово замечена', () =>
    expect(check(c => { c.lessons[0]!.lesson.intro.sentences[0]!.tokens[0]!.lemma_ids = ['нет']; })).toContain('нет слова'));
  it('задание без правильного ответа замечено', () =>
    expect(check(c => { const e = c.lessons[0]!.lesson.exercises.find(x => x.type === 'choice')!; (e as { answer: string }).answer = 'z'; })).toContain('ответа нет'));
  it('устаревшее аудио замечено', () =>
    expect(check(c => { c.lessons[0]!.lesson.intro.sentences[0]!.tokens[0]!.surface = 'Salut'; })).toContain('устарело'));
  it('отсутствующий файл замечен', () => expect(check(c => { c.fileExists = () => false; })).toContain('нет файла'));
  it('пробелы ставятся по французским правилам', () =>
    expect(sentenceText(loadContent().lessons[0]!.lesson.intro.sentences[0]!)).toBe("Bonjour\u202f! Je m'appelle Anna."));
});

describe('что звучит по кнопке в карточке слова', () => {
  const { sentences } = loadContent().lessons.find(l => l.lesson.id === 'a1-m1-l1')!.lesson.intro;
  const said = (surface: string) => {
    const s = sentences.find(x => x.tokens.some(t => t.surface === surface))!;
    return spokenText(s, s.tokens.find(t => t.surface === surface)!);
  };
  it('одно слово звучит само', () => expect(said('suis')).toBe('suis'));
  it('конструкция звучит целиком', () => expect(said('appelle')).toBe("m'appelle"));
  it('отрицание звучит вместе с глаголом', () => expect(said('pas')).toMatch(/^(ne |n').+ pas$/));
  it("j' звучит со следующим словом", () => expect(said("j'")).toMatch(/^j'.+/));
});
