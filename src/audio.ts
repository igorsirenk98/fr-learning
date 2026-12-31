import { wordAudio } from './content';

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

const player = new Audio();
let session = 0;

export function stop() {
  session++;
  player.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** Проигрывает файлы подряд. onStep получает номер текущего файла и -1 в конце. */
export async function playFiles(paths: string[], onStep: (i: number) => void = () => undefined, rate = 1) {
  stop();
  const mine = session;
  try {
    for (const [i, path] of paths.entries()) {
      const url = await blobUrl(path);
      if (mine !== session) return;
      onStep(i);
      player.src = url;
      player.playbackRate = rate;
      await player.play();
      await new Promise<void>((done, fail) => {
        player.onended = () => done();
        player.onpause = () => { if (!player.ended) done(); };
        player.onerror = () => fail(new Error('Не удалось проиграть аудио'));
      });
      if (mine !== session) return;
    }
  } finally {
    if (mine === session) onStep(-1);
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

/** Слово: запись Lingua Libre, а если её нет, синтез речи устройства. */
export async function pronounce(lemmaId: string | undefined, text: string) {
  const file = lemmaId && wordAudio[lemmaId]?.file;
  if (file) {
    try { return await playFiles([file]); } catch { /* ниже запасной вариант */ }
  }
  speak(text);
}
