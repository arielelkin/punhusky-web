import {useEffect, useRef, useState, type CSSProperties} from 'react'
import {createRoot} from 'react-dom/client'
import type {Joke} from '../shared/jokes'
import {fetchJokes} from './fetch-jokes'
import {drawJoke} from './joke-deck'
import {Feedback} from './feedback'
import {playRoom} from './room-audio'
import {makeLine} from './voice'
import './stage.css'

const cast = [
  {key: 'husky', name: 'PunHusky', laugh: 'Huehuehuehue.'},
  {key: 'mona', name: 'Mona Lisa', laugh: 'Ha. Ha. Ha.'},
  {key: 'teddy', name: 'Teddy Roosevelt', laugh: 'Hahahahahaha.'},
] as const
function AudienceMember({row, i}: {row: number; i: number}) {
  const [watching, setWatching] = useState(false)
  useEffect(() => {
    if (!watching) return
    const timer = window.setTimeout(() => setWatching(false), 6400)
    return () => clearTimeout(timer)
  }, [watching])
  return (
    <button
      type='button'
      aria-label={'Audience member ' + (i + 1) + ', row ' + (row + 1)}
      aria-pressed={watching}
      onClick={() => setWatching(value => !value)}
      className={
        'person hair' +
        ((i + row * 2) % 5) +
        ' ' +
        ((i * 3 + row) % 7 === 2 ? 'still' : 'swaying')
      }
      style={
        {
          '--rise': ((i * 37 + row * 17) % 25) + '%',
          '--tilt': (((i * 7) % 11) - 5) * 0.5 + 'deg',
          '--tempo':
            (1.8 + ((i * 17 + row * 7) % 65) / 10) *
              ((i + row) % 4 === 1 ? 1 : 2.4) +
            's',
          '--delay': -i * 0.73 - row * 0.45 + 's',
        } as CSSProperties
      }
    >
      <i aria-hidden='true'>
        <span className='stare'>
          <span />
        </span>
      </i>
      <b aria-hidden='true' />
    </button>
  )
}
function Audience() {
  return (
    <div className='audience' role='group' aria-label='Comedy club audience'>
      {[17, 13, 9].map((count, row) => (
        <div className={'row row' + row} key={row}>
          {Array.from({length: count}, (_, i) => (
            <AudienceMember key={i} row={row} i={i} />
          ))}
        </div>
      ))}
    </div>
  )
}

const loadFailureJokes = [
  {setup: 'The punchlines are stuck in the cloud.', punchline: 'Forecast says dry humor.'},
  {setup: 'My jokes got caught in the cache.', punchline: 'I can’t cache a break.'},
  {setup: 'My jokes hit a wireless glitch.', punchline: 'No connection with this audience.'},
]
const endOfSet = 3
const audioCheck = -4
const usherExit = -3
const dimLights = -2
const usherWalkMs = 1400
const dimMs = 1250
const crossingMs = 2200
const poses = ['asks', 'tells', 'laughs'] as const
const portraits = cast.map(comic =>
  poses.map(pose => {
    const base = import.meta.env.BASE_URL + 'cast/'
    return {
      src: base + comic.key + '_' + pose + '.webp',
      mask:
        comic.key === 'mona'
          ? undefined
          : new URL(
              base + 'masks/' + comic.key + '_' + pose + '.svg',
              document.baseURI,
            ).href,
    }
  }),
)

function Performer({
  actor,
  phase,
  motion,
}: {
  actor: number
  phase: number
  motion: string
}) {
  const pose = poses[Math.max(phase, 0)]!
  return (
    <div
      className={`performer ${cast[actor]!.key} ${motion} pose-${pose}`}
      aria-hidden={motion !== 'standing'}
    >
      <div className='steps'>
        {portraits[actor]!.map(({src, mask}, i) => (
          <img
            key={src}
            src={src}
            alt={cast[actor]!.name}
            className={poses[i]}
            hidden={pose !== poses[i]}
            style={
              mask
                ? ({'--silhouette': `url("${mask}")`} as CSSProperties)
                : undefined
            }
          />
        ))}
      </div>
    </div>
  )
}

