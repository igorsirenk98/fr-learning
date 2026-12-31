import { useState } from 'preact/hooks';
import { reveal } from '../motion';
import { isDark, setDark } from '../theme';

const STARS = [[16, 14, 1.6], [30, 31, 1.2], [42, 12, 1.3], [22, 40, 1], [50, 26, 1.7]] as const;

/** Днём солнце и облака, ночью луна и звёзды. Вид зависит от темы страницы, см. .sky в styles.css. */
export function ThemeSwitch() {
  const [dark, set] = useState(isDark);
  const toggle = (e: MouseEvent) => reveal(e.currentTarget as Element, () => { setDark(!isDark()); set(isDark()); });
  return <button type="button" class="sky" role="switch" aria-checked={dark} aria-label="Тёмная тема" onClick={toggle}>
    <svg viewBox="0 0 104 52" width="104" height="52" aria-hidden="true">
      <mask id="moon"><rect x="-26" y="-26" width="52" height="52" fill="#fff" /><circle class="bite" r="13" fill="#000" /></mask>
      <g class="stars" fill="#fff">{STARS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>
      <g class="clouds" fill="#fff"><path d="M58 40a6 6 0 0 1 1-12 9 9 0 0 1 17-2 7 7 0 0 1 5 14z" /><path d="M78 22a4 4 0 0 1 1-8 6 6 0 0 1 11 0 4 4 0 0 1 0 8z" opacity=".7" /></g>
      <g class="orb">
        <g class="rays" stroke="#ffb400" stroke-width="3" stroke-linecap="round">{[0, 45, 90, 135, 180, 225, 270, 315].map(a =>
          <path key={a} d="M0-17v-3" transform={`rotate(${a})`} />)}</g>
        <circle class="disc" r="13" mask="url(#moon)" />
      </g>
    </svg>
  </button>;
}
