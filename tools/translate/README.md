# Translating the website (IndicTrans2)

[IndicTrans2](https://github.com/AI4Bharat/IndicTrans2) by AI4Bharat is an open-source
English-to-Indian-languages translation model. This folder turns the app's English
interface text into a reviewable Hindi draft. The website itself never calls the model at runtime.

## One-time setup

1. Create a free Hugging Face account and open the model page:
   https://huggingface.co/ai4bharat/indictrans2-en-indic-1B
2. Accept the model's terms there (it is gated). Then log in on this computer:
   `huggingface-cli login`  (paste a read token from your account settings)
3. Install the Python packages (see the comments in `requirements.txt`):
   ```
   python -m venv .venv-translate
   .venv-translate\Scripts\activate
   python -m pip install -r tools/translate/requirements.txt
   ```
   The model download is about 4.5 GB.

## Translate

```
python tools/translate/translate.py --lang hi --limit 20   # trial run
python tools/translate/translate.py --lang hi              # all strings
```

This writes two files:

- `tools/translate/out/hi.json`: the machine draft.
- `tools/translate/out/hi-review.csv`: English, Hindi, where each line came from (model or glossary) and any checks that failed. Add `yes` in the `approved` column when a line is correct.

## Quality rules

- Glossary terms (`glossary.json`) are never sent to the model, so brand names and clinical terms stay consistent.
- Placeholders such as `{count}` must survive. Lines where they changed are flagged.
- Machine output for medical, legal or billing wording needs review by a Hindi-speaking clinician or translator before launch.
- Patient names, notes and medicine names are never translated.

## Next step after review

Approved lines are merged into `src/lib/i18n/messages.ts` (manual edits win over machine output).
The app then falls back to English for any line that is still missing.