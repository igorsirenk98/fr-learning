import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import * as db from '../src/db';

const attempt = (profile_id: string, wrong: boolean) => ({
  profile_id, lesson_id: 'l1', section: 'test' as const, percent: wrong ? 50 : 100,
  responses: { q1: 'a', q2: false }, wrong_ids: wrong ? ['q2'] : [],
});

it('прогресс профилей не смешивается', async () => {
  const [a, b] = [await db.createProfile('А'), await db.createProfile('Б')];
  await db.saveAttempt(attempt(a.id, true));
  expect(await db.listMistakes(a.id)).toHaveLength(1);
  expect(await db.listMistakes(b.id)).toHaveLength(0);
  expect(await db.listAttempts(b.id)).toHaveLength(0);
  await db.deleteProfile(a.id);
  expect(await db.listAttempts(a.id)).toHaveLength(0);
  expect((await db.listProfiles()).map(p => p.id)).toEqual([b.id]);
});

it('хранится последняя попытка, сдача не теряется, исправленная ошибка уходит из списка', async () => {
  const p = await db.createProfile('В');
  await db.saveAttempt(attempt(p.id, false), true);
  await db.saveAttempt(attempt(p.id, true));
  let [last] = await db.listAttempts(p.id);
  expect(last!.percent).toBe(50);
  expect(last!.passed_at).toBeTruthy();
  await db.saveAttempt(attempt(p.id, true));
  expect((await db.listMistakes(p.id))[0]!.fail_count).toBe(2);
  await db.saveAttempt(attempt(p.id, false), true);
  expect(await db.listMistakes(p.id)).toHaveLength(0);
});

it('экспорт и импорт восстанавливают профиль', async () => {
  const p = await db.createProfile('Г');
  await db.saveAttempt(attempt(p.id, true));
  await db.saveWord({ profile_id: p.id, word_id: 'ami-noun', word: 'ami', translation_ru: 'друг', context: 'Mon ami.', context_ru: '', lesson_id: 'l1', lemma_ids: ['ami-noun'] });
  const text = JSON.stringify(await db.exportProfile(p.id));
  await db.saveWord({ profile_id: p.id, word_id: 'an-noun', word: 'an', translation_ru: 'год', context: '', context_ru: '', lesson_id: 'l1', lemma_ids: [] });
  await db.importBackup(db.parseBackup(text));
  const { exported_at: _1, ...after } = await db.exportProfile(p.id);
  const { exported_at: _2, ...before } = JSON.parse(text);
  expect(after).toEqual(before);
});

it('чужой и повреждённый файл отклоняются', async () => {
  const good = await db.exportProfile((await db.createProfile('Д')).id);
  expect(() => db.parseBackup('не json')).toThrow('не удалось');
  expect(() => db.parseBackup('null')).toThrow();
  expect(() => db.parseBackup('{"app":"x"}')).toThrow('другого');
  expect(() => db.parseBackup(JSON.stringify({ ...good, format_version: 2 }))).toThrow('более новой');
  expect(() => db.parseBackup(JSON.stringify({ ...good, attempts: [{ profile_id: 'чужой' }] }))).toThrow('повреждён');
});
