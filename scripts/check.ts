import type { Exercise, Sentence } from '../src/content/types';
import { sentenceText, spokenText } from '../src/content/text';
import { audioHash, type ContentSet } from './content';

/** Возвращает список ошибок в учебных данных; пустой список означает, что всё в порядке. */
export function checkContent(c: ContentSet): string[] {
  const errors: string[] = [];
  const err = (where: string, what: string) => errors.push(`${where}: ${what}`);
  const lemmas = new Set<string>();
  const sources = new Set(c.sources.map(s => s.id));

  for (const l of c.lexicon) {
    if (lemmas.has(l.id)) err(l.id, 'повтор ID в словаре');
    lemmas.add(l.id);
    if (!l.translations_ru.length) err(l.id, 'нет перевода');
    if (!l.example_fr || !l.example_ru) err(l.id, 'нет примера');
    if (l.pos === 'noun' && !l.gender) err(l.id, 'у существительного не указан род');
    if (l.pos === 'verb' && !l.verb_group) err(l.id, 'у глагола не указана группа');
    for (const s of l.source_ids) if (!sources.has(s)) err(l.id, `неизвестный источник ${s}`);
  }
  for (const [id, a] of Object.entries(c.wordAudio)) {
    if (!lemmas.has(id)) err(`word-audio ${id}`, 'нет такого слова в словаре');
    if (!a.speaker || !a.license || !a.source_url) err(`word-audio ${id}`, 'нет автора, лицензии или ссылки');
    if (!c.fileExists(a.file)) err(`word-audio ${id}`, `нет файла ${a.file}`);
  }

  // Любое слово должно звучать и без французского голоса на устройстве.
  const recorded = new Set(c.lexicon.filter(l => c.wordAudio[l.id]).map(l => l.lemma.toLowerCase()));
  const voiced = (where: string, text: string) => {
    const path = c.formAudio[text];
    if (!path) { if (!recorded.has(text)) err(where, `нет озвучки для «${text}», запустите build_audio.py`); }
    else if (!c.fileExists(path)) err(where, `нет файла ${path}`);
    else if (c.audioManifest[path] !== audioHash('jessica', text)) err(where, `аудио ${path} устарело, переозвучьте`);
  };
  for (const l of c.lexicon) voiced(l.id, l.lemma.toLowerCase());

  const lessonIds = new Set(c.lessons.map(l => l.lesson.id));
  const listed = c.course.levels.flatMap(l => l.modules.flatMap(m => m.lesson_ids));
  for (const id of listed) if (!lessonIds.has(id)) err('course.json', `нет файла урока ${id}`);
  for (const id of lessonIds) if (!listed.includes(id)) err('course.json', `урок ${id} не добавлен в программу`);

  // ID заданий и предложений общие для всего курса: по ним хранится прогресс.
  const seen = new Set<string>();
  for (const { file, lesson } of c.lessons) {
    const L = lesson.id;
    if (file !== `${L}.json`) err(L, `имя файла ${file} не совпадает с ID`);
    const unique = (id: string) => {
      if (!id.startsWith(`${L}-`)) err(id, `ID должен начинаться с ${L}-`);
      if (seen.has(id)) err(id, 'повтор ID');
      seen.add(id);
    };
    const audio = (where: string, path: string | undefined, voice: string, text: string) => {
      if (!path) return err(where, 'не указано аудио');
      if (!c.fileExists(path)) return err(where, `нет файла ${path}`);
      if (c.audioManifest[path] !== audioHash(voice, text)) err(where, `аудио ${path} устарело, переозвучьте`);
    };

    const tokenIds = new Set<string>();
    const sentence = (s: Sentence) => {
      unique(s.id);
      const own = new Set<string>();
      for (const t of s.tokens) {
        if (tokenIds.has(t.token_id)) err(t.token_id, 'повтор token_id');
        tokenIds.add(t.token_id); own.add(t.token_id);
        for (const l of t.lemma_ids) if (!lemmas.has(l)) err(t.token_id, `нет слова ${l} в словаре`);
        if (t.lemma_ids.length && !t.gloss_ru) err(t.token_id, 'нет перевода в контексте');
      }
      const used = new Set<string>();
      for (const u of s.units) {
        for (const id of u.token_ids) {
          if (!own.has(id)) err(u.unit_id, `нет токена ${id} в предложении`);
          if (used.has(id)) err(u.unit_id, `токен ${id} уже входит в другую конструкцию`);
          used.add(id);
        }
        for (const l of u.lemma_ids) if (!lemmas.has(l)) err(u.unit_id, `нет слова ${l} в словаре`);
      }
      for (const t of s.tokens) if (t.gloss_ru) voiced(t.token_id, spokenText(s, t));
      if (!s.translation_ru) err(s.id, 'нет перевода');
      audio(s.id, s.audio, s.voice ?? 'jessica', sentenceText(s));
    };
    lesson.intro.sentences.forEach(sentence);
    lesson.listening.lines.forEach(sentence);
    lesson.intro.grammar.forEach(g => unique(g.id));
    for (const v of lesson.intro.vocabulary) {
      if (!lemmas.has(v.lemma_id)) err(`${L} лексика`, `нет слова ${v.lemma_id} в словаре`);
      audio(`${L} ${v.lemma_id}`, v.example_audio, 'jessica', v.example_fr);
    }

    const exercises = new Set<string>();
    for (const e of lesson.exercises) { unique(e.id); exercises.add(e.id); exercise(e, err); }
    const refs = [
      ...lesson.listening.exercise_ids, ...lesson.practice.exercise_ids,
      ...lesson.final_test.pools.flatMap(p => p.exercise_ids),
    ];
    for (const id of refs) if (!exercises.has(id)) err(L, `нет задания ${id}`);
    for (const id of exercises) if (!refs.includes(id)) err(id, 'задание нигде не используется');
    for (const p of lesson.final_test.pools)
      if (p.pick < 1 || p.pick > p.exercise_ids.length) err(L, `из банка нельзя взять ${p.pick} заданий`);
  }
  return errors;
}

