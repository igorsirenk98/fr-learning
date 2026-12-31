/** Печатает слова, которые ещё не проверил человек. После проверки поставьте review_status: "reviewed". */
import { loadContent } from './content';

const list = loadContent().lexicon.filter(l => l.review_status === 'needs_review');
console.log(`Ждут проверки: ${list.length}\n`);
for (const l of list)
  console.log(`${l.lemma} (${l.pos}${l.gender ? ', ' + l.gender : ''}): ${l.translations_ru.join('; ')}\n    ${l.example_fr} | ${l.example_ru}`);
