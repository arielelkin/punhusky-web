import type {RedisClient} from '@devvit/web/server'
import type {Joke} from '../shared/jokes'

const feedKey = 'jokes:v1:feed'
const refreshKey = 'jokes:v1:refresh'
const freshMs = 5 * 60_000
const retryMs = 60_000
const pollDelaysMs = [100, 300, 600, 1_000, 1_000, 1_000]

type Feed = {freshUntil: number; jokes: Joke[]}
type Store = Pick<RedisClient, 'get' | 'set'>
type LoadedFeed = {complete: boolean; jokes: Joke[]}

async function readFreshFeed(store: Store): Promise<Feed | undefined> {
  const value = await store.get(feedKey)
  if (!value) return

  try {
    const feed = JSON.parse(value) as Feed | null
    if (
      feed &&
      Number.isFinite(feed.freshUntil) &&
      feed.freshUntil > Date.now() &&
      Array.isArray(feed.jokes) &&
      feed.jokes.every(
        joke =>
          joke &&
          typeof joke.id === 'string' &&
          typeof joke.setup === 'string' &&
          typeof joke.punchline === 'string' &&
          typeof joke.author === 'string',
      )
    )
      return feed
  } catch {
    // Invalid cached JSON is a miss. Redis read errors still propagate.
  }
}

export async function getCachedJokes(
  store: Store,
  load: () => Promise<LoadedFeed>,
) {
  const cached = await readFreshFeed(store)
  if (cached) return cached.jokes

  // Keep the lease through its expiry to bound retries across workers.
  const acquired = await store.set(refreshKey, '1', {
    nx: true,
    expiration: new Date(Date.now() + retryMs),
  })
  if (!acquired) {
    // Give a concurrent refresh up to four seconds to populate the cache.
    for (const delay of pollDelaysMs) {
      await new Promise(resolve => setTimeout(resolve, delay))
      const feed = await readFreshFeed(store)
      if (feed) return feed.jokes
    }
    throw Error('Joke feed temporarily unavailable')
  }

  // Another worker may have refreshed since the first read.
  const current = await readFreshFeed(store)
  if (current) return current.jokes

  const {complete, jokes} = await load()
  if (!complete && jokes.length === 0)
    throw Error('Joke feed temporarily unavailable')

  // Expire the payload with its freshness window. The feed cannot observe
  // deletions in the source subreddit between refreshes.
  const freshUntil = Date.now() + (complete ? freshMs : retryMs)
  try {
    await store.set(feedKey, JSON.stringify({freshUntil, jokes}), {
      expiration: new Date(freshUntil),
    })
  } catch {
    // The loaded feed is usable for this request even when Redis cannot save it.
  }
  return jokes
}
