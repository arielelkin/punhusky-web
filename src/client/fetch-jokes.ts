import type {Joke} from '../shared/jokes'

type IndexedPost = {
  id: string
  author: string
  title: string
  selftext: string
  over_18: boolean
  spoiler: boolean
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
  for (let attempt = 0; attempt < 3; attempt++) {
    const url = new URL('https://arctic-shift.photon-reddit.com/api/posts/search')
    url.search = new URLSearchParams({
      subreddit: '3amjokes',
      limit: '50',
      fields: 'id,title,selftext,author,score,subreddit,over_18,spoiler',
    }).toString()
    const end = attempt < 2 ? earliest + Math.random() * (latest - earliest) : Date.now()
    const before = Math.floor(end / 1000)
    url.searchParams.set('before', String(before))
    url.searchParams.set('after', String(before - 7 * 86400))
    const request = new AbortController()
    const abort = () => request.abort()
    if (signal.aborted) throw new DOMException('Request aborted', 'AbortError')
    signal.addEventListener('abort', abort, {once: true})
    const timeout = setTimeout(abort, 4000)
    try {
      const response = await fetch(url, {...options, signal: request.signal})
      if (response.ok) {
        const {data} = (await response.json()) as {data: IndexedPost[]}
        const jokes = selectJokes(data)
        if (jokes.length || attempt === 2) return jokes
      }
    } catch (error) {
      if (signal.aborted || attempt === 2) throw error
    } finally {
      clearTimeout(timeout)
      signal.removeEventListener('abort', abort)
    }
    if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 750))
  }
  throw Error('Joke index unavailable')
}

function selectJokes(data: IndexedPost[]): Joke[] {
  const candidates = data.filter(
    p =>
      p.subreddit?.toLowerCase() === '3amjokes' &&
      !p.over_18 &&
      !p.spoiler &&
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