function exercise(e: Exercise, err: (where: string, what: string) => void) {
  const { id } = e;
  const distinct = (xs: string[], what: string) => {
    if (new Set(xs).size !== xs.length) err(e.id, `повторяются ${what}`);
  };
  if (!(e.weight > 0)) err(e.id, 'вес должен быть больше нуля');
  if (!e.explanation_ru) err(e.id, 'нет объяснения');
  switch (e.type) {
    case 'choice':
      if (!e.options.some(o => o.id === e.answer)) err(e.id, 'ответа нет среди вариантов');
      distinct(e.options.map(o => o.id), 'ID вариантов');
      distinct(e.options.map(o => o.text), 'варианты');
      break;
    case 'true_false':
      if (typeof e.answer !== 'boolean') err(id, 'ответ должен быть true или false');
      break;
    case 'word_bank': {
      const gaps = [...e.text.matchAll(/\{(\w+)\}/g)].map(m => m[1]!);
      if (!gaps.length) err(e.id, 'нет пропусков');
      distinct(gaps, 'пропуски');
      distinct(e.bank.map(o => o.id), 'ID слов банка');
      distinct(Object.values(e.answer), 'слова в ответе');
      if (gaps.slice().sort().join() !== Object.keys(e.answer).sort().join()) err(e.id, 'ответы не совпадают с пропусками');
      for (const id of Object.values(e.answer)) if (!e.bank.some(o => o.id === id)) err(e.id, `слова ${id} нет в банке`);
      break;
    }
    case 'matching':
      if (e.pairs.length < 2) err(e.id, 'нужно хотя бы две пары');
      distinct(e.pairs.map(p => p.id), 'ID пар');
      distinct(e.pairs.map(p => p.left), 'левые части');
      distinct(e.pairs.map(p => p.right), 'правые части');
      break;
    default:
      err(id, 'неизвестный тип задания');
  }
}
