import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Response, Responses } from '../exercises/score';

export type Section = 'intro' | 'listening' | 'practice' | 'test';
export interface Profile { id: string; name: string; created_at: string }

/** Последняя попытка раздела урока. */
export interface Attempt {
  profile_id: string; lesson_id: string; section: Section;
  finished_at: string; percent: number | null;
  responses: Responses; wrong_ids: string[];
  /** Когда тест сдан впервые. Неудачная пересдача это не отменяет. */
  passed_at?: string;
}
/** Ошибка хранится по ID задания. Даты нужны для будущего повторения через 1, 3, 7, 14 и 30 дней. */
export interface Mistake {
  profile_id: string; exercise_id: string; lesson_id: string;
  first_failed_at: string; last_failed_at: string; fail_count: number;
  last_response: Response; resolved_at?: string;
}
export interface SavedWord {
  profile_id: string; word_id: string; word: string; translation_ru: string;
  context: string; context_ru: string; lesson_id: string; lemma_ids: string[]; added_at: string;
}

interface Schema extends DBSchema {
  profiles: { key: string; value: Profile };
  attempts: { key: [string, string, string]; value: Attempt; indexes: { profile: string } };
  mistakes: { key: [string, string]; value: Mistake; indexes: { profile: string } };
  words: { key: [string, string]; value: SavedWord; indexes: { profile: string } };
}
const DATA = ['attempts', 'mistakes', 'words'] as const;
const ALL = ['profiles', ...DATA] as const;

let connection: Promise<IDBPDatabase<Schema>> | undefined;
const db = () => connection ??= openDB<Schema>('fr-learning', 1, {
  upgrade(d) {
    d.createObjectStore('profiles', { keyPath: 'id' });
    d.createObjectStore('attempts', { keyPath: ['profile_id', 'lesson_id', 'section'] }).createIndex('profile', 'profile_id');
    d.createObjectStore('mistakes', { keyPath: ['profile_id', 'exercise_id'] }).createIndex('profile', 'profile_id');
    d.createObjectStore('words', { keyPath: ['profile_id', 'word_id'] }).createIndex('profile', 'profile_id');
  },
});

const now = () => new Date().toISOString();

export const listProfiles = async () =>
  (await (await db()).getAll('profiles')).sort((a, b) => a.created_at.localeCompare(b.created_at));

export async function createProfile(name: string): Promise<Profile> {
  const p = { id: crypto.randomUUID(), name: name.trim(), created_at: now() };
  await (await db()).put('profiles', p);
  return p;
}

export async function deleteProfile(id: string) {
  const tx = (await db()).transaction(ALL, 'readwrite');
  await tx.objectStore('profiles').delete(id);
  for (const s of DATA)
    for (const key of await tx.objectStore(s).index('profile').getAllKeys(id)) await tx.objectStore(s).delete(key as never);
  await tx.done;
}

export const listAttempts = async (profile: string) => (await db()).getAllFromIndex('attempts', 'profile', profile);
export const listMistakes = async (profile: string) =>
  (await (await db()).getAllFromIndex('mistakes', 'profile', profile)).filter(m => !m.resolved_at);
export const listWords = async (profile: string) =>
  (await (await db()).getAllFromIndex('words', 'profile', profile)).sort((a, b) => b.added_at.localeCompare(a.added_at));
export const saveWord = async (w: Omit<SavedWord, 'added_at'>) => { await (await db()).put('words', { ...w, added_at: now() }); };
export const removeWord = async (profile: string, word: string) => (await db()).delete('words', [profile, word]);
export const hasWord = async (profile: string, word: string) => !!(await (await db()).getKey('words', [profile, word]));

