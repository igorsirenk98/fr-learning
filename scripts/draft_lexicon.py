"""Готовит черновики словарных статей из Lexique и Kaikki (русский Викисловарь).

Запуск: python scripts/draft_lexicon.py --lexique Lexique383.tsv --kaikki fr.jsonl ville:noun parler:verb
Печатает JSON. Сократите переводы, впишите пример и перенесите статью в content/lexicon.json.
"""
import argparse, csv, json, sys

CGRAM = {"noun": "NOM", "verb": "VER", "adj": "ADJ", "adv": "ADV", "prep": "PRE", "conj": "CON", "intj": "ONO"}


def draft(words, lexique, kaikki):
    rows, entries = {}, {}
    names = {w for w, _ in words}
    # В Lexique вместо œ пишут oe.
    plain = {w.replace("œ", "oe"): w for w in names}
    with open(lexique, encoding="utf-8") as f:
        for r in csv.DictReader(f, delimiter="\t"):
            if r["lemme"] in plain:
                word = plain[r["lemme"]]
                if "œ" in word:
                    r["ortho"] = r["ortho"].replace("oe", "œ")
                rows.setdefault((word, r["cgram"][:3]), []).append(r)
    with open(kaikki, encoding="utf-8") as f:
        for line in f:
            d = json.loads(line)
            if d["word"] in names:
                entries.setdefault((d["word"], d.get("pos")), []).append(d)
    out = []
    for word, pos in words:
        forms = rows.get((word, CGRAM.get(pos, "?")), [])
        item = {"id": f"{word.replace(' ', '-').replace(chr(39), '-')}-{pos}", "lemma": word, "pos": pos}
        if pos == "noun":
            item["gender"] = next((r["genre"] for r in forms if r["ortho"] == word and r["genre"]), None)
            item["plural"] = next((r["ortho"] for r in forms if r["nombre"] == "p" and r["genre"] in ("", item["gender"])), None)
        if pos == "adj":
            item["feminine"] = next((r["ortho"] for r in forms if r["genre"] == "f" and r["nombre"] != "p"), None)
        if pos == "verb":
            participle = any(r["ortho"].endswith("issant") for r in forms)
            item["verb_group"] = 1 if word.endswith("er") and word != "aller" else 2 if word.endswith("ir") and participle else 3
        found = entries.get((word, pos), [])
        item["ipa"] = next((s["ipa"].strip("[]/") for e in found for s in e.get("sounds", []) if s.get("ipa")), None)
        item["translations_ru"] = [g for e in found for s in e["senses"] for g in s.get("glosses", [])][:6]
        item |= {"example_fr": "", "example_ru": "", "source_ids": ["lexique"] * bool(forms) + ["kaikki-ru"] * bool(found),
                 "review_status": "needs_review"}
        out.append({k: v for k, v in item.items() if v is not None})
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--lexique", required=True)
    ap.add_argument("--kaikki", required=True)
    ap.add_argument("words", nargs="+", help="слово:часть_речи")
    a = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(draft([tuple(w.rsplit(":", 1)) for w in a.words], a.lexique, a.kaikki), ensure_ascii=False, indent=2))
