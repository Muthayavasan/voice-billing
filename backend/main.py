"""Speech-to-text: Sarvam, keeping its API key off the browser, or Vosk on this computer."""

import json
from pathlib import Path
from typing import Annotated, Literal

import httpx
from dotenv import dotenv_values
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile

import offline

SARVAM_URL = "https://api.sarvam.ai/speech-to-text"
ENV_FILE = Path(__file__).with_name(".env")
MAX_AUDIO_BYTES = 5 * 1024 * 1024  # 30 seconds of browser audio is well under 1 MB
MAX_KEYTERMS = 50  # Sarvam's limit

# Sarvam's errors, in words a shopkeeper can act on. 401 and 402 make the page stop listening.
ERRORS = {
    402: (402, "The Sarvam account has no credits left. Add credits, or switch to Chrome recognition."),
    403: (401, "Sarvam rejected the API key. Check SARVAM_API_KEY in backend/.env."),
    429: (429, "Sarvam is receiving too many requests. Wait a moment."),
}

app = FastAPI(title="Voice product entry")


def api_key() -> str:
    """Read on every call, so a key pasted into .env works without a restart."""
    return (dotenv_values(ENV_FILE).get("SARVAM_API_KEY") or "").strip()


@app.get("/api/health")
def health() -> dict[str, bool | list[str]]:
    return {"sarvam": bool(api_key()), "vosk": offline.languages()}


@app.post("/api/vosk")
def vosk(  # not async: recognition keeps a processor busy, so it runs in a worker thread
    audio: Annotated[UploadFile, File()],
    language: Annotated[Literal["en-IN", "en-US", "hi-IN"], Form()],
    words: Annotated[list[str], Form(max_length=2000)],
    x_voice_entry: Annotated[str | None, Header()] = None,
) -> dict[str, str]:
    if x_voice_entry is None:
        raise HTTPException(403, "Requests must come from the app.")
    if language not in offline.languages():
        raise HTTPException(401, "Vosk is not installed for this language. See the README.")
    if not audio.size:
        raise HTTPException(400, "The recording is empty.")
    if audio.size > MAX_AUDIO_BYTES:
        raise HTTPException(413, "The recording is too long.")
    try:
        return {"text": offline.transcribe(audio.file.read(), language, words)}
    except offline.Unclear as unclear:
        raise HTTPException(422, str(unclear)) from None


@app.post("/api/transcribe")
async def transcribe(
    audio: Annotated[UploadFile, File()],
    language: Annotated[Literal["en-IN", "en-US", "ta-IN", "hi-IN"], Form()],
    keyterms: Annotated[list[str], Form()] = [],
    # Browsers refuse to send this header from another site, so other pages cannot spend the credits.
    x_voice_entry: Annotated[str | None, Header()] = None,
) -> dict[str, str]:
    if x_voice_entry is None:
        raise HTTPException(403, "Requests must come from the app.")
    key = api_key()
    if not key:
        raise HTTPException(401, "No Sarvam API key is set. Add SARVAM_API_KEY to backend/.env.")
    if not audio.size:
        raise HTTPException(400, "The recording is empty.")
    if audio.size > MAX_AUDIO_BYTES:
        raise HTTPException(413, "The recording is too long.")

    form = {
        "model": "saaras:v4",
        "mode": "codemix",  # digits as numbers, English words in English, Tamil and Hindi in their own script
        "language_code": "en-IN" if language == "en-US" else language,  # Sarvam has a single English
    }
    if keyterms:
        form["keyterms"] = json.dumps([term[:64] for term in keyterms[:MAX_KEYTERMS]])
    content_type = (audio.content_type or "audio/webm").split(";")[0]

    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                SARVAM_URL,
                headers={"api-subscription-key": key},
                data=form,
                files={"file": (audio.filename or "speech", await audio.read(), content_type)},
            )
    except httpx.TimeoutException:
        raise HTTPException(504, "Sarvam took too long to answer.") from None
    except httpx.RequestError:
        raise HTTPException(502, "Sarvam could not be reached. Check the internet connection.") from None

    if response.is_error:
        print(f"Sarvam error {response.status_code}: {response.text[:500]}")
        status, message = ERRORS.get(response.status_code, (502, "Sarvam could not process the recording."))
        raise HTTPException(status, message)
    return {"text": response.json()["transcript"].strip()}
