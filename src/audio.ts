import { formAudio, wordAudio } from './content';

/** Файл загружается целиком: Safari не проигрывает из кэша Service Worker ответы на частичные запросы. */
const cache = new Map<string, Promise<string>>();
function blobUrl(path: string): Promise<string> {
  let url = cache.get(path);
  if (!url) {
    url = fetch(import.meta.env.BASE_URL + path).then(async r => {
      if (!r.ok) throw new Error(`Аудио недоступно: ${r.status}`);
      return URL.createObjectURL(await r.blob());
    });
    url.catch(() => cache.delete(path));
    cache.set(path, url);
  }
  return url;
}
export const preload = (paths: (string | undefined)[]) =>
  paths.forEach(p => { if (p) blobUrl(p).catch(() => undefined); });

/** Место, на котором остановилось аудио: номер файла и секунда в нём. */
export interface Position { step: number; time: number }

const player = new Audio();
let session = 0;
let interrupt: (() => void) | undefined;

/** Останавливает всё, что звучит. Прерванный текст запоминает место и может продолжиться с него. */
export function stop() {
  session++;
  interrupt?.();
  interrupt = undefined;
  player.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

interface PlayOptions {
  /** Номер файла, который начал звучать; -1, когда всё доиграло. */
  onStep?: (i: number) => void;
  /** Аудио прервали: паузой, другим звуком или открытым переводом. */
  onInterrupt?: (at: Position) => void;
  rate?: number;
  from?: Position;
}
/** Проигрывает файлы подряд. */
export async function playFiles(paths: string[], { onStep, onInterrupt, rate = 1, from = { step: 0, time: 0 } }: PlayOptions = {}) {
  stop();
  const mine = session;
  const at = { ...from };
  let sounding = false;
  interrupt = () => onInterrupt?.({ step: at.step, time: sounding ? player.currentTime : at.time });
  try {
    for (; at.step < paths.length; at.step++, at.time = 0) {
      const url = await blobUrl(paths[at.step]!);
      if (mine !== session) return;
      onStep?.(at.step);
      player.src = url;
      player.playbackRate = rate;
      if (at.time) player.currentTime = at.time;
      await player.play();
      if (mine !== session) return;
      sounding = true;
      await new Promise<void>((done, fail) => {
        player.onended = () => done();
        // Паузу могла поставить и сама система, например при звонке.
        player.onpause = () => { if (player.ended) return; if (mine === session) stop(); done(); };
        player.onerror = () => fail(new Error('Не удалось проиграть аудио'));
      });
      if (mine !== session) return;
      sounding = false;
    }
    interrupt = undefined;
    onStep?.(-1);
  } catch (e) {
    // Если остановили во время запуска, play() отклоняется, но это не ошибка.
    if (mine !== session) return;
    interrupt = undefined;
    onStep?.(-1);
    throw e;
  }
}

/** Возвращает false, если на устройстве нет синтеза речи. */
export function speak(text: string): boolean {
  if (!('speechSynthesis' in window)) return false;
  stop();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fr-FR';
  u.rate = 0.9;
  const voice = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === 'fr-FR');
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
  return true;
}

/** Файл слова: запись Lingua Libre, а если её нет, озвучка Piper. */
export const wordFile = (lemmaId: string | undefined, text: string): string | undefined =>
  (lemmaId && wordAudio[lemmaId]?.file) || formAudio[text.toLowerCase()];

/** Синтез речи устройства остаётся на случай, если файла нет или он не загрузился. */
export async function pronounce(lemmaId: string | undefined, text: string) {
  const file = wordFile(lemmaId, text);
  if (file) {
    try { return await playFiles([file]); } catch { /* ниже запасной вариант */ }
  }
  speak(text);
}
