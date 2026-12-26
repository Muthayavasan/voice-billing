import json
import unittest
from unittest.mock import AsyncMock, patch

import httpx
from fastapi.testclient import TestClient

import main
import offline

client = TestClient(main.app, base_url="http://localhost")


def send(sarvam=None, key="test-key", headers={"X-Voice-Entry": "1"}, audio=b"sound", **data):
    post = AsyncMock(**({"side_effect": sarvam} if isinstance(sarvam, Exception) else {"return_value": sarvam}))
    with patch.object(main, "api_key", return_value=key), patch("main.httpx.AsyncClient.post", post):
        response = client.post(
            "/api/transcribe",
            headers=headers,
            data={"language": "en-US", **data},
            files={"audio": ("speech", audio, "audio/webm;codecs=opus")},
        )
    return response, post


class Transcribe(unittest.TestCase):
    def test_returns_text_and_sends_the_documented_fields(self):
        response, post = send(httpx.Response(200, json={"transcript": " 2 kg rice "}), keyterms=["Rice", "Maggi"])
        self.assertEqual((response.status_code, response.json()), (200, {"text": "2 kg rice"}))
        sent = post.call_args.kwargs
        self.assertEqual(sent["headers"], {"api-subscription-key": "test-key"})
        self.assertEqual((sent["data"]["language_code"], sent["data"]["model"]), ("en-IN", "saaras:v4"))
        self.assertEqual(json.loads(sent["data"]["keyterms"]), ["Rice", "Maggi"])
        self.assertEqual(sent["files"]["file"], ("speech", b"sound", "audio/webm"))

    def test_indian_languages_are_passed_through(self):
        for language in ("en-IN", "ta-IN", "hi-IN"):
            _, post = send(httpx.Response(200, json={"transcript": "x"}), language=language)
            self.assertEqual(post.call_args.kwargs["data"]["language_code"], language)

    def test_sarvam_errors_become_clear_messages(self):
        for theirs, ours in {403: 401, 402: 402, 429: 429, 400: 502, 500: 502}.items():
            response, _ = send(httpx.Response(theirs, json={"error": {"message": "secret detail"}}))
            self.assertEqual(response.status_code, ours)
            self.assertNotIn("secret", response.text)
        self.assertEqual(send(httpx.ConnectTimeout("slow"))[0].status_code, 504)
        self.assertEqual(send(httpx.ConnectError("down"))[0].status_code, 502)

    def test_an_answer_without_a_transcript_is_reported(self):
        for reply in ({"json": {}}, {"json": []}, {"json": {"transcript": None}}, {"text": "<html>"}):
            self.assertEqual(send(httpx.Response(200, **reply))[0].status_code, 502)

    def test_a_body_of_unknown_size_is_refused(self):
        response = client.post("/api/transcribe", headers={"X-Voice-Entry": "1"}, content=iter([b"x"]))
        self.assertEqual(response.status_code, 411)

    def test_bad_requests_never_reach_sarvam(self):
        cases = [
            (401, {"key": ""}),
            (403, {"headers": {}}),
            (400, {"audio": b""}),
            (413, {"audio": b"x" * (main.MAX_AUDIO_BYTES + 1)}),
            (413, {"audio": b"x" * (main.MAX_BODY_BYTES + 1)}),
            (400, {"headers": {"X-Voice-Entry": "1", "Host": "evil.example:8000"}}),
            (422, {"language": "fr-FR"}),
        ]
        for status, case in cases:
            response, post = send(**case)
            self.assertEqual(response.status_code, status)
            post.assert_not_called()


def heard(*words):
    return [{"word": word, "conf": conf} for word, conf in words]


class Offline(unittest.TestCase):
    def test_sound_alikes_are_written_as_the_product(self):
        self.assertEqual(offline.read(heard(("two", 1), ("par", 0.5), ("lay", 0.5), ("g", 1)), ["parle", "g"]), "two parle g")
        self.assertEqual(offline.read(heard(("one", 1), ("palm", 0.5), ("granite", 1)), ["pomegranate"]), "one pomegranate")

    def test_nothing_is_guessed(self):
        for words in ([("three", 0.5), ("coke", 1)], [("one", 1), ("[unk]", 1)], [("[unk]", 1), ("atta", 1)], [("coke", 1), ("granite", 1)]):
            with self.assertRaises(offline.Unclear):
                offline.read(heard(*words), ["coke", "atta"])
        self.assertEqual(offline.read(heard(("[unk]", 1)), []), "")
        self.assertEqual(offline.read([], []), "")

    def post(self, headers={"X-Voice-Entry": "1"}, audio=bytes(32000), language="en-IN"):
        return client.post("/api/vosk", headers=headers, data={"language": language, "words": ["rice", "one"]}, files={"audio": ("speech", audio)})

    def test_bad_requests(self):
        with patch.object(offline, "languages", return_value=["en-IN"]):
            self.assertEqual(self.post(headers={}).status_code, 403)
            self.assertEqual(self.post(audio=b"").status_code, 400)
            self.assertEqual(self.post(audio=b"x" * (main.MAX_AUDIO_BYTES + 1)).status_code, 413)
            self.assertEqual(self.post(language="hi-IN").status_code, 401)
            self.assertEqual(self.post(language="ta-IN").status_code, 422)
            with patch.object(offline, "transcribe", side_effect=offline.Unclear("again")):
                self.assertEqual((self.post().status_code, self.post().json()), (422, {"detail": "again"}))

    @unittest.skipUnless(offline.languages(), "no Vosk model on this computer")
    def test_silence_is_no_words(self):
        for language in offline.languages():
            self.assertEqual(self.post(language=language).json(), {"text": ""})


if __name__ == "__main__":
    unittest.main()
