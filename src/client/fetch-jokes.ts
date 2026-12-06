import type {Joke} from '../shared/jokes'

type IndexedPost = {
  id: string
  author: string
  title: string
  selftext: string
  score: number
  subreddit: string
}

export async function fetchJokes(signal: AbortSignal): Promise<Joke[]> {
  const options = {signal, cache: 'no-store' as const}
  if (import.meta.env.MODE === 'reddit') {
    const response = await fetch('/api/jokes', options)
    if (!response.ok) throw Error('Reddit feed unavailable')
    return response.json()
  }
  // Arctic Shift indexes by date. Sample a different period on each request,
  // then choose the highest-scoring playable posts within that sample.
  const earliest = Date.UTC(2015, 0, 1)
  const latest = Date.now() - 3 * 86400000
  const before = Math.floor(
    (earliest + Math.random() * (latest - earliest)) / 1000,
  )
  const url = new URL('https://arctic-shift.photon-reddit.com/api/posts/search')
  url.search = new URLSearchParams({
    subreddit: '3amjokes',
    before: String(before),
    limit: '100',
    over_18: 'false',
    spoiler: 'false',
    fields: 'id,title,selftext,author,score,subreddit',
  }).toString()
  const response = await fetch(url, options)
  if (!response.ok) throw Error('Joke index unavailable')
  const {data} = (await response.json()) as {data: IndexedPost[]}
  const candidates = data.filter(
    p =>
      p.subreddit?.toLowerCase() === '3amjokes' &&
      p.author &&
      p.author !== '[deleted]' &&
      p.score > 1 &&
      p.title?.trim() &&
      p.selftext?.trim() &&
      p.title.length <= 180 &&
      p.selftext.length <= 320 &&
      !/https?:|\[(deleted|removed)\]/i.test(p.selftext),
  )
  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.ceil(candidates.length / 3))
    .map(p => ({
      id: p.id,
      author: p.author,
      setup: p.title.trim(),
      punchline: p.selftext.trim(),
    }))
}
