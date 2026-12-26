import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPhraseDetector } from './phraseDetector.js'

/** Play [level, milliseconds] pairs in 50 ms steps; returns [action, time] events. */
function play(...parts) {
  const detector = createPhraseDetector()
  const events = []
  let now = 0
  for (const [level, ms] of parts) {
    for (const end = now + ms; now < end; now += 50) {
      const action = detector.push(level, now)
      if (action) events.push([action, now])
    }
  }
  return events
}

test('a phrase is sent once, after the pause that follows it', () => {
  const events = play([0.003, 1000], [0.1, 2000], [0.003, 3000])
  assert.equal(events.length, 1)
  assert.equal(events[0][0], 'send')
  assert.ok(events[0][1] >= 3800 && events[0][1] <= 4000)
})
test('a short breath does not split a phrase', () =>
  assert.equal(play([0.1, 1000], [0.003, 500], [0.1, 1000], [0.003, 1500]).length, 1))
test('silence and clicks are discarded, never sent', () =>
  assert.deepEqual(play([0.003, 3000], [0.2, 50], [0.003, 6000]).map(([a]) => a), ['discard']))
test('non-stop speech is cut before the 30 second limit', () => {
  const [[action, at]] = play(...Array.from({ length: 40 }, () => [[0.1, 900], [0.004, 100]]).flat())
  assert.equal(action, 'send')
  assert.ok(at <= 26_000)
})
test('steady background noise stops counting as speech', () => {
  const events = play([0.025, 60_000])
  assert.ok(events.filter(([a]) => a === 'send').length <= 1)
})
