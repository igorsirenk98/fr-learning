/** Формат учебных данных. Описание для авторов уроков есть в README. */

export interface Token {
  token_id: string;
  surface: string;
  /** Пусто у знаков препинания и имён; несколько у слитных форм (au = à + le). */
  lemma_ids: string[];
  /** Перевод именно в этом контексте. */
  gloss_ru?: string;
  /** Число существительного в тексте. */
  number?: 'sg' | 'pl';
  /** Род, если он виден только из контекста: une collègue. */
  gender?: 'm' | 'f';
  /** Форма слова: «наст. время, je». */
  form_ru?: string;
  /** Пояснение к употреблению, например почему здесь de, а не une. */
  note_ru?: string;
  /** После токена нет пробела. */
  glue_next?: boolean;
}

export type UnitType =
  | 'reflexive' | 'negation' | 'compound_tense' | 'near_future' | 'passive' | 'expression';

/** Конструкция из нескольких токенов, не обязательно стоящих подряд. */
export interface Unit {
  unit_id: string;
  type: UnitType;
  token_ids: string[];
  lemma_ids: string[];
  gloss_ru: string;
  note_ru?: string;
}

export interface Sentence {
  id: string;
  translation_ru: string;
  tokens: Token[];
  units: Unit[];
  /** Сноска «Обратите внимание» под текстом. */
  note_ru?: string;
  audio?: string;
  voice?: Voice;
}

export type Voice = 'jessica' | 'pierre';
export interface DialogueLine extends Sentence { speaker: string }

export type GrammarBlock =
  | { type: 'text'; text_ru: string }
  /** Короткая заметка «Обратите внимание». */
  | { type: 'note'; text_ru: string }
  | { type: 'table'; rows: [string, string, string][] }
  | { type: 'examples'; items: { fr: string; ru: string }[] };

export interface VocabularyItem {
  lemma_id: string;
  example_fr: string;
  example_ru: string;
  example_audio?: string;
}

interface ExerciseBase {
  id: string;
  weight: number;
  explanation_ru: string;
}
export interface Option { id: string; text: string }

export interface ChoiceExercise extends ExerciseBase {
  type: 'choice'; prompt_ru: string; prompt_fr?: string; options: Option[]; answer: string;
}
export interface TrueFalseExercise extends ExerciseBase {
  type: 'true_false'; prompt_ru: string; answer: boolean;
}
export interface WordBankExercise extends ExerciseBase {
  type: 'word_bank'; text: string; text_ru: string; bank: Option[]; answer: Record<string, string>;
}
export interface MatchingExercise extends ExerciseBase {
  type: 'matching'; prompt_ru: string; pairs: { id: string; left: string; right: string }[];
}
export type Exercise =
  | ChoiceExercise | TrueFalseExercise | WordBankExercise | MatchingExercise;

export interface Lesson {
  schema_version: 1;
  id: string;
  title_ru: string;
  title_fr: string;
  intro: { sentences: Sentence[]; vocabulary: VocabularyItem[]; grammar: { id: string; title_ru: string; blocks: GrammarBlock[] }[] };
  listening: { title_ru: string; lines: DialogueLine[]; exercise_ids: string[] };
  exercises: Exercise[];
  practice: { exercise_ids: string[] };
  final_test: { pass_percent: number; pools: { exercise_ids: string[]; pick: number }[] };
}

export type Pos =
  | 'noun' | 'verb' | 'adj' | 'adv' | 'pron' | 'det' | 'prep' | 'conj' | 'intj' | 'num' | 'particle';

export interface Lemma {
  id: string;
  lemma: string;
  pos: Pos;
  gender?: 'm' | 'f';
  plural?: string;
  feminine?: string;
  verb_group?: 1 | 2 | 3;
  ipa?: string;
  translations_ru: string[];
  example_fr: string;
  example_ru: string;
  note_ru?: string;
  source_ids: string[];
  review_status: 'needs_review' | 'reviewed';
}

/** У ненаписанного урока нет id: он виден в программе, но не открывается. */
export interface PlannedLesson { id?: string; title_ru: string; topic_ru: string }
export interface CourseModule { id: string; title_ru: string; topic_ru: string; lessons: PlannedLesson[] }
export interface Course {
  schema_version: 2;
  levels: { id: string; title: string; modules: CourseModule[] }[];
}

export interface Source {
  id: string; name: string; author: string; license: string; license_url: string; url: string; use_ru: string;
}