function Club() {
  const deck = useRef<Joke[]>([])
  const feed = useRef<Promise<Joke[] | null> | null>(null)
  const controller = useRef<AbortController | null>(null)
  const [feedError, setFeedError] = useState(false)
  function requestSet() {
    controller.current?.abort()
    const request = new AbortController()
    controller.current = request
    const timer = window.setTimeout(() => request.abort(), 15000)
    feed.current = fetchJokes(request.signal)
      .catch(() => null)
      .finally(() => clearTimeout(timer))
  }
  const [show, setShow] = useState({
    joke: undefined as Pick<Joke, 'setup' | 'punchline'> | undefined,
    actor: 0,
    phase: audioCheck,
    previous: -1,
    retryingSet: false,
  })
  const [captionedShow, setCaptionedShow] = useState<typeof show | null>(null)
  const [exit, setExit] = useState<
    'seated' | 'speaking' | 'walking' | 'feedback'
  >('seated')
  const departing = exit !== 'seated'
  const mix = useRef<ReturnType<typeof playRoom> | null>(null)
  const masks = useRef<HTMLImageElement[]>([])
  const [prompt, setPrompt] = useState('')
  const retry = useRef<() => void>(() => {})
  const roomContext = useRef<AudioContext | null>(null)
  const stage = useRef<HTMLElement>(null)
  const player = useRef<HTMLAudioElement>(null)
  const {joke, actor, phase} = show
  const usherVisible = !departing && (phase === audioCheck || phase === usherExit || Boolean(prompt))
  const cameraEnabled = !usherVisible && !departing
  useEffect(() => {
    if (!cameraEnabled) return
    const room = stage.current!
    const touchOnly = matchMedia('(pointer: coarse)')
    let zoom = 1
    function onWheel(event: WheelEvent) {
      if (
        touchOnly.matches ||
        event.ctrlKey ||
        event.metaKey ||
        !event.deltaY ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      )
        return
      event.preventDefault()
      const unit =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? room.clientHeight
            : 1
      zoom = Math.min(
        1.7,
        Math.max(1, zoom * Math.exp(-event.deltaY * unit * 0.0012)),
      )
      room.style.setProperty('--camera-zoom', String(zoom))
    }
    function reset() {
      zoom = 1
      room.style.removeProperty('--camera-zoom')
    }
    room.addEventListener('wheel', onWheel, {passive: false})
    touchOnly.addEventListener('change', reset)
    return () => {
      room.removeEventListener('wheel', onWheel)
      touchOnly.removeEventListener('change', reset)
      reset()
    }
  }, [cameraEnabled])
  const roomOpen = phase !== audioCheck
  useEffect(() => {
    const context = roomContext.current
    if (!roomOpen || !context) return
    mix.current = playRoom(context)
    return () => {
      mix.current?.stop()
      mix.current = null
      if (context.state !== 'closed') void context.close()
      roomContext.current = null
    }
  }, [roomOpen])
  useEffect(
    () => () => {
      const context = roomContext.current
      if (context && context.state !== 'closed') void context.close()
    },
    [],
  )
  const comic = cast[actor]!
  const line = [joke?.setup, joke?.punchline, comic.laugh][phase]!
  useEffect(() => {
    window.speechSynthesis?.getVoices()
    masks.current = portraits.flat().flatMap(({mask}) => {
      if (!mask) return []
      const image = new Image()
      image.src = mask
      return [image]
    })
    requestSet()
    return () => controller.current?.abort()
  }, [])
  useEffect(() => {
    if (departing || phase === endOfSet) return
    if (phase === audioCheck) {
      const audio = player.current!
      let active = true
      const quiet = () => audio.muted || audio.volume === 0
      function check() {
        if (quiet()) {
          audio.pause()
          setPrompt('Turn on sound')
          return
        }
        audio
          .play()
          .then(() => {
            if (!active || quiet()) return
            if (window.AudioContext) {
              roomContext.current ??= new AudioContext()
              void roomContext.current.resume().catch(() => {})
            }
            setPrompt('')
          })
          .catch(error => {
            if (active && error.name !== 'AbortError')
              setPrompt(
                error.name === 'NotAllowedError'
                  ? 'Turn on sound'
                  : 'Retry sound',
              )
          })
      }
      retry.current = () => {
        if (audio.error) audio.load()
        audio.muted = false
        if (!audio.volume) audio.volume = 1
        check()
      }
      audio.src = import.meta.env.BASE_URL + 'house-chime.wav'
      audio.onvolumechange = check
      audio.onended = () => {
        if (active && !quiet()) {
          setPrompt('')
          setShow({...show, phase: usherExit})
        }
      }
      check()
      return () => {
        active = false
        audio.onended = null
        audio.onvolumechange = null
        audio.pause()
      }
    }
    if (phase === usherExit || phase === dimLights) {
      if (phase === usherExit) {
        const audio = player.current!
        audio.src = import.meta.env.BASE_URL + 'audio/applause.mp3'
        void audio.play().catch(() => {})
      }
      let active = true
      async function enter() {
        if (phase === dimLights) {
          const images =
            stage.current!.querySelectorAll<HTMLImageElement>('.performer img')
          try {
            await Promise.all(
              [...Array.from(images), ...masks.current].map(image =>
                image.decode(),
              ),
            )
          } catch {
            if (active) {
              setPrompt('Reload the stage')
              retry.current = () => location.reload()
            }
            return
          }
        }
        if (active)
          setShow({...show, phase: phase === usherExit ? dimLights : -1})
      }
      const timer = window.setTimeout(
        enter,
        phase === usherExit ? usherWalkMs : dimMs,
      )
      return () => {
        active = false
        clearTimeout(timer)
      }
    }
    if (phase === -1) {
      let active = true
      const timer = window.setTimeout(async () => {
        let next = drawJoke(deck.current)
        if (!next) {
          if (!feed.current) requestSet()
          const pool = await feed.current
          if (!active) return
          feed.current = null
          setFeedError(!pool)
          if (!pool) {
            const choices = loadFailureJokes.filter(joke => joke !== show.joke)
            const joke = choices[Math.floor(Math.random() * choices.length)]!
            setShow({...show, joke, phase: 0})
            return
          }
          deck.current = pool
          next = drawJoke(deck.current)
        }
        setShow({...show, joke: next ?? show.joke, phase: next ? 0 : endOfSet})
      }, crossingMs + 350)
      return () => {
        active = false
        clearTimeout(timer)
      }
    }
    let active = true
    let speech: SpeechSynthesisUtterance | undefined
    let timer: number
    let frame = 0
    function animateLaugh(start: number) {
      const elapsed = (performance.now() - start) / 1000
      const lean = Math.sin(elapsed * Math.PI * 3) ** 2
      stage.current?.style.setProperty('--lean', String(lean))
      if (actor === 0)
        stage.current?.style.setProperty('--laugh-turn', 2.8 * Math.sin(elapsed * 9) * lean + 'deg')
      frame = requestAnimationFrame(() => animateLaugh(start))
    }
    function stopMotion() {
      cancelAnimationFrame(frame)
      stage.current?.style.removeProperty('--lean')
      stage.current?.style.removeProperty('--laugh-turn')
    }
    function advance() {
      if (phase < 2 || feedError) setShow({...show, phase: phase + 1})
      else {
        setShow({
          ...show,
          actor: (actor + 1) % cast.length,
          phase: -1,
          previous: actor,
          retryingSet: false,
        })
      }
    }
    function play() {
      if (!active) return
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
        readLine()
        return
      }
      speech = makeLine(line, comic.key)
      speech.onstart = () => {
        if (!active) return
        setPrompt('')
        setCaptionedShow(show)
        if (phase === 2 && !matchMedia('(prefers-reduced-motion: reduce)').matches)
          animateLaugh(performance.now())
      }
      speech.onend = () => {
        if (!active) return
        stopMotion()
        timer = window.setTimeout(advance, [680, 380, 1650][phase])
      }
      speech.onerror = event => {
        if (!active) return
        stopMotion()
        if (event.error === 'not-allowed') setPrompt('Turn on sound')
        else readLine()
      }
      retry.current = play
      window.speechSynthesis.speak(speech)
    }
    function readLine() {
      setCaptionedShow(show)
      setPrompt('Voice unavailable · Continue')
      retry.current = () => {
        setPrompt('')
        advance()
      }
    }
    play()
    return () => {
      active = false
      clearTimeout(timer)
      stopMotion()
      if (speech) {
        speech.onstart = speech.onend = speech.onerror = null
        window.speechSynthesis.cancel()
      }
    }
  }, [show, actor, joke, line, phase, departing, comic.key, feedError])
  function leave() {
    if (departing) return
    player.current?.pause()
    setExit('speaking')
  }
  useEffect(() => {
    if (exit !== 'speaking') return
    const walk = () => setExit('walking')
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      walk()
      return
    }
    const speech = makeLine('Fuck this.', 'exit')
    speech.onend = speech.onerror = walk
    window.speechSynthesis.speak(speech)
    return () => {
      speech.onend = speech.onerror = null
      window.speechSynthesis.cancel()
    }
  }, [exit])
  useEffect(() => {
    if (exit !== 'walking') return
    const timer = window.setTimeout(() => {
      mix.current?.enterFeedback()
      setExit('feedback')
    }, 2000)
    return () => clearTimeout(timer)
  }, [exit])
  return (
    <main
      ref={stage}
      className={
        'stage phase' +
        phase +
        (exit === 'walking'
          ? ' departing'
          : exit === 'feedback'
            ? ' in-feedback'
            : '')
      }
      style={
        {
          '--crossing': crossingMs + 'ms',
          '--walk': usherWalkMs + 'ms',
          '--dim': dimMs + 'ms',
        } as CSSProperties
      }
    >
      <div className='camera'>
        <div className='backstage'>
          <h1 className='sign'>
            PunHusky <span>Comedy Club</span>
          </h1>
          {cast.map((comic, i) => {
            const onstage = i === actor && phase >= -1 && phase < endOfSet
            const exiting = phase === -1 && !show.retryingSet && i === show.previous
            return (
              <Performer
                key={comic.key}
                actor={i}
                phase={exiting ? 2 : onstage ? phase : 0}
                motion={
                  exiting
                    ? 'leaving'
                    : onstage
                      ? phase === -1
                        ? 'entering'
                        : 'standing'
                      : 'offstage'
                }
              />
            )
          })}
        </div>
        <Audience />
      </div>
      <div
        className={'house-light' + (phase <= usherExit ? ' bright' : '')}
        aria-hidden='true'
      />
      {usherVisible && (
        <div
          className={'usher-position' + (phase === usherExit ? ' walking' : '')}
        >
          <img className='attendant' src={import.meta.env.BASE_URL + 'cast/usher.webp'} alt='' />
          {prompt && (
            <button className='usher' onClick={() => retry.current()}>
              {prompt}
            </button>
          )}
        </div>
      )}
      <section className='subtitles' aria-live='polite'>
        {phase === endOfSet ? (
          <>
            {!feedError && <p>No unheard jokes in this batch.</p>}
            <button
              aria-label={feedError ? 'Fetch another set. Jokes failed to load.' : undefined}
              onClick={() => {
                requestSet()
                setShow({...show, phase: -1, retryingSet: true})
              }}
            >
              Fetch another set
            </button>
          </>
        ) : (
          !departing && captionedShow === show && <p key={line}>{line}</p>
        )}
      </section>
      {(show.previous >= 0 || phase === endOfSet) && !departing && (
        <button className='leave' onClick={leave}>
          Stand up and leave
        </button>
      )}
      {(exit === 'walking' || exit === 'feedback') && (
        <div className={'club-feedback ' + exit} inert={exit === 'walking'}>
          <Feedback
            onContinue={() => {
              mix.current?.stop()
              mix.current = null
              if (roomContext.current) void roomContext.current.close()
              roomContext.current = null
            }}
          />
        </div>
      )}
      <audio ref={player} preload='auto' />
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Club />)
