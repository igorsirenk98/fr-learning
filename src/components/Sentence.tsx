import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { lexicon } from '../content';
import { gapAfter, sentenceText } from '../content/text';
import type { Lemma, Sentence, Token, Unit } from '../content/types';
import { hasWord, removeWord, saveWord } from '../db';
import { useProfile } from '../state';
import { Speak } from './ui';

const POS: Record<Lemma['pos'], string> = {
  noun: 'существительное', verb: 'глагол', adj: 'прилагательное', adv: 'наречие', pron: 'местоимение', det: 'определитель',
  prep: 'предлог', conj: 'союз', intj: 'междометие', num: 'числительное', particle: 'частица',
};
const UNIT: Record<Unit['type'], string> = {
  reflexive: 'возвратный глагол', negation: 'отрицание', compound_tense: 'составное время',
  near_future: 'ближайшее будущее', expression: 'устойчивое выражение',
};
const GENDER = { m: 'мужской род', f: 'женский род' };
const NUMBER = { sg: 'единственное число', pl: 'множественное число' };

export function lemmaFacts(l: Lemma, t?: Token): string {
  const facts = [POS[l.pos]];
  if (l.pos === 'noun') {
    // Étudiante в тексте женского рода, хотя словарная форма étudiant мужского.
    const feminine = t && l.feminine && t.surface.toLowerCase() === l.feminine;
    facts.push(GENDER[feminine ? 'f' : l.gender!]);
    if (t?.number) facts.push(NUMBER[t.number]);
  }
  if (l.pos === 'verb') facts.push(`инфинитив ${l.lemma}`, `${l.verb_group}-я группа`);
  return facts.join(', ');
}

interface Target { token: Token; unit: Unit | undefined; rect: DOMRect }

/** Предложение, в котором можно нажать любое слово. */
export function ClickableSentence({ sentence, lessonId }: { sentence: Sentence; lessonId: string }) {
  const [target, setTarget] = useState<Target>();
  const opener = useRef<HTMLElement | null>(null);
  const { tokens, units } = sentence;
  const unitOf = (t: Token) => units.find(u => u.token_ids.includes(t.token_id));

  const open = (t: Token, el: HTMLElement) => {
    opener.current = el;
    setTarget({ token: t, unit: unitOf(t), rect: el.getBoundingClientRect() });
  };
  const close = () => { setTarget(undefined); opener.current?.focus({ preventScroll: true }); };

  return <span lang="fr" class="fr">
    {tokens.map((t, i) => {
      const active = target && (target.token === t || target.unit?.token_ids.includes(t.token_id));
      return <span key={t.token_id}>
        {t.gloss_ru
          ? <button type="button" class={`word${active ? ' active' : ''}`} aria-haspopup="dialog" onClick={e => open(t, e.currentTarget)}>{t.surface}</button>
          : t.surface}
        {gapAfter(t, tokens[i + 1])}
      </span>;
    })}
    {target && <WordPopover key={target.token.token_id} target={target} sentence={sentence} lessonId={lessonId} onClose={close} />}
  </span>;
}

