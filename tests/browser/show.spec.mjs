import {test, expect} from '@playwright/test'

const post = {
  id: 'fixture', author: 'audience', title: 'The test setup?',
  selftext: 'The test punchline.', score: 10, subreddit: '3amjokes',
}
async function enter(page) {
  await page.goto('/', {waitUntil: 'domcontentloaded'})
  // Exercise the real house chime, including browsers that require a gesture.
  await page.locator('.usher, .stage:not(.phase-4)').first().waitFor()
  const sound = page.getByRole('button', {name: /^(Turn on sound|Retry sound)$/})
  if (await sound.isVisible()) await sound.click()
}
async function observeSpeech(page, failures = 0) {
  await page.addInitScript(failures => {
    window.voiceRenders = []
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = function (bytes, ...callbacks) {
      // Room effects are MP3. The cast synthesizer produces PCM WAVs.
      if (String.fromCharCode(...new Uint8Array(bytes, 0, 4)) === 'RIFF') {
        const samples = new Int16Array(bytes, 44)
        window.voiceRenders.push({length: samples.length, audible: samples.some(v => Math.abs(v) > 256)})
        if (failures-- > 0) return Promise.reject(new Error('Decode failed'))
      }
      return decode.call(this, bytes, ...callbacks)
    }
  }, failures)
  await page.route('**/api/posts/search?**', r => r.fulfill({json: {data: [post]}}))
}

test('plays the setup and punchline even when a portrait cannot load', async ({page}) => {
  await observeSpeech(page)
  await page.route('**/cast/teddy_laughs.webp', r => r.abort())
  await enter(page)
  await expect(page.locator('.subtitles p')).toHaveText(post.title)
  await expect(page.locator('.subtitles p')).toHaveText(post.selftext)
  await expect(page.locator('.subtitles p')).toHaveText(/^ha(?: ha)+$/)
  expect(await page.evaluate(() => window.voiceRenders.slice(0, 3).map(v => v.audible))).toEqual([true, true, true])
})

test('a failed voice pauses and retry plays the same line', async ({page}) => {
  await observeSpeech(page, 1)
  await enter(page)
  const retry = page.getByRole('button', {name: 'Retry voice'})
  await expect(retry).toBeVisible()
  await expect(page.getByText(post.title, {exact: true})).toHaveCount(0)
  await retry.click()
  await expect(page.locator('.subtitles p')).toHaveText(post.title)
  await expect(page.locator('.subtitles p')).toHaveText(post.selftext)
  const [failed, replay] = await page.evaluate(() => window.voiceRenders)
  expect(replay).toEqual(failed)
})

test('leaving during a voice failure plays the guest and exits', async ({page}) => {
  await observeSpeech(page, 1)
  await enter(page)
  await expect(page.getByRole('button', {name: 'Retry voice'})).toBeVisible()
  await page.getByRole('button', {name: 'Stand up and leave'}).click()
  await expect(page.locator('.stage.departing')).toBeVisible()
  expect(await page.evaluate(() => window.voiceRenders.at(1)?.audible)).toBe(true)
})

test('the entrance tap unlocks the delayed first joke', async ({page}) => {
  await page.addInitScript(() => {
    let inTap = false
    const unlocked = new WeakSet()
    document.addEventListener('click', event => { inTap = event.isTrusted }, true)
    document.addEventListener('click', () => { inTap = false })
    const resume = AudioContext.prototype.resume
    AudioContext.prototype.resume = function () {
      if (inTap) unlocked.add(this)
      if (!unlocked.has(this)) return Promise.reject(new Error('Audio requires tap'))
      return resume.call(this)
    }
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      if (!inTap && this.src.endsWith('/house-chime.wav'))
        return Promise.reject(new DOMException('Gesture required', 'NotAllowedError'))
      return play.call(this)
    }
  })
  await observeSpeech(page)
  await enter(page)
  await expect(page.locator('.subtitles p')).toHaveText(post.title)
  await expect(page.locator('.subtitles p')).toHaveText(post.selftext)
})
