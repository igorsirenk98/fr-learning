import { checkContent } from './check';
import { loadContent } from './content';

const content = loadContent();
const errors = checkContent(content);
if (errors.length) {
  console.error(`Ошибок в учебных данных: ${errors.length}`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
const n = content.lessons.reduce((s, l) => s + l.lesson.exercises.length, 0);
console.log(`Данные в порядке: уроков ${content.lessons.length}, заданий ${n}, слов ${content.lexicon.length}`);
