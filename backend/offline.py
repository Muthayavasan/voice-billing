"""Speech-to-text on this computer with Vosk. Nothing is sent anywhere."""

import json
import re
from functools import cache
from importlib.util import find_spec
from pathlib import Path

MODELS_DIR = Path.home() / ".cache/vosk"  # where Vosk itself puts the models it downloads
MODELS = {
    "en-IN": "vosk-model-small-en-in-0.4",
    "en-US": "vosk-model-small-en-in-0.4",
    "hi-IN": "vosk-model-small-hi-0.22",
}
RATE = 16_000
SILENCE = bytes(RATE)  # half a second; without it the first word is often lost
UNSURE = 0.6

NUMBERS = """one two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty sixty
    seventy eighty ninety hundred half quarter""".split()
# "to" and "a" sound like "two" and noise, so they are only listened for where they belong.
PHRASES = [*(f"add {n}" for n in NUMBERS), "quantity to", "half a"]
# Words the English model does not know, as words it does know that sound alike.
SOUNDS = {
    "pomegranate": ["palm granite", "pom granite"],
    "paneer": ["pan near"],
    "parle": ["par lay", "par lee", "parlay", "parley"],
    "toor": ["tour"],
    "moong": ["moon", "mong"],
    "urad": ["you rad"],
    "turmeric": ["term eric"],
    "basmati": ["bus matty"],
    "rava": ["ravi"],
}


class Unclear(Exception):
    """Part of the phrase was not understood, so none of it should be billed."""


def languages() -> list[str]:
    return [lang for lang, name in MODELS.items() if find_spec("vosk") and (MODELS_DIR / name / "am").is_dir()]


@cache
def load(name: str):
    from vosk import Model, SetLogLevel

    SetLogLevel(-1)
    return Model(str(MODELS_DIR / name))


def read(words: list[dict], wanted: list[str]) -> str:
    """Recognised words -> text. Raises Unclear rather than guess an amount or leave a word out."""
    if all(w["word"] == "[unk]" for w in words):
        return ""  # noise
    if any(w["word"] == "[unk]" for w in words):
        raise Unclear("One of the words was not clear. Say it again.")
    if any(w["word"] in NUMBERS and w["conf"] < UNSURE for w in words):
        raise Unclear("The amount was not clear. Say it again.")
    text = " ".join(w["word"] for w in words)
    for written, sounds in SOUNDS.items():
        text = re.sub(rf"\b(?:{'|'.join(sounds)})\b", written, text)
    # Half a sound-alike ("granite") is no product.
    if set(text.split()) - {*wanted, *" ".join(PHRASES).split()}:
        raise Unclear("One of the words was not clear. Say it again.")
    return text


def transcribe(pcm: bytes, language: str, words: list[str]) -> str:
    """16 kHz mono 16-bit sound -> text made only of the given words."""
    from vosk import KaldiRecognizer

    model = load(MODELS[language])
    phrases = {*words, *(sound for word in words for sound in SOUNDS.get(word, []))}
    if language != "hi-IN":
        phrases.update(PHRASES)
    known = sorted(p for p in phrases if all(model.vosk_model_find_word(w) >= 0 for w in p.split()))
    recognizer = KaldiRecognizer(model, RATE, json.dumps([*known, "[unk]"], ensure_ascii=False))
    recognizer.SetWords(True)
    heard = []
    # A pause inside the recording ends one result and starts the next.
    for start in range(0, len(sound := SILENCE + pcm + SILENCE), 8000):
        if recognizer.AcceptWaveform(sound[start : start + 8000]):
            heard += json.loads(recognizer.Result()).get("result", [])
    heard += json.loads(recognizer.FinalResult()).get("result", [])
    return read(heard, words)
