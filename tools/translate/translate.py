"""
Translate the app's English interface text into Indian languages with AI4Bharat IndicTrans2.

Workflow (offline, run by a developer; the website never calls the model at runtime):
  1. Read every English string in src/lib/i18n/messages.ts (the `en` dictionary).
  2. Replace glossary terms with fixed translations, so brand names and clinical terms stay consistent.
  3. Translate the rest in batches with IndicTrans2 (English -> Hindi).
  4. Check each translation: placeholders such as {count} must survive, and nothing may be empty.
  5. Write out/<lang>.json (the machine draft) and out/<lang>-review.csv (for a human reviewer).

A person must review the CSV before the output is copied into the app. Machine translation
is a draft, not a final clinical or legal wording.

Usage:
  python tools/translate/translate.py --lang hi
  python tools/translate/translate.py --lang hi --limit 20      # quick trial on 20 strings
"""

from __future__ import annotations

import argparse
import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MESSAGES = ROOT / "src" / "lib" / "i18n" / "messages.ts"
GLOSSARY = Path(__file__).with_name("glossary.json")
OUT_DIR = Path(__file__).with_name("out")

# IndicTrans2 language codes (FLORES-200 style).
LANG_CODES = {"hi": "hin_Deva"}
MODEL_NAME = "ai4bharat/indictrans2-en-indic-1B"  # gated on Hugging Face: accept the terms first

PLACEHOLDER = re.compile(r"\{[a-zA-Z_][a-zA-Z0-9_]*\}")


def read_english(path: Path) -> dict[str, str]:
    """Extract key/value pairs from the `en = { ... }` block of messages.ts."""
    text = path.read_text(encoding="utf-8")
    block = text[text.index("export const en = {") : text.index("} as const;", text.index("export const en = {"))]
    pairs = re.findall(r'^\s*"([^"]+)":\s*"((?:[^"\\]|\\.)*)",?\s*$', block, flags=re.MULTILINE)
    return {key: value.encode("utf-8").decode("unicode_escape") if "\\" in value else value for key, value in pairs}


def load_glossary() -> dict[str, str]:
    data = json.loads(GLOSSARY.read_text(encoding="utf-8"))
    return {k: v for k, v in data.items() if not k.startswith("_")}


def placeholders(text: str) -> set[str]:
    return set(PLACEHOLDER.findall(text))


def translate_batch(sentences: list[str], lang: str) -> list[str]:
    """Run IndicTrans2 on a batch of English sentences. Imported lazily so the file can be read without the model installed."""
    import torch
    from IndicTransToolkit.processor import IndicProcessor
    from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

    tgt = LANG_CODES[lang]
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME, trust_remote_code=True)
    model = AutoModelForSeq2SeqLM.from_pretrained(MODEL_NAME, trust_remote_code=True, torch_dtype=torch.float32)
    model.eval()
    processor = IndicProcessor(inference=True)

    prepared = processor.preprocess_batch(sentences, src_lang="eng_Latn", tgt_lang=tgt)
    inputs = tokenizer(prepared, truncation=True, padding="longest", return_tensors="pt")
    with torch.no_grad():
        generated = model.generate(**inputs, num_beams=5, max_length=256)
    decoded = tokenizer.batch_decode(generated, skip_special_tokens=True, clean_up_tokenization_spaces=True)
    return processor.postprocess_batch(decoded, lang=tgt)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--lang", default="hi", choices=sorted(LANG_CODES))
    parser.add_argument("--limit", type=int, default=0, help="translate only the first N strings (trial run)")
    parser.add_argument("--batch", type=int, default=16)
    args = parser.parse_args()

    english = read_english(MESSAGES)
    glossary = load_glossary()
    items = list(english.items())
    if args.limit:
        items = items[: args.limit]
    print(f"Found {len(english)} English strings; translating {len(items)} into {args.lang}.")

    result: dict[str, str] = {}
    flags: dict[str, str] = {}
    to_model: list[tuple[str, str]] = []

    for key, en_text in items:
        if en_text in glossary:
            result[key] = glossary[en_text]
            flags[key] = "glossary"
        else:
            to_model.append((key, en_text))

    for start in range(0, len(to_model), args.batch):
        chunk = to_model[start : start + args.batch]
        translated = translate_batch([text for _, text in chunk], args.lang)
        for (key, en_text), hi_text in zip(chunk, translated):
            result[key] = hi_text
            flags[key] = "model"
        print(f"  translated {min(start + args.batch, len(to_model))}/{len(to_model)}")

    # Checks that catch the most common machine-translation damage.
    for key, en_text in items:
        hi_text = result.get(key, "").strip()
        problems = []
        if not hi_text:
            problems.append("empty")
        if placeholders(en_text) != placeholders(hi_text):
            problems.append("placeholder changed")
        if flags.get(key) == "model" and hi_text == en_text:
            problems.append("unchanged")
        if problems:
            flags[key] = flags.get(key, "") + " | " + ", ".join(problems)
        result[key] = hi_text or en_text  # fall back to English rather than show an empty label

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / f"{args.lang}.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    with (OUT_DIR / f"{args.lang}-review.csv").open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["key", "english", args.lang, "source", "check", "approved"])
        for key, en_text in items:
            flag = flags.get(key, "")
            source, _, check = flag.partition(" | ")
            writer.writerow([key, en_text, result[key], source, check, ""])
    print(f"Wrote {OUT_DIR / (args.lang + '.json')} and the review sheet. Review it before use.")


if __name__ == "__main__":
    main()