"""Ищет на Wikimedia Commons записи Lingua Libre для слов из content/lexicon.json.

Запуск: python scripts/fetch_word_audio.py
Нужен пакет imageio-ffmpeg. Для каждой записи сохраняются диктор, лицензия и ссылка.
Слово, для которого записи нет, приложение произносит через Web Speech API.
"""
import json, re, ssl, subprocess, tempfile, time, unicodedata, urllib.error, urllib.parse, urllib.request
from html import unescape
from pathlib import Path

import imageio_ffmpeg

try:
    import certifi
except ImportError:
    from pip._vendor import certifi

ROOT = Path(__file__).resolve().parent.parent
SPEAKERS = ["LoquaxFR", "WikiLucas00", "GrandCelinien", "Poslovitch", "DSwissK", "Lyokoï", "VIGNERON", "Mecanautes"]
ALLOWED = re.compile(r"^(CC0|CC BY(-SA)? \d\.\d)$")
# Wikimedia ограничивает частые загрузки, поэтому файлы качаются по одному с паузой.
PAUSE = 12
CTX = ssl.create_default_context(cafile=certifi.where())


class RateLimited(Exception):
    pass


def get(url):
    """Один запрос. При ответе 429 ждёт столько, сколько просит сервер, и пробует ещё раз."""
    for attempt in range(2):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "fr-lesson-builder/0.1"})
            return urllib.request.urlopen(req, timeout=20, context=CTX).read()
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            wait = int(e.headers.get("Retry-After") or 600)
            if attempt:
                raise RateLimited(f"Wikimedia снова просит подождать {wait} с. Запустите скрипт позже: готовые слова сохранены.")
            print(f"Wikimedia просит подождать {wait} с", flush=True)
            time.sleep(wait + 5)


def main():
    lexicon = json.loads((ROOT / "content/lexicon.json").read_text("utf-8"))
    meta_path = ROOT / "content/word-audio.json"
    result = json.loads(meta_path.read_text("utf-8")) if meta_path.exists() else {}
    todo = [l for l in lexicon if l["id"] not in result]
    titles = [f"File:LL-Q150 (fra)-{s}-{l['lemma']}.wav" for l in todo for s in SPEAKERS]
    found = {}
    for i in range(0, len(titles), 50):
        query = urllib.parse.urlencode({
            "action": "query", "format": "json", "formatversion": "2", "titles": "|".join(titles[i:i + 50]),
            "prop": "imageinfo", "iiprop": "url|extmetadata", "iiextmetadatafilter": "LicenseShortName|LicenseUrl"})
        data = json.loads(get("https://commons.wikimedia.org/w/api.php?" + query))
        for page in data["query"]["pages"]:
            if "imageinfo" in page:
                found[page["title"]] = page["imageinfo"][0]
        time.sleep(3)

    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    missing = []
    try:
        for l in todo:
            for s in SPEAKERS:
                info = found.get(f"File:LL-Q150 (fra)-{s}-{l['lemma']}.wav")
                lic = unescape(info["extmetadata"].get("LicenseShortName", {}).get("value", "")) if info else ""
                if info and ALLOWED.match(lic):
                    break
            else:
                missing.append(l["lemma"])
                continue
            ascii_id = unicodedata.normalize("NFD", l["id"].replace("œ", "oe")).encode("ascii", "ignore").decode()
            path = f"audio/words/{ascii_id}.mp3"
            (ROOT / "public/audio/words").mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory() as tmp:
                wav = Path(tmp) / "a.wav"
                wav.write_bytes(get(info["url"]))
                trim = "silenceremove=start_periods=1:start_threshold=-45dB"
                subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(wav), "-af",
                                f"{trim},areverse,{trim},areverse,loudnorm=I=-18:TP=-2,apad=pad_dur=0.15",
                                "-ar", "24000", "-ac", "1", "-b:a", "56k", str(ROOT / "public" / path)], check=True)
            result[l["id"]] = {
                "file": path, "speaker": s, "license": lic,
                "license_url": info["extmetadata"].get("LicenseUrl", {}).get("value", ""),
                "source_url": info["descriptionurl"]}
            meta_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", "utf-8", newline="\n")
            time.sleep(PAUSE)
    except RateLimited as e:
        print(e)
    print(f"Записей: {len(result)}. Нет записи: {', '.join(missing) or 'нет'}")


if __name__ == "__main__":
    main()
