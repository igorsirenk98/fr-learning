"""Озвучивает предложения уроков голосом Piper и сохраняет MP3 в public/audio/dialogues.

Запуск: python scripts/build_audio.py --voice путь/к/fr_FR-upmc-medium.onnx
Нужны пакеты piper-tts и imageio-ffmpeg. Готовые файлы пропускаются, если текст не менялся.
"""
import argparse, hashlib, json, re, subprocess, tempfile, unicodedata, wave
from pathlib import Path

import imageio_ffmpeg
from piper_tts import PiperVoice, SynthesisConfig

ROOT = Path(__file__).resolve().parent.parent
SPEAKERS = {"jessica": 0, "pierre": 1}


def sentence_text(tokens):
    """То же правило пробелов, что и в src/content/text.ts."""
    out = ""
    for i, t in enumerate(tokens):
        out += t["surface"]
        if i + 1 < len(tokens) and not t.get("glue_next"):
            nxt = tokens[i + 1]["surface"]
            out += "\u202f" if re.fullmatch(r"[!?:;»]", nxt) or t["surface"] == "«" else " "
    return out


def ascii_name(text):
    """Имена файлов без диакритики одинаково работают во всех системах."""
    return unicodedata.normalize("NFD", text.replace("œ", "oe")).encode("ascii", "ignore").decode()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", required=True)
    args = ap.parse_args()
    manifest_path = ROOT / "content/audio-manifest.json"
    manifest = json.loads(manifest_path.read_text("utf-8")) if manifest_path.exists() else {}
    voice = PiperVoice.load(args.voice)
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    made = 0

    def render(path, speaker, text):
        nonlocal made
        digest = hashlib.sha256(f"{speaker}|{text}".encode()).hexdigest()[:16]
        target = ROOT / "public" / path
        if manifest.get(path) == digest and target.exists():
            return
        target.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory() as tmp:
            wav = str(Path(tmp) / "a.wav")
            with wave.open(wav, "wb") as f:
                voice.synthesize_wav(text.replace("\u202f", " "), f,
                                     syn_config=SynthesisConfig(speaker_id=SPEAKERS[speaker], length_scale=1.15))
            subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", wav, "-af", "loudnorm=I=-18:TP=-2",
                            "-ar", "22050", "-ac", "1", "-b:a", "56k", str(target)], check=True)
        manifest[path] = digest
        made += 1

    for file in sorted((ROOT / "content/lessons").glob("*.json")):
        lesson = json.loads(file.read_text("utf-8"))
        base = f"audio/dialogues/{lesson['id']}"
        for s in lesson["intro"]["sentences"] + lesson["listening"]["lines"]:
            s["audio"] = f"{base}/{s['id'].removeprefix(lesson['id'] + '-')}.mp3"
            render(s["audio"], s.get("voice", "jessica"), sentence_text(s["tokens"]))
        for v in lesson["intro"]["vocabulary"]:
            v["example_audio"] = f"{base}/ex-{ascii_name(v['lemma_id'])}.mp3"
            render(v["example_audio"], "jessica", v["example_fr"])
        file.write_text(json.dumps(lesson, ensure_ascii=False, indent=2) + "\n", "utf-8", newline="\n")
    manifest_path.write_text(json.dumps(dict(sorted(manifest.items())), indent=2) + "\n", "utf-8", newline="\n")
    print(f"Озвучено новых файлов: {made}")


if __name__ == "__main__":
    main()
