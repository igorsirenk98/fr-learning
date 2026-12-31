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
