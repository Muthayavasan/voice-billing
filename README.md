# Neighbourhood store with voice billing

Speak or tap products into one cart, confirm anything uncertain, and end with a numbered bill. React + Vite, with an
optional FastAPI backend for Vosk (free, offline) and Sarvam (paid) speech recognition.

**Before billing customers:** the prices in `src/catalogue/products.js` are samples. Replace them with your own.

## Run

Needs Node.js 22 or newer and Google Chrome.

```sh
npm install
npm run dev      # open the printed http://localhost address in Chrome and allow the microphone
npm test         # cart, billing, command and extraction tests
npm run build    # production files in dist/
```

### Vosk recognition (optional)

Free, and works without internet: speech is recognised on this computer. English and Hindi only, as Vosk has no Tamil model.
Needs Python 3.10 or newer and about 120 MB for the two language models.

```sh
python -m venv backend/.venv
backend\.venv\Scripts\python -m pip install -r backend/requirements.txt
backend\.venv\Scripts\python -c "from vosk import Model; [Model(model_name=n) for n in ('vosk-model-small-en-in-0.4', 'vosk-model-small-hi-0.22')]"
npm run backend                            # keep running beside "npm run dev"
```

Then choose Vosk under Settings, Speech recognition. It listens only for the words in the catalogue and the words used to order
(`src/speech/voskWords.js`), and asks again when an amount or a word is unclear. A product name its English model does not know
can be given sound-alikes in `SOUNDS` in `backend/offline.py`.

### Sarvam recognition (optional)

Better suited to Tamil, Hindi and mixed speech than Chrome. Needs Python 3.10 or newer and a Sarvam API key.

```sh
python -m venv backend/.venv
backend\.venv\Scripts\python -m pip install -r backend/requirements.txt
copy backend\.env.example backend\.env     # then paste the key into backend/.env
npm run backend                            # keep running beside "npm run dev"
```

On macOS or Linux start it with `backend/.venv/bin/python -m uvicorn main:app --app-dir backend --port 8000`.
Refresh the page after adding the key, and choose Sarvam under Settings, Speech recognition. When the chosen
engine is not ready the app uses Chrome recognition.

Phrases are sent to Sarvam after a short pause, so text appears phrase by phrase, not word by word.
Sarvam charges for the audio sent; pauses longer than a few seconds are not sent.
Backend tests: `backend\.venv\Scripts\python -m unittest discover -s backend`.

The backend has no login. Keep it on this computer, or add authentication before hosting it publicly:
anyone who can reach it can spend the Sarvam credits.

Browsers only allow the microphone on `localhost` or `https`. To use the app from a phone or another
computer, host `dist/` on an https address. Audio goes to Google with
Chrome recognition or to Sarvam, over the internet. With Vosk it stays on this computer.

## Use

1. Choose English, Tamil or Hindi in the Voice Billing panel or in Settings.
2. Hold the microphone button, wait for "Listening…", speak and let go. Nothing is heard while it is not held.
   Or tap it to keep listening until the next tap (Enter or Space does the same). For example:
   "Add two 40 rupees Coke and one litre of milk", "Remove one Coke", "Change milk quantity to two",
   "What is the total amount?", "Generate the bill".
3. Anything uncertain waits in a yellow card and is not in the cart until you confirm it. For "Which biscuits?" you can
   also say the name. A bill cannot be ended while a card is waiting.
4. Packed products can have several `prices`. Say the price ("50 rupees Coke") and it is added; leave it out and every
   price is shown under "How many?": set the number, then tap the price, or answer aloud ("fifty", "50 rupees, two bottles").
   Milk, oil and other products sold by the litre offer the prices of common sizes, and can still be said in litres or ml.
5. **Sold by Weight** products (unit `kg`) have a weighing card: pick or type the weight and the price follows.
6. **End Bill** saves a numbered bill to My Bills, where it can be opened, printed again or edited.
   **Edit** puts its items back in the cart; **Update Bill** replaces the bill under the same number, marked as edited.
   **Send** opens WhatsApp with the bill typed in; the customer's number is not saved.

While the voice response is talking the microphone is ignored, so the app never bills its own voice.
Cart, bills and settings are kept in this browser's local storage; clearing site data removes them, bills included.

## Code

| Path | Job |
| --- | --- |
| `src/catalogue/products.js` | The catalogue: price, unit, category, photo, spellings, Tamil and Hindi names |
| `src/catalogue/matchProduct.js` | Exact and fuzzy name matching |
| `src/extraction/commands.js` | Splits speech into add, remove, change, total and bill |
| `src/extraction/` | Text to entries: `vocabulary.js` (units, numbers, filler words), `tokenize.js`, `extractProducts.js` |
| `src/cart.js` | Cart state, and the checks an entry must pass before it reaches the cart |
| `src/billing.js` | Unit conversion, totals, GST |
| `src/whatsapp.js` | Bill as a WhatsApp message |
| `src/motion.js` | Page and theme transitions, product flying to the cart |
| `src/speech/useSpeechRecognition.js` | Chrome recognition: live text, automatic restart, errors |
| `src/speech/useRecordedRecognition.js` | The same for Vosk and Sarvam: records phrases, `phraseDetector.js` finds the pauses |
| `src/speech/speak.js` | Voice responses |
| `backend/main.py` | Sends recordings to Sarvam and keeps the API key private |
| `src/storage.js` | Local storage |
| `public/products/` | Photos, named by the product's `image`. Credits in `public/credits.html` |

To move to AI extraction, replace `extractProducts()` and keep its return shape. It is called inside a
synchronous reducer, so an API call has to be awaited in `App.jsx` before dispatching.

The Inter font is bundled under the SIL Open Font License (`src/fonts/OFL.txt`).

`src/variables.css` holds the design tokens from the Midalloy / MTR style guide: change the **brand** block to recolour
the app, and use the tokens, not raw colours, in `src/index.css`.