function WordPopover({ target, sentence, lessonId, onClose }: { target: Target; sentence: Sentence; lessonId: string; onClose: () => void }) {
  const { token, unit, rect } = target;
  const profile = useProfile();
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number }>();

  const parts = unit ? sentence.tokens.filter(t => unit.token_ids.includes(t.token_id)) : [token];
  const lemmas = (unit ? unit.lemma_ids : token.lemma_ids).map(id => lexicon.get(id)!);
  const main = lemmas.length === 1 ? lemmas[0] : undefined;
  const contraction = !unit && lemmas.length > 1;
  const title = parts.map((t, i) => t.surface + (i < parts.length - 1 ? gapAfter(t, parts[i + 1]) : '')).join('');
  // Транскрипция и запись относятся к словарной форме: у suis или étudiante они другие.
  const isLemma = title.toLowerCase() === main?.lemma;
  const translation = unit?.gloss_ru ?? token.gloss_ru!;
  const wordId = main?.id ?? (lemmas.length ? lemmas.map(l => l.id).join('+') : `text:${token.surface}`);

  const [saved, setSaved] = useState<boolean>();
  useEffect(() => { void hasWord(profile.id, wordId).then(setSaved); }, [profile.id, wordId]);
  const toggle = async () => {
    if (saved) await removeWord(profile.id, wordId);
    else await saveWord({
      profile_id: profile.id, word_id: wordId, word: main?.lemma ?? title, translation_ru: translation,
      context: sentenceText(sentence), context_ru: sentence.translation_ru, lesson_id: lessonId, lemma_ids: lemmas.map(l => l.id),
    });
    setSaved(!saved);
  };

  // На широком экране окно стоит у слова, на телефоне внизу (см. styles.css).
  useLayoutEffect(() => {
    const el = box.current!;
    const { width, height } = el.getBoundingClientRect();
    const below = rect.bottom + 8;
    setPlace({
      left: Math.max(12, Math.min(rect.left, innerWidth - width - 12)),
      top: below + height < innerHeight - 12 ? below : Math.max(12, rect.top - height - 8),
    });
    // Шторка на телефоне не должна закрывать само слово.
    const covered = rect.bottom + 24 - (innerHeight - height);
    if (innerWidth < 700 && covered > 0) scrollBy({ top: covered, behavior: 'smooth' });
    el.focus({ preventScroll: true });
    const outside = (e: PointerEvent) => { if (!el.contains(e.target as Node)) onClose(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const scrolled = () => { if (innerWidth >= 700) onClose(); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    addEventListener('scroll', scrolled, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key);
      removeEventListener('scroll', scrolled);
    };
  }, []);

  return <div ref={box} class="popover" role="dialog" aria-label={`Слово ${title}`} tabIndex={-1} lang="ru"
    style={place && { '--x': `${place.left}px`, '--y': `${place.top}px` }}>
    <div class="popover-head">
      <strong lang="fr">{title}</strong>
      {main?.ipa && isLemma && <span class="muted">[{main.ipa}]</span>}
      <Speak lemmaId={isLemma ? main?.id : undefined} text={title} />
      <button type="button" class="icon close" aria-label="Закрыть" onClick={onClose}>×</button>
    </div>
    <p class="translation">{translation}</p>
    {unit && <p class="muted">{UNIT[unit.type]}</p>}
    {contraction && <p class="muted">слитная форма: <span lang="fr">{title} = {lemmas.map(l => l.lemma).join(' + ')}</span></p>}
    {unit?.note_ru && <p>{unit.note_ru}</p>}
    {(unit || contraction) && <ul class="parts">
      {(unit ? parts : lemmas).map(p => {
        const t = 'surface' in p ? p : undefined;
        const l = t ? lexicon.get(t.lemma_ids[0]!)! : p as Lemma;
        return <li><b lang="fr">{t?.surface ?? l.lemma}</b> {t?.gloss_ru ?? l.translations_ru[0]}
          <small>{t && t.surface !== l.lemma && l.pos !== 'verb' && <><span lang="fr">{l.lemma}</span>, </>}{lemmaFacts(l, t)}{t?.form_ru && `, ${t.form_ru}`}</small></li>;
      })}
    </ul>}
    {!main && lemmas.length > 0 && <p class="example"><span lang="fr">{sentenceText(sentence)}</span><br />{sentence.translation_ru}</p>}
    {main && <>
      {!isLemma && <p class="muted">Словарная форма: <span lang="fr">{main.lemma}</span>{main.ipa && ` [${main.ipa}]`}</p>}
      <p class="muted">{lemmaFacts(main, unit ? undefined : token)}{!unit && token.form_ru && `, ${token.form_ru}`}</p>
      {(token.note_ru ?? main.note_ru) && <p>{token.note_ru ?? main.note_ru}</p>}
      <p class="example"><span lang="fr">{main.example_fr}</span><br />{main.example_ru}</p>
    </>}
    {saved !== undefined && <button type="button" class={saved ? '' : 'primary'} onClick={toggle}>{saved ? 'Убрать из словаря' : 'Добавить в словарь'}</button>}
  </div>;
}
