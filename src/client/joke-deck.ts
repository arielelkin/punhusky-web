import type {Joke} from '../shared/jokes'

const key = 'punhusky.heard-jokes.v1'
const memory = new Set<string>()

function fingerprint(joke: Joke) {
  const normalized = (joke.setup + ' ' + joke.punchline)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
  let hash = 0xcbf29ce484222325n
  for (const char of normalized)
    hash = BigInt.asUintN(
      64,
      (hash ^ BigInt(char.codePointAt(0)!)) * 0x100000001b3n,
    )
  return 'text:' + hash.toString(36)
}

// Check storage on each draw so a returning visitor or a second tab sees the latest set.
export function drawJoke(pool: Joke[]): Joke | undefined {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (Array.isArray(saved))
      for (const item of saved) if (typeof item === 'string') memory.add(item)
  } catch {
    /* Storage can be disabled. Keep tracking this performance in memory. */
  }
  const unseen = new Map<string, Joke>()
  for (const joke of pool) {
    const text = fingerprint(joke)
    if (!memory.has(text) && !memory.has(joke.id)) unseen.set(text, joke)
  }
  const candidates = [...unseen.values()]
  const pick = candidates[Math.floor(Math.random() * candidates.length)]
  if (!pick) return
  memory.add(pick.id)
  memory.add(fingerprint(pick))
  try {
    localStorage.setItem(key, JSON.stringify([...memory]))
  } catch {
    /* The in-memory set still applies. */
  }
  return pick
}