/** Сохраняет последнюю попытку и обновляет список ошибок одной транзакцией. */
export async function saveAttempt(
  a: Pick<Attempt, 'profile_id' | 'lesson_id' | 'section' | 'percent' | 'responses' | 'wrong_ids'>, passed = false,
) {
  const at = now();
  const tx = (await db()).transaction(['attempts', 'mistakes'], 'readwrite');
  const previous = await tx.objectStore('attempts').get([a.profile_id, a.lesson_id, a.section]);
  const passed_at = previous?.passed_at ?? (passed ? at : undefined);
  await tx.objectStore('attempts').put({ ...a, finished_at: at, ...(passed_at && { passed_at }) });
  const mistakes = tx.objectStore('mistakes');
  for (const [id, response] of Object.entries(a.responses)) {
    const old = await mistakes.get([a.profile_id, id]);
    if (a.wrong_ids.includes(id)) {
      await mistakes.put({
        profile_id: a.profile_id, exercise_id: id, lesson_id: a.lesson_id,
        first_failed_at: old?.first_failed_at ?? at, last_failed_at: at,
        fail_count: (old?.fail_count ?? 0) + 1, last_response: response,
      });
    } else if (old && !old.resolved_at) await mistakes.put({ ...old, resolved_at: at });
  }
  await tx.done;
}

export interface Backup {
  app: 'fr-learning'; format_version: 1; exported_at: string;
  profile: Profile; attempts: Attempt[]; mistakes: Mistake[]; words: SavedWord[];
}

export async function exportProfile(id: string): Promise<Backup> {
  const d = await db();
  const profile = await d.get('profiles', id);
  if (!profile) throw new Error('Профиль не найден');
  const [attempts, mistakes, words] = await Promise.all([
    d.getAllFromIndex('attempts', 'profile', id), d.getAllFromIndex('mistakes', 'profile', id), d.getAllFromIndex('words', 'profile', id),
  ]);
  return { app: 'fr-learning', format_version: 1, exported_at: now(), profile, attempts, mistakes, words };
}

export function parseBackup(text: string): Backup {
  let b: Partial<Backup>;
  try { b = JSON.parse(text) as Partial<Backup>; } catch { throw new Error('Это не файл прогресса: не удалось прочитать содержимое.'); }
  if (b?.app !== 'fr-learning') throw new Error('Это файл другого приложения.');
  if (b.format_version !== 1) throw new Error('Файл создан более новой версией. Обновите приложение и повторите импорт.');
  const id = b.profile?.id;
  const str = (x: unknown) => typeof x === 'string' && x !== '';
  const rows = (x: unknown, keys: string[]) => Array.isArray(x) && x.every((r: Record<string, unknown> | null) =>
    r !== null && typeof r === 'object' && r.profile_id === id && keys.every(k => str(r[k])));
  const object = (x: unknown) => typeof x === 'object' && x !== null && !Array.isArray(x);
  const ok = str(id) && str(b.profile?.name) && str(b.profile?.created_at)
    && rows(b.attempts, ['lesson_id', 'section', 'finished_at']) && b.attempts!.every(a => object(a.responses) && Array.isArray(a.wrong_ids))
    && rows(b.mistakes, ['exercise_id', 'lesson_id', 'last_failed_at'])
    && rows(b.words, ['word_id', 'word', 'context', 'lesson_id', 'added_at']) && b.words!.every(w => Array.isArray(w.lemma_ids));
  if (!ok) throw new Error('Файл прогресса повреждён. Экспортируйте его заново.');
  return b as Backup;
}

/** Заменяет профиль целиком. Всё происходит в одной транзакции: при сбое старый прогресс остаётся. */
export async function importBackup(b: Backup) {
  const tx = (await db()).transaction(ALL, 'readwrite');
  for (const s of DATA)
    for (const key of await tx.objectStore(s).index('profile').getAllKeys(b.profile.id)) await tx.objectStore(s).delete(key as never);
  await tx.objectStore('profiles').put(b.profile);
  for (const a of b.attempts) await tx.objectStore('attempts').put(a);
  for (const m of b.mistakes) await tx.objectStore('mistakes').put(m);
  for (const w of b.words) await tx.objectStore('words').put(w);
  await tx.done;
}
