import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import type { Course, Lemma, Lesson, Source, WordAudio } from '../src/content/types';

export const root = join(import.meta.dirname, '..');
const json = <T>(p: string): T => JSON.parse(readFileSync(join(root, p), 'utf8')) as T;

export interface ContentSet {
  course: Course;
  lexicon: Lemma[];
  sources: Source[];
  wordAudio: Record<string, WordAudio>;
  /** слово или форма строчными буквами → MP3 */
  formAudio: Record<string, string>;
  lessons: { file: string; lesson: Lesson }[];
  /** путь к MP3 → хеш текста и голоса, из которых он сделан */
  audioManifest: Record<string, string>;
  fileExists: (publicPath: string) => boolean;
}

export function loadContent(): ContentSet {
  return {
    course: json('content/course.json'),
    lexicon: json('content/lexicon.json'),
    sources: json('content/sources.json'),
    wordAudio: json('content/word-audio.json'),
    formAudio: json('content/form-audio.json'),
    audioManifest: json('content/audio-manifest.json'),
    lessons: readdirSync(join(root, 'content/lessons')).filter(f => f.endsWith('.json'))
      .map(file => ({ file, lesson: json<Lesson>(`content/lessons/${file}`) })),
    fileExists: p => existsSync(join(root, 'public', p)),
  };
}

export const audioHash = (voice: string, text: string) =>
  createHash('sha256').update(`${voice}|${text}`).digest('hex').slice(0, 16);
