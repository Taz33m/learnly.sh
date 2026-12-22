# /// script
# requires-python = ">=3.10,<3.14"
# dependencies = ["kokoro-onnx>=0.4.9,<0.6", "soundfile>=0.13"]
# ///
"""Record a lesson (or a fix) in natural voices, free and on this computer. It only writes files; it never plays sound.

uv run voice.py lesson.txt [--lead am_michael] [--classmate af_kore]
uv run voice.py --list
uv run voice.py --phonemes "Giffen goods"     how the voice will say it; correct it in the lesson with: % Giffen /ɡˈɪfən/

One MP3 per spoken line goes in "<name>.audio" beside the text file. Lines that have not changed are kept.
Prepared fixes in "fixes/*.txt" beside a lesson are recorded with it.
The first run downloads the Kokoro voice model once (about 340 MB).
"""
import argparse
import json
import os
import re
import shutil
import urllib.request
from pathlib import Path

HOME = Path(os.environ.get("LEARNLY_HOME", Path.home() / ".learnly")) / "voice-model"
SOURCE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
LANGS = {"a": "en-us", "b": "en-gb", "e": "es", "f": "fr-fr", "h": "hi", "i": "it", "p": "pt-br"}


def fetch(name):
    path = HOME / name
    if not path.exists():
        HOME.mkdir(parents=True, exist_ok=True)
        print(f"Downloading {name} (one time)...", flush=True)
        part = path.with_suffix(".part")
        urllib.request.urlretrieve(SOURCE + name, part)
        part.replace(path)
    return str(path)


def espeak_data():
    """The pronunciation data. espeak-ng cannot open it from a path over about 160 characters, so a deep install gets a copy here."""
    import espeakng_loader

    found, near = Path(espeakng_loader.get_data_path()), HOME / "espeak-ng-data"
    if len(str(found)) < 140:
        return str(found)
    if not (near / "phontab").exists():
        shutil.copytree(found, near, dirs_exist_ok=True)
    return str(near)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("lesson", nargs="?")
    p.add_argument("--lead", default="am_michael")
    p.add_argument("--classmate", default="af_kore")
    p.add_argument("--list", action="store_true")
    p.add_argument("--phonemes")
    a = p.parse_args()

    import soundfile as sf
    from kokoro_onnx import EspeakConfig, Kokoro

    tts = Kokoro(fetch("kokoro-v1.0.onnx"), fetch("voices-v1.0.bin"), espeak_config=EspeakConfig(data_path=espeak_data()))
    known = sorted(v for v in tts.get_voices() if v[0] in LANGS)
    if a.phonemes:
        return print(tts.tokenizer.phonemize(a.phonemes, LANGS[a.lead[0]]))
    if a.list or not a.lesson:
        return print("First letter is the accent, second is f or m:\n" + " ".join(known))
    voices = {"A": a.lead, "M": a.classmate}
    for v in voices.values():
        if v not in known:
            p.error(f'no voice called "{v}". Run with --list')

    lesson = Path(a.lesson)
    fixed = dict(re.findall(r"^\s*%\s*(\S.*?)\s*/([^/]+)/\s*$", lesson.read_text(encoding="utf-8"), re.M))
    for src in [lesson, *sorted((lesson.parent / "fixes").glob("*.txt"))]:
        record(src, voices, tts, sf, fixed)


def sounds(text, lang, tts, fixed):
    """The line as phonemes, with the lesson's own pronunciations put in."""
    words = "|".join(re.escape(w) for w in sorted(fixed, key=len, reverse=True))
    out = []
    for k, part in enumerate(re.split(rf"\b({words})\b", text)):
        out.append(fixed[part] if k % 2 else tts.tokenizer.phonemize(part, lang) if re.search(r"\w", part) else part.strip())
    return re.sub(r"\s+([,.?!;:])", r"\1", " ".join(p.strip() for p in out if p.strip()))


def record(src, voices, tts, sf, fixed):
    out = src.with_suffix(".audio")
    out.mkdir(exist_ok=True)
    log = out / "lines.json"
    before = json.loads(log.read_text()) if log.exists() else {}
    spoken = re.findall(r"^\s*([AM]):\s+(.*?)\s*(?:\{[\d.]+\})?\s*$", src.read_text(encoding="utf-8"), re.M)
    now, made, seconds = {}, 0, 0.0
    for n, (who, text) in enumerate(spoken, 1):
        name = f"{n:03d}.mp3"
        special = {w: s for w, s in fixed.items() if re.search(rf"\b{re.escape(w)}\b", text)}
        now[name] = [voices[who], text, *([special] if special else [])]
        if before.get(name) == now[name] and (out / name).exists():
            continue
        lang = LANGS[voices[who][0]]
        spoken_as = sounds(text, lang, tts, special) if special else text
        audio, rate = tts.create(spoken_as, voice=voices[who], speed=1.0, lang=lang, is_phonemes=bool(special))
        sf.write(out / name, audio, rate)
        made, seconds = made + 1, seconds + len(audio) / rate
    for old in out.glob("[0-9]*.mp3"):
        if old.name not in now:
            old.unlink()
    log.write_text(json.dumps(now, indent=1, ensure_ascii=False))
    print(f"{made} line{'' if made == 1 else 's'} recorded ({seconds:.0f} seconds of speech), {len(now) - made} kept: {out}")


main()
