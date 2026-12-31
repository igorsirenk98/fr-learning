import { useEffect, useState } from 'preact/hooks';

/** Анимации, которым мало CSS. Остальные лежат в motion.css. Все они выключены, если на устройстве включено «уменьшить движение». */
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => reduced.matches || document.hidden;
const SPRING = 'cubic-bezier(.3, 1.5, .5, 1)';

/** Проигрывает анимацию и ждёт её конца. */
export async function play(el: Element | null | undefined, frames: Keyframe[], ms: number, easing = 'ease-out') {
  if (!el || still()) return;
  // Если вкладку свернут, браузер остановит анимацию, а действие после неё всё равно должно случиться.
  await Promise.race([el.animate(frames, { duration: ms, easing, fill: 'forwards' }).finished.catch(() => undefined), new Promise(r => setTimeout(r, ms + 100))]);
}

/** Конфетти цветов кафе, вылетает из середины элемента. */
export function confetti(from: Element | null | undefined, count: number) {
  if (!from || still()) return;
  const { left, top, width, height } = from.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.left = `${left + width / 2}px`;
  layer.style.top = `${top + height / 2}px`;
  const reach = 60 + count * 2.2;
  for (let i = 0; i < count; i++) {
    const bit = layer.appendChild(document.createElement('i'));
    const angle = (i / count) * 2 * Math.PI + Math.random() * .5;
    const far = reach * (.5 + Math.random() * .6);
    const x = Math.cos(angle) * far, y = Math.sin(angle) * far - reach * .4;
    const turn = Math.random() * 720 - 360;
    bit.animate([
      { transform: 'scale(.3)', opacity: 1, easing: 'cubic-bezier(.1, .8, .3, 1)' },
      { transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`, opacity: 1, offset: .4, easing: 'ease-in' },
      { transform: `translate(${x * 1.15}px, ${y + reach * 1.3}px) rotate(${turn * 2}deg)`, opacity: 0 },
    ], { duration: 900 + count * 10 + Math.random() * 400, fill: 'forwards' });
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1400 + count * 10);
}

export function pop(el: Element | null | undefined) {
  if (!still()) el?.animate([{ transform: 'scale(.94)' }, { transform: 'none' }], { duration: 300, easing: SPRING });
}

/** Число, которое добегает от нуля до значения. */
export function useCountUp(to: number, ms = 900): number {
  const [value, set] = useState(() => still() ? to : 0);
  useEffect(() => {
    if (still()) { set(to); return; }
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      set(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    const end = setTimeout(() => set(to), ms + 100);
    return () => { cancelAnimationFrame(frame); clearTimeout(end); };
  }, [to]);
  return value;
}

/** Меняет вид страницы, раскрывая новый кругом из нажатой кнопки. */
export function reveal(from: Element, change: () => void) {
  if (still() || !document.startViewTransition) { change(); return; }
  const r = from.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  // Пауза нужна, чтобы Preact успел перерисовать кнопки.
  const t = document.startViewTransition(async () => { change(); await new Promise(done => setTimeout(done)); });
  t.ready.then(() => document.documentElement.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
    { duration: 550, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' },
  )).catch(() => undefined);
}
