import json
import re
import subprocess
import sys
import time
from pathlib import Path

MODEL = "translategemma:12b"
BATCH_SIZE = 1
LANGUAGES = {
    "es": "Spanish",
    "fr": "French",
    "de": "German",
    "it": "Italian",
    "el": "Greek",
    "ar": "Arabic",
}


def literal(value: str) -> bool:
    text = value.strip()
    if len(text) <= 2 or not re.search(r"[A-Za-z]{2}", text):
        return True
    if re.fullmatch(r"(https?://\S+|:[A-Za-z_]+|[A-Za-z0-9_.:/+@#-]+)", text):
        return True
    return text.lower() in {
        "email", "mfa", "oauth", "api", "url", "json", "html", "css", "csv",
        "pdf", "svg", "react", "vue", "svelte", "github", "google", "apple",
        "microsoft", "flickr", "geonames", "nhle", "nominatim", "openstreetmap",
        "postgresql", "postgis", "meilisearch", "gemini ai", "markdown", "webp",
        "png", "jpg", "jpeg", "iiif", "w3c", "datacite", "json-ld", "geojson",
        "rest api",
    }


english = json.loads(Path("lang/en.json").read_text())

for locale, language in LANGUAGES.items():
    path = Path(f"lang/{locale}.json")
    translated = json.loads(path.read_text()) if path.exists() else {}
    translated = {key: translated.get(key, value) for key, value in english.items()}
    items = {
        key: value
        for key, value in english.items()
        if translated[key] == value and not literal(value)
    }
    batches = list(items.items())
    batch_count = (len(batches) + BATCH_SIZE - 1) // BATCH_SIZE
    print(f"{language}: translating {len(items)} strings in {batch_count} batches", flush=True)

    for batch_index in range(batch_count):
        chunk = batches[batch_index * BATCH_SIZE:(batch_index + 1) * BATCH_SIZE]
        source = dict(chunk)
        prompt = (
            f"Translate the VALUES from English to natural, fluent {language} for a web application UI. "
            "Return ONLY valid JSON with exactly the same keys and all strings translated. "
            "Preserve placeholders (:count, :name, :date, :url), URLs, code/JSON field names "
            "(for example image_url and task.info), identifiers, protocol/product/brand names, "
            "file extensions, HTML characters, and option IDs. Translate prose only; keep technical "
            "literals unchanged. Do not add markdown fences.\n"
            + json.dumps(source, ensure_ascii=False)
        )

        for attempt in range(3):
            result = subprocess.run(
                ["ollama", "run", MODEL, prompt],
                capture_output=True,
                text=True,
                timeout=300,
            )
            output = result.stdout.strip().removeprefix("```json").removesuffix("```").strip()
            start, end = output.find("{"), output.rfind("}")
            try:
                translated_batch = json.loads(output[start:end + 1])
                if len(source) == 1 and len(translated_batch) == 1:
                    translated_batch = {next(iter(source)): next(iter(translated_batch.values()))}
                elif set(translated_batch) != set(source):
                    raise ValueError("key mismatch")
                if not all(isinstance(value, str) for value in translated_batch.values()):
                    raise ValueError("non-string translation")
                translated.update(translated_batch)
                path.write_text(json.dumps(translated, ensure_ascii=False, indent=4) + "\n")
                break
            except Exception as error:
                if attempt == 2:
                    print(
                        f"FAILED {locale} batch {batch_index + 1}: {error}\n{output[:1000]}",
                        file=sys.stderr,
                    )
                    raise
                time.sleep(1)

        print(
            f"{language} {batch_index + 1}/{batch_count}",
            flush=True,
        )

    path.write_text(json.dumps(translated, ensure_ascii=False, indent=4) + "\n")
