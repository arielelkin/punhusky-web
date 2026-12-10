import {createServer, getServerPort, reddit, redis} from '@devvit/web/server'
import {getCachedJokes} from './joke-cache'

async function loadJokes() {
  const windows = ['all', 'year', 'month'] as const
  const listings = await Promise.allSettled(
    windows.map(timeframe =>
      reddit
        .getTopPosts({subredditName: '3amjokes', timeframe, limit: 100})
        .all(),
    ),
  )
  if (listings.every(listing => listing.status === 'rejected'))
    throw Error('No Reddit listing available')
  const posts = listings.flatMap(result =>
    result.status === 'fulfilled' ? result.value : [],
  )
  const jokes = posts
    .filter(
      p =>
        !p.stickied &&
        !p.nsfw &&
        !p.removed &&
        !p.spoiler &&
        p.body?.trim() &&
        p.title.length <= 180 &&
        p.body.length <= 320 &&
        !/https?:|\[(deleted|removed)\]/i.test(p.body),
    )
    .map(p => ({
      setup: p.title.trim(),
      punchline: (p.body ?? '').trim(),
      author: p.authorName,
      id: p.id.replace(/^t3_/, ''),
    }))
  return {
    complete: listings.every(listing => listing.status === 'fulfilled'),
    jokes,
  }
}

createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json')
  try {
    if (req.method === 'GET' && req.url === '/api/jokes') {
      res.setHeader('Cache-Control', 'no-store')
      const jokes = await getCachedJokes(redis, loadJokes)
      res.end(JSON.stringify(jokes))
    } else if (
      req.method === 'POST' &&
      req.url === '/internal/on/menu/new-post'
    ) {
      const post = await reddit.submitCustomPost({
        title: 'PunHusky Comedy Club',
      })
      res.end(JSON.stringify({navigateTo: post.url}))
    } else {
      res.writeHead(404).end('{}')
    }
  } catch {
    res.writeHead(503).end(JSON.stringify({error: 'Reddit feed unavailable'}))
  }
}).listen(getServerPort())
