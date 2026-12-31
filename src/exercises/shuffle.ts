export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Случайный набор вопросов: из каждого банка берётся указанное число заданий. */
export function drawTest(pools: { exercise_ids: string[]; pick: number }[], random?: () => number): string[] {
  return shuffle(pools.flatMap(p => shuffle(p.exercise_ids, random).slice(0, p.pick)), random);
}
