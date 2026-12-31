import type { Sentence, Token } from './types';

const NARROW_NBSP = '\u202f';

/** Что стоит между этим токеном и следующим. Перед ! ? : ; во французском узкий пробел. */
export function gapAfter(token: Token, next: Token | undefined): string {
  if (!next || token.glue_next) return '';
  return /^[!?:;»]$/.test(next.surface) || token.surface === '«' ? NARROW_NBSP : ' ';
}

export function sentenceText(s: Pick<Sentence, 'tokens'>): string {
  return s.tokens.map((t, i) => t.surface + gapAfter(t, s.tokens[i + 1])).join('');
}

/**
 * Что произносит кнопка с динамиком в карточке слова. Конструкция звучит целиком вместе с тем, что внутри (ne parle pas),
 * а m', j', n' вместе со следующим словом: отдельно их не произносят. То же правило в scripts/build_audio.py.
 */
export function spokenText(s: Pick<Sentence, 'tokens' | 'units'>, token: Token): string {
  const ids = s.units.find(u => u.token_ids.includes(token.token_id))?.token_ids ?? [token.token_id];
  const at = s.tokens.flatMap((t, i) => ids.includes(t.token_id) ? [i] : []);
  let last = at.at(-1)!;
  if (s.tokens[last]!.surface.endsWith("'") && s.tokens[last + 1]) last++;
  return sentenceText({ tokens: s.tokens.slice(at[0], last + 1) }).toLowerCase();
}
