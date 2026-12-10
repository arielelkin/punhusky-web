import assert from 'node:assert/strict'
import {test} from 'node:test'
import {getCachedJokes} from '../server/joke-cache.ts'

function memoryStore() {
  const values = new Map()
  function get(key) {
    const entry = values.get(key)
    if (entry?.expiration > Date.now()) return entry.value
  }
  return {
    get,
    set(key, value, {nx, expiration}) {
      if (nx && get(key) !== undefined) return ''
      values.set(key, {value, expiration})
      return 'OK'
    },
  }
}

const jokes = [
  {id: 'abc', setup: 'Setup', punchline: 'Punchline', author: 'alice'},
]

const complete = {complete: true, jokes}
const fail = async () => {
  throw Error('unavailable')
}

test('concurrent cold readers wait past one second and share a refresh', async t => {
  t.mock.timers.enable({apis: ['Date', 'setTimeout'], now: 1})
  const store = memoryStore()
  let loads = 0
  let finishLoad
  const result = new Promise(resolve => {
    finishLoad = resolve
  })
  async function load() {
    loads++
    return result
  }

  const first = getCachedJokes(store, load)
  const second = getCachedJokes(store, load)
  const drain = () => new Promise(resolve => setImmediate(resolve))

  await drain()
  for (const delay of [100, 300, 600]) {
    t.mock.timers.tick(delay)
    await drain()
  }
  finishLoad(complete)
  assert.deepEqual(await first, jokes)
  t.mock.timers.tick(1_000)
  assert.deepEqual(await second, jokes)
  assert.deepEqual(await getCachedJokes(store, load), jokes)
  assert.equal(loads, 1)
})

test('expired jokes are never served again after a failed refresh or complete empty result', async t => {
  t.mock.timers.enable({apis: ['Date'], now: 1})
  const store = memoryStore()
  store.set(
    'jokes:v1:feed',
    JSON.stringify({freshUntil: Date.now() + 5 * 60_000, jokes}),
    {expiration: new Date(Date.now() + 60 * 60_000)},
  )
  t.mock.timers.tick(5 * 60_000)
  await assert.rejects(getCachedJokes(store, fail), /unavailable/)
  t.mock.timers.tick(60_000)
  assert.deepEqual(
    await getCachedJokes(store, async () => ({complete: true, jokes: []})),
    [],
  )
  assert.deepEqual(await getCachedJokes(store, fail), [])
})

test('partial feeds expire after the retry cooldown', async t => {
  t.mock.timers.enable({apis: ['Date'], now: 1})
  const store = memoryStore()
  assert.deepEqual(
    await getCachedJokes(store, async () => ({complete: false, jokes})),
    jokes,
  )
  t.mock.timers.tick(59_999)
  assert.deepEqual(await getCachedJokes(store, fail), jokes)
  t.mock.timers.tick(1)
  assert.deepEqual(
    await getCachedJokes(store, async () => ({complete: true, jokes: []})),
    [],
  )
})

test('a degraded empty load cannot publish an authoritative empty feed', async () => {
  const store = memoryStore()
  await assert.rejects(
    getCachedJokes(store, async () => ({complete: false, jokes: []})),
    /unavailable/,
  )
  assert.equal(store.get('jokes:v1:feed'), undefined)
  assert.equal(store.get('jokes:v1:refresh'), '1')
})

test('malformed stored feeds are treated as cache misses', async () => {
  for (const value of ['{', 'null', '{"freshUntil":1e15,"jokes":[null]}']) {
    const store = memoryStore()
    store.set('jokes:v1:feed', value, {
      expiration: new Date(Date.now() + 60_000),
    })
    assert.deepEqual(await getCachedJokes(store, async () => complete), jokes)
    assert.deepEqual(await getCachedJokes(store, fail), jokes)
  }
})

test('a feed-write failure still returns the loaded result, even if empty', async () => {
  for (const result of [complete, {complete: true, jokes: []}]) {
    const store = memoryStore()
    const set = store.set
    store.set = (key, value, options) => {
      if (!options.nx) throw Error('Redis write failed')
      return set(key, value, options)
    }
    assert.deepEqual(
      await getCachedJokes(store, async () => result),
      result.jokes,
    )
    assert.equal(store.get('jokes:v1:feed'), undefined)
    assert.equal(store.get('jokes:v1:refresh'), '1')
  }
})

test('Redis coordination errors leave Reddit untouched', async () => {
  for (const method of ['get', 'set']) {
    const store = memoryStore()
    store[method] = () => {
      throw Error('Redis unavailable')
    }
    let loads = 0
    await assert.rejects(
      getCachedJokes(store, async () => {
        loads++
        return complete
      }),
      /Redis unavailable/,
    )
    assert.equal(loads, 0)
  }
})
